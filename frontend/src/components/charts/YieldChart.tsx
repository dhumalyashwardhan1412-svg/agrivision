import React, { useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import { Sprout } from 'lucide-react';
import { EmptyState } from '../ui/EmptyState';
import { formatINR } from '../../utils/formatters';
import {
  CHART_AXIS_COLOR,
  CHART_GRID_STROKE,
  CHART_TOOLTIP_ITEM_STYLE,
  CHART_TOOLTIP_LABEL_STYLE,
  CHART_TOOLTIP_STYLE,
  formatCompactINR,
  truncateLabel,
  useChartAnimation,
} from './chartUtils';

interface YieldChartPoint {
  crop: string;
  suitability: number;
  estimated_profit: number;
  cost: number;
}

interface YieldChartProps {
  data: YieldChartPoint[];
}

export const YieldChart: React.FC<YieldChartProps> = React.memo(({ data }) => {
  const animate = useChartAnimation();

  const chartData = useMemo(
    () =>
      (data || []).map((item) => ({
        ...item,
        shortCrop: truncateLabel(item.crop, 13),
      })),
    [data]
  );

  if (chartData.length === 0) {
    return (
      <EmptyState
        icon={Sprout}
        title="No Crop Performance Data"
        description="Add a farm and generate crop recommendations to compare net profit against cultivation cost."
        className="border-0 shadow-none p-6"
      />
    );
  }

  return (
    <div className="w-full h-72 min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={chartData} margin={{ top: 8, right: 12, left: 4, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID_STROKE} vertical={false} />
          <XAxis
            dataKey="shortCrop"
            stroke={CHART_AXIS_COLOR}
            fontSize={11}
            tickLine={false}
            axisLine={{ stroke: '#cbd5e1' }}
            interval={0}
            minTickGap={8}
          />
          <YAxis
            width={58}
            stroke={CHART_AXIS_COLOR}
            fontSize={11}
            tickLine={false}
            axisLine={false}
            tickFormatter={(v) => formatCompactINR(Number(v))}
          />
          <Tooltip
            contentStyle={CHART_TOOLTIP_STYLE}
            labelStyle={CHART_TOOLTIP_LABEL_STYLE}
            itemStyle={CHART_TOOLTIP_ITEM_STYLE}
            labelFormatter={(_, payload) => {
              const row = payload?.[0]?.payload as YieldChartPoint | undefined;
              return row
                ? `${row.crop} (Suitability: ${row.suitability}%)`
                : '';
            }}
            formatter={(value: any, name: any) => [
              formatINR(Number(value) || 0),
              name === 'estimated_profit' ? 'Est. Net Profit' : 'Est. Cultivation Cost',
            ]}
          />
          <Legend
            verticalAlign="top"
            align="right"
            iconType="circle"
            iconSize={8}
            wrapperStyle={{ paddingBottom: '8px', fontSize: '11px' }}
            formatter={(val) =>
              val === 'estimated_profit' ? 'Est. Net Profit (₹)' : 'Est. Input Cost (₹)'
            }
          />
          <Bar
            dataKey="estimated_profit"
            fill="#16a34a"
            radius={[6, 6, 0, 0]}
            maxBarSize={34}
            isAnimationActive={animate}
            animationDuration={450}
          />
          <Bar
            dataKey="cost"
            fill="#94a3b8"
            radius={[6, 6, 0, 0]}
            maxBarSize={34}
            isAnimationActive={animate}
            animationDuration={450}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
});

YieldChart.displayName = 'YieldChart';
