import React, { useId, useMemo } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { TrendingUp } from 'lucide-react';
import { EmptyState } from '../ui/EmptyState';
import { useLanguage } from '../../context/LanguageContext';
import { translateCropName } from '../../utils/i18nDomain';
import {
  CHART_AXIS_COLOR,
  CHART_GRID_STROKE,
  CHART_TOOLTIP_ITEM_STYLE,
  CHART_TOOLTIP_LABEL_STYLE,
  CHART_TOOLTIP_STYLE,
  formatCompactINR,
  formatShortDate,
  useChartAnimation,
} from './chartUtils';

interface MarketTrendPoint {
  date: string;
  price: number;
  arrival: number;
}

interface MarketTrendChartProps {
  data: MarketTrendPoint[];
  commodityName?: string;
}

export const MarketTrendChart: React.FC<MarketTrendChartProps> = React.memo(({
  data,
  commodityName = 'Commodity',
}) => {
  const { t, language } = useLanguage();
  const gradientId = useId().replace(/:/g, '');
  const animate = useChartAnimation();
  const localizedCommodity = translateCropName(commodityName, t);

  const chartData = useMemo(
    () =>
      (data || []).map((pt) => ({
        ...pt,
        shortDate: formatShortDate(pt.date, language),
      })),
    [data, language]
  );

  if (chartData.length === 0) {
    return (
      <EmptyState
        icon={TrendingUp}
        title={t('charts.noPriceCurveTitle', 'No Price Curve Available')}
        description={t('charts.noPriceCurveDesc', 'No historical daily price points were returned for {commodity}.', { commodity: localizedCommodity })}
        className="border-0 shadow-none p-6"
      />
    );
  }

  return (
    <div className="w-full h-72 min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={chartData} margin={{ top: 10, right: 12, left: 4, bottom: 4 }}>
          <defs>
            <linearGradient id={`priceGrad-${gradientId}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#15803d" stopOpacity={0.38} />
              <stop offset="95%" stopColor="#15803d" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID_STROKE} vertical={false} />
          <XAxis
            dataKey="shortDate"
            stroke={CHART_AXIS_COLOR}
            fontSize={11}
            tickLine={false}
            axisLine={{ stroke: '#cbd5e1' }}
            minTickGap={24}
            interval="preserveStartEnd"
          />
          <YAxis
            width={58}
            stroke={CHART_AXIS_COLOR}
            fontSize={11}
            tickLine={false}
            axisLine={false}
            tickFormatter={(v) => formatCompactINR(Number(v), language)}
            domain={['dataMin - 100', 'dataMax + 100']}
          />
          <Tooltip
            contentStyle={CHART_TOOLTIP_STYLE}
            labelStyle={CHART_TOOLTIP_LABEL_STYLE}
            itemStyle={CHART_TOOLTIP_ITEM_STYLE}
            labelFormatter={(_, payload) => {
              const row = payload?.[0]?.payload as { date?: string; arrival?: number } | undefined;
              const dateLabel = row?.date ? formatShortDate(row.date, language) : '';
              const arrivalNote =
                typeof row?.arrival === 'number' && row.arrival > 0
                  ? ` · ${t('charts.arrivalSuffix', 'Arrival: {qty} Qtl', { qty: row.arrival.toLocaleString('en-IN') })}`
                  : '';
              return `${dateLabel}${arrivalNote}`;
            }}
            formatter={(value: any) => [
              `₹${Number(value).toLocaleString('en-IN', { maximumFractionDigits: 1 })} ${t('common.perQtl', '/ Qtl')}`,
              `${localizedCommodity} · ${t('marketIntel.modalPrice', 'Modal Price')}`,
            ]}
          />
          <Area
            type="monotone"
            dataKey="price"
            name={`${localizedCommodity} · ${t('marketIntel.modalPrice', 'Modal Price')}`}
            stroke="#15803d"
            strokeWidth={2.5}
            fillOpacity={1}
            fill={`url(#priceGrad-${gradientId})`}
            activeDot={{ r: 5, fill: '#15803d', stroke: '#ffffff', strokeWidth: 2 }}
            isAnimationActive={animate}
            animationDuration={450}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
});

MarketTrendChart.displayName = 'MarketTrendChart';
