import React, { useMemo, useState, useEffect } from 'react';
import { TrendingUp, Search, Sparkles, Zap, BarChart3 } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { Card, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import { PageHeader } from '../../components/ui/PageHeader';
import { SkeletonText, TableSkeleton } from '../../components/ui/Skeleton';
import { ErrorAlert } from '../../components/ui/ErrorAlert';
import { EmptyState } from '../../components/ui/EmptyState';
import { DataTable } from '../../components/ui/DataTable';
import { MarketTrendChart } from '../../components/charts/MarketTrendChart';
import {
  CHART_AXIS_COLOR,
  CHART_GRID_STROKE,
  CHART_TOOLTIP_ITEM_STYLE,
  CHART_TOOLTIP_LABEL_STYLE,
  CHART_TOOLTIP_STYLE,
  ChartCard,
  formatCompactINR,
  truncateLabel,
  useChartAnimation,
} from '../../components/charts/chartUtils';
import { marketApi } from '../../services/marketApi';
import { MarketPrice, MarketTrend, MarketComparisonResponse } from '../../types';
import { formatINR } from '../../utils/formatters';
import { useLanguage } from '../../context/LanguageContext';
import { translateCropName, translateDomainValue } from '../../utils/i18nDomain';

export const MarketIntelligence: React.FC = () => {
  const { t, language } = useLanguage();
  const animateCharts = useChartAnimation();
  const [prices, setPrices] = useState<MarketPrice[]>([]);
  const [search, setSearch] = useState('');
  const [selectedCommodity, setSelectedCommodity] = useState('Tomato');
  const [spreadScope, setSpreadScope] = useState<'COMMODITY' | 'ALL'>('COMMODITY');
  const [trend, setTrend] = useState<MarketTrend | null>(null);
  const [comparison, setComparison] = useState<MarketComparisonResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadMarketData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [priceList, trendData, compData] = await Promise.all([
        marketApi.getPrices(),
        marketApi.getTrends(selectedCommodity),
        marketApi.compareMarkets(selectedCommodity),
      ]);
      setPrices(priceList);
      setTrend(trendData);
      setComparison(compData);
    } catch (err) {
      console.error('Market intelligence error', err);
      setError(t('marketIntel.unavailableDesc', 'Unable to load live mandi price trends right now. Please try again.'));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadMarketData();
  }, [selectedCommodity]);

  const filteredPrices = prices.filter((p) =>
    p.commodity.toLowerCase().includes(search.toLowerCase()) ||
    p.market_name.toLowerCase().includes(search.toLowerCase()) ||
    p.state.toLowerCase().includes(search.toLowerCase())
  );

  const mandiSpreadBars = useMemo(() => {
    const baseList =
      spreadScope === 'COMMODITY'
        ? prices.filter((p) => p.commodity.toLowerCase().includes(selectedCommodity.toLowerCase()))
        : prices;
    const effective = baseList.length > 0 ? baseList : prices;
    return effective.slice(0, 7).map((p) => ({
      shortLabel:
        spreadScope === 'COMMODITY'
          ? truncateLabel(p.market_name, 13)
          : `${truncateLabel(p.commodity, 8)} (${truncateLabel(p.market_name, 8)})`,
      fullTitle: `${translateCropName(p.commodity, t)} · ${p.market_name}, ${translateDomainValue('states', p.state, t)}`,
      min: Number(p.min_price_per_quintal) || 0,
      modal: Number(p.modal_price_per_quintal) || 0,
      max: Number(p.max_price_per_quintal) || 0,
    }));
  }, [prices, selectedCommodity, spreadScope, t]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <PageHeader
        variant="farmer"
        badge={t('farmer.mandiIntelligence', 'AGMARKNET APMC MANDI INTELLIGENCE')}
        badgeIcon={TrendingUp}
        title={t('farmer.regionalMarketPrices', 'Real-Time Agricultural Market Prices & Trends')}
        subtitle={t('farmer.liveWholesaleUpdates', 'Track daily wholesale arrivals, price spread across mandis, and 15-day price momentum forecasts.')}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {['Tomato', 'Wheat', 'Onion', 'Basmati Rice', 'Mustard'].map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setSelectedCommodity(c)}
                className={`px-3 py-1.5 text-xs font-bold rounded-xl transition focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
                  selectedCommodity === c
                    ? 'bg-emerald-500 text-slate-950 shadow-md'
                    : 'bg-white/10 text-slate-200 hover:bg-white/20'
                }`}
              >
                {translateCropName(c, t)}
              </button>
            ))}
          </div>
        }
      />

      {/* 30-Day Trend Chart & Mandi Comparison */}
      {error && (
        <ErrorAlert
          variant="card"
          title={t('marketIntel.unavailableTitle', 'Market Intelligence Unavailable')}
          message={error}
          onRetry={loadMarketData}
        />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8">
          <Card className="p-6 space-y-4">
            <CardHeader>
              <div>
                <Badge variant="green" size="sm">{t('marketIntel.momentumBadge', 'PRICE MOMENTUM FORECAST')}</Badge>
                <CardTitle className="mt-1">{t('marketIntel.trendTitle', '{crop} 30-Day Price Trend & Forecast', { crop: translateCropName(selectedCommodity, t) })}</CardTitle>
                <CardDescription>{t('marketIntel.trendDesc', 'Historical APMC modal rates with moving average curve')}</CardDescription>
              </div>
              {trend && (
                <span className="px-3 py-1 bg-emerald-50 text-emerald-800 text-xs font-bold rounded-xl border border-emerald-200">
                  {translateDomainValue('status', trend.trend_direction, t)}
                </span>
              )}
            </CardHeader>

            {isLoading && !trend ? (
              <div className="p-4">
                <SkeletonText lines={6} />
              </div>
            ) : trend ? (
              <MarketTrendChart data={trend.historical_30d_points} commodityName={translateCropName(selectedCommodity, t)} />
            ) : (
              <EmptyState
                icon={TrendingUp}
                title={t('marketIntel.trendUnavailable', 'Price Trend Unavailable')}
                description={t('marketIntel.trendUnavailableDesc', 'No historical price curve is available for {crop} right now.', { crop: translateCropName(selectedCommodity, t) })}
                actionLabel={t('common.retry', 'Retry')}
                onAction={loadMarketData}
                className="border-0 shadow-none p-6"
              />
            )}

            {trend && (
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div>
                  <span className="font-bold text-slate-800 inline-flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                    <span>{t('marketIntel.sellingRecommendation', 'Selling Recommendation:')}</span>
                  </span>
                  <p className="text-slate-600 font-medium">{trend.selling_recommendation}</p>
                </div>
                <div className="text-left sm:text-right shrink-0">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">{t('marketIntel.targetRate15d', '15-Day Target Rate')}</span>
                  <span className="text-base font-extrabold text-emerald-700">₹{trend.forecast_next_15d_price} / {t('common.qtl', 'Qtl')}</span>
                </div>
              </div>
            )}
          </Card>
        </div>

        {/* Mandi Spread Card */}
        <div className="lg:col-span-4">
          <Card className="p-6 h-full flex flex-col justify-between space-y-4">
            <CardHeader>
              <div>
                <CardTitle className="text-base">{t('marketIntel.spreadMatrix', 'Mandi Spread Matrix')}</CardTitle>
                <CardDescription>{t('marketIntel.spreadSubtitle', 'Inter-state wholesale comparison')}</CardDescription>
              </div>
            </CardHeader>

            {comparison && (
              <div className="space-y-4 text-xs">
                <div className="p-3.5 bg-emerald-50/70 border border-emerald-200/80 rounded-2xl">
                  <span className="text-[10px] uppercase font-bold text-emerald-800 block">{t('marketIntel.highestMandi', 'Highest Rate Mandi')}</span>
                  <span className="text-base font-extrabold text-emerald-900 mt-0.5 block">{comparison.highest_price_market}</span>
                </div>

                <div className="p-3.5 bg-rose-50/70 border border-rose-200/80 rounded-2xl">
                  <span className="text-[10px] uppercase font-bold text-rose-800 block">{t('marketIntel.lowestMandi', 'Lowest Rate Mandi')}</span>
                  <span className="text-base font-extrabold text-rose-900 mt-0.5 block">{comparison.lowest_price_market}</span>
                </div>

                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl space-y-1">
                  <div className="flex justify-between font-medium text-slate-600">
                    <span>{t('marketIntel.avgWholesaleRate', 'Average Wholesale Rate:')}</span>
                    <strong className="text-slate-900">₹{comparison.average_price_per_kg}/{t('common.kg', 'kg')}</strong>
                  </div>
                  <div className="flex justify-between font-medium text-slate-600">
                    <span>{t('marketIntel.priceSpread', 'Price Spread:')}</span>
                    <strong className="text-slate-900">₹{comparison.price_spread_per_quintal}/{t('common.qtl', 'Qtl')}</strong>
                  </div>
                </div>
              </div>
            )}

            <div className="p-3 bg-amber-50 rounded-xl text-[11px] text-amber-900 border border-amber-200/80 flex items-start gap-2">
              <Zap className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
              <span><strong>{t('marketIntel.directSellingTip', 'Direct Selling Tip:')}</strong> {t('marketIntel.directSellingTipDesc', 'Listing on AgriVision Marketplace can save 15-20% in mandi commission and freight deduction.')}</span>
            </div>
          </Card>
        </div>
      </div>

      {/* Searchable Mandi Prices Table */}
      <ChartCard
        badge={t('marketIntel.interMandiBadge', 'INTER-MANDI COMPARISON')}
        badgeVariant="blue"
        icon={BarChart3}
        title={t('marketIntel.spreadChartTitle', 'Mandi Modal vs Min/Max Price Spread (₹/Quintal)')}
        subtitle={
          spreadScope === 'COMMODITY'
            ? t('marketIntel.spreadChartSubCrop', 'Wholesale spread across live APMC mandis tracking {crop}', { crop: translateCropName(selectedCommodity, t) })
            : t('marketIntel.spreadChartSubAll', 'Wholesale modal, low, and high quotes across active APMC mandis')
        }
        actions={
          <div className="inline-flex items-center rounded-xl bg-slate-100 p-1 gap-1" role="group" aria-label={t('marketIntel.chartScopeAria', 'Mandi chart scope')}>
            <button
              type="button"
              onClick={() => setSpreadScope('COMMODITY')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${
                spreadScope === 'COMMODITY' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {translateCropName(selectedCommodity, t)}
            </button>
            <button
              type="button"
              onClick={() => setSpreadScope('ALL')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${
                spreadScope === 'ALL' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t('marketIntel.allMarkets', 'All Markets')}
            </button>
          </div>
        }
      >
        {mandiSpreadBars.length === 0 ? (
          <EmptyState
            icon={BarChart3}
            title={t('marketIntel.noBarsTitle', 'No Mandi Comparison Bars Available')}
            description={t('marketIntel.noBarsDesc', 'Refresh live APMC feeds to visualize price spread across markets.')}
            className="border-0 shadow-none p-6"
          />
        ) : (
          <div className="w-full h-72 min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={mandiSpreadBars} margin={{ top: 8, right: 12, left: 4, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID_STROKE} vertical={false} />
                <XAxis
                  dataKey="shortLabel"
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
                  tickFormatter={(v) => formatCompactINR(Number(v), language)}
                />
                <Tooltip
                  contentStyle={CHART_TOOLTIP_STYLE}
                  labelStyle={CHART_TOOLTIP_LABEL_STYLE}
                  itemStyle={CHART_TOOLTIP_ITEM_STYLE}
                  labelFormatter={(_, payload) => payload?.[0]?.payload?.fullTitle || ''}
                  formatter={(val: any, name: any) => [`₹${Number(val).toLocaleString('en-IN')} / ${t('common.qtl', 'Qtl')}`, String(name)]}
                />
                <Legend verticalAlign="top" align="right" iconType="circle" iconSize={8} wrapperStyle={{ fontSize: '11px', paddingBottom: '8px' }} />
                <Bar dataKey="min" name={t('marketIntel.minPrice', 'Min Price')} fill="#94a3b8" radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={animateCharts} animationDuration={450} />
                <Bar dataKey="modal" name={t('marketIntel.modalPrice', 'Modal Price')} fill="#16a34a" radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={animateCharts} animationDuration={450} />
                <Bar dataKey="max" name={t('marketIntel.maxPrice', 'Max Price')} fill="#0284c7" radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={animateCharts} animationDuration={450} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </ChartCard>

      <Card className="p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <CardTitle className="text-lg">{t('marketIntel.recordsTitle', 'Live Mandi Records ({count})', { count: filteredPrices.length })}</CardTitle>
            <CardDescription>{t('marketIntel.recordsDesc', 'Daily verified APMC mandi rates across states')}</CardDescription>
          </div>
          <div className="w-full sm:w-72">
            <Input
              icon={Search}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('marketIntel.searchPlaceholder', 'Search commodity, market, state...')}
            />
          </div>
        </div>

        {isLoading && prices.length === 0 ? (
          <div className="mt-4">
            <TableSkeleton rows={5} cols={6} />
          </div>
        ) : filteredPrices.length === 0 ? (
          <div className="mt-4">
            <EmptyState
              icon={Search}
              title={t('marketIntel.noRecordsTitle', 'No Mandi Records Match Search')}
              description={t('marketIntel.noRecordsDesc', 'Try clearing your search query or refreshing live market feeds.')}
              actionLabel={search ? t('marketIntel.clearSearch', 'Clear Search') : t('common.refresh', 'Refresh')}
              onAction={() => (search ? setSearch('') : loadMarketData())}
              className="border-0 shadow-none p-6"
            />
          </div>
        ) : (
        <div className="mt-4">
          <DataTable
            data={filteredPrices}
            keyExtractor={(p) => p.id}
            columns={[
              {
                key: 'commodity',
                header: t('farmer.commodity', 'Commodity'),
                render: (p) => <span className="font-bold text-slate-900">{translateCropName(p.commodity, t)}</span>,
              },
              {
                key: 'market',
                header: t('farmer.mandiMarket', 'Market / Mandi'),
                render: (p) => p.market_name,
              },
              {
                key: 'state',
                header: t('auth.state', 'State'),
                render: (p) => translateDomainValue('states', p.state, t),
              },
              {
                key: 'min',
                header: t('marketIntel.minPrice', 'Min Price'),
                render: (p) => <span className="font-mono text-slate-500">₹{p.min_price_per_quintal}</span>,
              },
              {
                key: 'max',
                header: t('marketIntel.maxPrice', 'Max Price'),
                render: (p) => <span className="font-mono text-slate-500">₹{p.max_price_per_quintal}</span>,
              },
              {
                key: 'modal',
                header: t('farmer.modalPrice', 'Modal Price (₹/Qtl)'),
                render: (p) => <span className="font-mono font-bold text-slate-900">₹{p.modal_price_per_quintal}</span>,
              },
              {
                key: 'kg',
                header: t('farmer.priceKg', 'Price / kg'),
                render: (p) => <span className="font-mono font-extrabold text-emerald-700">₹{p.price_per_kg}/{t('common.kg', 'kg')}</span>,
              },
              {
                key: 'trend',
                header: t('farmer.change7d', '7D Trend'),
                render: (p) => (
                  <span className={`font-bold ${p.price_change_7d_percent >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                    {p.price_change_7d_percent >= 0 ? '+' : ''}{p.price_change_7d_percent}%
                  </span>
                ),
              },
              {
                key: 'type',
                header: t('farmer.dataType', 'Data Type'),
                render: (p) => (
                  <Badge variant={p.data_type === 'LIVE' ? 'green' : 'slate'} size="sm">
                    {translateDomainValue('dataType', p.data_type, t)}
                  </Badge>
                ),
              },
            ]}
            renderMobileCard={(p) => (
              <div className="space-y-2 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-bold text-slate-900 text-sm">{translateCropName(p.commodity, t)}</div>
                    <div className="text-slate-500">{p.market_name}, {translateDomainValue('states', p.state, t)}</div>
                  </div>
                  <Badge variant={p.data_type === 'LIVE' ? 'green' : 'slate'} size="sm">
                    {translateDomainValue('dataType', p.data_type, t)}
                  </Badge>
                </div>
                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100">
                  <div>
                    <span className="text-[10px] text-slate-400 block">{t('farmer.mobileModalQtl', 'Modal/Qtl')}</span>
                    <span className="font-mono font-bold text-slate-900">₹{p.modal_price_per_quintal}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block">{t('marketIntel.mobileMinMax', 'Min / Max')}</span>
                    <span className="font-mono text-slate-600">₹{p.min_price_per_quintal}-{p.max_price_per_quintal}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-slate-400 block">{t('marketIntel.mobileRateTrend', 'Rate & Trend')}</span>
                    <span className="font-mono font-extrabold text-emerald-700">₹{p.price_per_kg}/{t('common.kg', 'kg')}</span>{' '}
                    <span className={`font-bold ${p.price_change_7d_percent >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                      ({p.price_change_7d_percent >= 0 ? '+' : ''}{p.price_change_7d_percent}%)
                    </span>
                  </div>
                </div>
              </div>
            )}
          />
        </div>
        )}
      </Card>
    </div>
  );
};
