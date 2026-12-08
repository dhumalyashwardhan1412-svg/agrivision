import React, { useEffect, useId, useState } from 'react';
import {
  TrendingUp,
  TrendingDown,
  Minus,
  Sparkles,
  Calendar,
  Package,
  AlertCircle,
  RefreshCw,
  Layers,
  ArrowUpRight,
  Info
} from 'lucide-react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  Legend,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer
} from 'recharts';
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
import { EmptyState } from '../../components/ui/EmptyState';
import { DataTable } from '../../components/ui/DataTable';
import { Card, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCardSkeleton, SkeletonText } from '../../components/ui/Skeleton';
import { ErrorAlert } from '../../components/ui/ErrorAlert';
import { dealerV3Api } from '../../services/dealerV3Api';
import { DemandInsightsResponse } from '../../types';

export const DemandInsights: React.FC = () => {
  const gradId = useId().replace(/:/g, '');
  const animateCharts = useChartAnimation();
  const [data, setData] = useState<DemandInsightsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchInsights = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await dealerV3Api.getDemandInsights();
      setData(res);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to load predictive demand insights.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInsights();
  }, []);

  const getTrendIcon = (trend: 'RISING' | 'STABLE' | 'FALLING') => {
    if (trend === 'RISING') return <TrendingUp className="w-4 h-4 text-emerald-600" />;
    if (trend === 'FALLING') return <TrendingDown className="w-4 h-4 text-rose-600" />;
    return <Minus className="w-4 h-4 text-slate-500" />;
  };

  const getTrendBadge = (trend: 'RISING' | 'STABLE' | 'FALLING') => {
    if (trend === 'RISING') return <Badge variant="green" size="sm">Rising (+Demand)</Badge>;
    if (trend === 'FALLING') return <Badge variant="red" size="sm">Falling Demand</Badge>;
    return <Badge variant="slate" size="sm">Stable</Badge>;
  };

  const getConfidenceBadge = (confidence: 'HIGH' | 'MODERATE' | 'LOW') => {
    if (confidence === 'HIGH') return <Badge variant="blue" size="sm">High Confidence</Badge>;
    if (confidence === 'MODERATE') return <Badge variant="amber" size="sm">Moderate</Badge>;
    return <Badge variant="slate" size="sm">Preliminary</Badge>;
  };

  // Determine current Indian agricultural season based on month
  const currentMonth = new Date().getMonth() + 1;
  const currentSeason =
    currentMonth >= 6 && currentMonth <= 10
      ? { name: 'Kharif Sowing Season', desc: 'Paddy, Maize, Cotton, Soybean peak input demand' }
      : currentMonth >= 11 || currentMonth <= 3
      ? { name: 'Rabi Sowing Season', desc: 'Wheat, Mustard, Gram, Barley, Fertilizer demand' }
      : { name: 'Zaid / Pre-Kharif Season', desc: 'Vegetables, Pulses, Fodder, Micro-nutrients' };

  return (
    <div className="space-y-6">
      <PageHeader
        variant="dealer"
        badge="V3 FORECASTING"
        badgeIcon={Sparkles}
        title="Predictive Demand & Sowing Insights"
        subtitle="Historical store velocity combined with regional agro-climatic sowing cycles for accurate inventory replenishment."
        actions={
          <Button
            onClick={fetchInsights}
            disabled={loading}
            variant="secondary"
            size="sm"
            className="gap-2 bg-white/10 text-white border-white/20 hover:bg-white/20"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh Analysis</span>
          </Button>
        }
      />

      {error && (
        <ErrorAlert
          variant="card"
          title="Could Not Load Demand Insights"
          message={error}
          onRetry={fetchInsights}
        />
      )}

      {loading && !data && (
        <div className="space-y-4">
          <StatCardSkeleton count={4} />
          <Card className="p-6">
            <SkeletonText lines={5} />
          </Card>
        </div>
      )}

      {/* Season Banner */}
      <div className="bg-gradient-to-r from-sky-900 via-indigo-950 to-slate-900 rounded-2xl p-5 text-white shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-white/10 flex items-center justify-center text-sky-300">
            <Calendar className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-sky-400 uppercase tracking-wider">Current Agro Cycle</span>
              <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded-full font-bold border border-emerald-400/30">Active</span>
            </div>
            <h3 className="text-base font-bold text-white mt-0.5">{currentSeason.name}</h3>
            <p className="text-xs text-slate-300 mt-0.5">{currentSeason.desc}</p>
          </div>
        </div>

        {data && (
          <div className="bg-white/10 backdrop-blur-sm rounded-xl px-4 py-2.5 border border-white/10 text-right self-stretch md:self-auto">
            <div className="text-[11px] text-slate-300">Projected Store Momentum</div>
            <div className="text-lg font-black text-emerald-400 flex items-center justify-end gap-1.5">
              {getTrendIcon(data.overall_trend)}
              <span>{data.overall_trend} DEMAND</span>
            </div>
          </div>
        )}
      </div>

      {/* Notice for Early Stores */}
      {data && !data.has_sufficient_data && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl flex items-start gap-3 text-amber-900 text-xs">
          <Info className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
          <div>
            <span className="font-bold">Transparent Data Note: </span>
            {data.data_notice || 'Predictive model is augmenting baseline sales with regional agro-climatic seasonal indices due to new store history.'}
          </div>
        </div>
      )}

      {/* Metrics Row */}
      {data && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Tracked Categories</span>
              <Layers className="w-4 h-4 text-slate-400" />
            </div>
            <div className="text-2xl font-black text-slate-900 mt-2">
              {data.forecasts.length}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">Seeds, Fertilisers, Spray & Tools</div>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Highest Demand Category</span>
              <TrendingUp className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="text-2xl font-black text-emerald-600 mt-2">
              {data.forecasts.find(f => f.trend === 'RISING')?.category || 'Fertilizers'}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">Sowing surge anticipated</div>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Restock Urgency</span>
              <Package className="w-4 h-4 text-amber-600" />
            </div>
            <div className="text-2xl font-black text-amber-600 mt-2">
              {data.forecasts.filter(f => f.recommended_stock > f.current_stock).length} Categories
            </div>
            <div className="text-[11px] text-slate-400 mt-1">Current units below projected target</div>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Forecasting Model</span>
              <Sparkles className="w-4 h-4 text-purple-600" />
            </div>
            <div className="text-2xl font-black text-purple-700 mt-2">
              Hybrid Sowing
            </div>
            <div className="text-[11px] text-slate-400 mt-1">Velocity + Agro Seasons (Kharif/Rabi)</div>
          </Card>
        </div>
      )}

      {/* Chart: Sales & Projected Demand + Stock vs Restock Comparison */}
      {data && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <ChartCard
            badge={data.has_sufficient_data ? 'SEASONAL MODEL' : 'BASELINE MODEL'}
            badgeVariant="amber"
            icon={TrendingUp}
            title="Store Velocity & 3-Month Demand Projection"
            subtitle="Modeled store turnover vs seasonal demand curve (INR)"
          >
            {data.monthly_sales_chart && data.monthly_sales_chart.length > 0 ? (
              <div className="h-72 w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.monthly_sales_chart} margin={{ top: 8, right: 12, left: 4, bottom: 4 }}>
                    <defs>
                      <linearGradient id={`actualSalesGrad-${gradId}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#0284c7" stopOpacity={0.32} />
                        <stop offset="95%" stopColor="#0284c7" stopOpacity={0.02} />
                      </linearGradient>
                      <linearGradient id={`projectedSalesGrad-${gradId}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10b981" stopOpacity={0.32} />
                        <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID_STROKE} vertical={false} />
                    <XAxis
                      dataKey="month"
                      tick={{ fontSize: 11, fill: CHART_AXIS_COLOR }}
                      tickLine={false}
                      axisLine={{ stroke: '#cbd5e1' }}
                    />
                    <YAxis
                      width={58}
                      tick={{ fontSize: 11, fill: CHART_AXIS_COLOR }}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(v) => formatCompactINR(Number(v))}
                    />
                    <Tooltip
                      formatter={(val: any, name: any) => [`₹${Number(val).toLocaleString('en-IN')}`, String(name)]}
                      contentStyle={CHART_TOOLTIP_STYLE}
                      labelStyle={CHART_TOOLTIP_LABEL_STYLE}
                      itemStyle={CHART_TOOLTIP_ITEM_STYLE}
                    />
                    <Legend verticalAlign="top" align="right" iconType="circle" iconSize={8} wrapperStyle={{ fontSize: '11px', paddingBottom: '8px' }} />
                    <Area
                      type="monotone"
                      dataKey="actual_sales_inr"
                      name="Baseline Turnover"
                      stroke="#0284c7"
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill={`url(#actualSalesGrad-${gradId})`}
                      isAnimationActive={animateCharts}
                      animationDuration={450}
                    />
                    <Area
                      type="monotone"
                      dataKey="projected_sales_inr"
                      name="Projected Demand"
                      stroke="#10b981"
                      strokeWidth={2.5}
                      strokeDasharray="4 4"
                      fillOpacity={1}
                      fill={`url(#projectedSalesGrad-${gradId})`}
                      isAnimationActive={animateCharts}
                      animationDuration={450}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <EmptyState
                icon={TrendingUp}
                title="No Projection Series Available"
                description="Add catalog products to generate seasonal demand curves."
                className="border-0 shadow-none p-6"
              />
            )}
          </ChartCard>

          <ChartCard
            badge="INVENTORY REPLENISHMENT"
            badgeVariant="blue"
            icon={Layers}
            title="Current Stock vs Target Restock by Category"
            subtitle="Live catalog stock units compared against recommended seasonal buffer"
          >
            {data.forecasts && data.forecasts.length > 0 ? (
              <div className="h-72 w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={data.forecasts.map((f) => ({
                      ...f,
                      shortCat: truncateLabel(f.category, 12),
                    }))}
                    margin={{ top: 8, right: 12, left: 4, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID_STROKE} vertical={false} />
                    <XAxis
                      dataKey="shortCat"
                      tick={{ fontSize: 11, fill: CHART_AXIS_COLOR }}
                      tickLine={false}
                      axisLine={{ stroke: '#cbd5e1' }}
                      interval={0}
                    />
                    <YAxis
                      width={48}
                      tick={{ fontSize: 11, fill: CHART_AXIS_COLOR }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Tooltip
                      contentStyle={CHART_TOOLTIP_STYLE}
                      labelStyle={CHART_TOOLTIP_LABEL_STYLE}
                      itemStyle={CHART_TOOLTIP_ITEM_STYLE}
                      labelFormatter={(_, payload) => payload?.[0]?.payload?.category || ''}
                      formatter={(val: any, name: any) => [`${Number(val).toLocaleString('en-IN')} units`, String(name)]}
                    />
                    <Legend verticalAlign="top" align="right" iconType="circle" iconSize={8} wrapperStyle={{ fontSize: '11px', paddingBottom: '8px' }} />
                    <Bar
                      dataKey="current_stock"
                      name="Current Stock"
                      fill="#0284c7"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={28}
                      isAnimationActive={animateCharts}
                      animationDuration={450}
                    />
                    <Bar
                      dataKey="recommended_stock"
                      name="Target Restock"
                      fill="#10b981"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={28}
                      isAnimationActive={animateCharts}
                      animationDuration={450}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <EmptyState
                icon={Package}
                title="No Category Data Yet"
                description="Add products to your store catalog to compare current stock against restock targets."
                className="border-0 shadow-none p-6"
              />
            )}
          </ChartCard>
        </div>
      )}

      {/* Category Breakdown Table */}
      <Card className="p-6">
        <CardHeader className="px-0 pt-0 mb-4">
          <CardTitle className="text-base font-bold text-slate-900">
            Category-Wise Restock Recommendations
          </CardTitle>
          <CardDescription className="text-xs text-slate-500">
            Based on stock depletion rates, 30-day run rates, and upcoming farmer field preparation schedules.
          </CardDescription>
        </CardHeader>

        {loading ? (
          <div className="py-12 text-center text-slate-400 text-xs">
            <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-slate-400" />
            Analyzing store transactions and seasonal calendars...
          </div>
        ) : !data || data.forecasts.length === 0 ? (
          <div className="py-12 text-center text-slate-400 text-xs">
            No category forecasts available yet. Add products to your inventory to start forecasting.
          </div>
        ) : (
          <DataTable
            data={data.forecasts}
            keyExtractor={(f) => f.category}
            columns={[
              {
                key: 'category',
                header: 'Category',
                render: (f) => <span className="font-bold text-slate-900">{f.category}</span>,
              },
              {
                key: 'stock',
                header: 'Current Stock',
                render: (f) => <span className="font-mono font-semibold">{f.current_stock} units</span>,
              },
              {
                key: 'velocity',
                header: '30-Day Velocity',
                render: (f) => <span className="font-mono text-slate-600">{f.sales_last_30_days} sold</span>,
              },
              {
                key: 'shift',
                header: 'Demand Shift',
                render: (f) => (
                  <div className="flex items-center gap-2">
                    {getTrendBadge(f.trend)}
                    <span className={`text-[11px] font-bold ${f.demand_change_percent >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                      {f.demand_change_percent > 0 ? `+${f.demand_change_percent}%` : `${f.demand_change_percent}%`}
                    </span>
                  </div>
                ),
              },
              {
                key: 'target',
                header: 'Target Restock Level',
                render: (f) => <span className="font-mono font-bold text-slate-900">{f.recommended_stock} units</span>,
              },
              {
                key: 'confidence',
                header: 'Confidence',
                render: (f) => getConfidenceBadge(f.confidence),
              },
              {
                key: 'advice',
                header: 'Action Advice',
                render: (f) =>
                  f.recommended_stock > f.current_stock ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-1 rounded-lg">
                      <ArrowUpRight className="w-3 h-3" /> Reorder +{f.recommended_stock - f.current_stock}
                    </span>
                  ) : (
                    <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-1 rounded-lg">
                      Stock Adequate
                    </span>
                  ),
              },
            ]}
            renderMobileCard={(f) => {
              const needsRestock = f.recommended_stock > f.current_stock;
              return (
                <div className="space-y-2 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-bold text-slate-900 text-sm">{f.category}</span>
                    {getTrendBadge(f.trend)}
                  </div>
                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100">
                    <div>
                      <span className="text-[10px] text-slate-400 block">Current</span>
                      <span className="font-mono font-semibold text-slate-800">{f.current_stock}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block">Target</span>
                      <span className="font-mono font-bold text-slate-900">{f.recommended_stock}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] text-slate-400 block">30D Vel.</span>
                      <span className="font-mono text-slate-700">{f.sales_last_30_days}</span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    {getConfidenceBadge(f.confidence)}
                    {needsRestock ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-1 rounded-lg">
                        <ArrowUpRight className="w-3 h-3" /> Reorder +{f.recommended_stock - f.current_stock}
                      </span>
                    ) : (
                      <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-1 rounded-lg">
                        Stock Adequate
                      </span>
                    )}
                  </div>
                </div>
              );
            }}
          />
        )}
      </Card>
    </div>
  );
};
