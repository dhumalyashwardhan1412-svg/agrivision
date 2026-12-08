import React, { useMemo } from 'react';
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
import { BarChart3, IndianRupee, Activity, Sprout, TrendingUp } from 'lucide-react';
import {
  CropRecommendation,
  EquipmentRental,
  Farm,
  CropListing,
  MarketPrice,
  Order,
} from '../../types';
import { formatINR } from '../../utils/formatters';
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
} from '../charts/chartUtils';
import { YieldChart } from '../charts/YieldChart';
import { EmptyState } from '../ui/EmptyState';

interface FarmerAnalyticsSectionProps {
  farms: Farm[];
  recommendations: CropRecommendation[];
  prices: MarketPrice[];
  orders: Order[];
  listings: CropListing[];
  rentals: EquipmentRental[];
}

export const FarmerAnalyticsSection: React.FC<FarmerAnalyticsSectionProps> = React.memo(({
  farms,
  recommendations,
  prices,
  orders,
  listings,
  rentals,
}) => {
  const animate = useChartAnimation();

  const activitySummary = useMemo(() => {
    const totalAcres = farms.reduce((sum, f) => sum + (Number(f.total_area_acres) || 0), 0);
    const activeListings = listings.filter((l) => l.status === 'ACTIVE').length;
    const paidOrders = orders.filter((o) => o.payment_status === 'PAID');
    const totalEarnings = paidOrders.reduce((sum, o) => sum + (Number(o.total_amount_inr) || 0), 0);
    return {
      farmsCount: farms.length,
      totalAcres,
      activeListings,
      ordersCount: orders.length,
      paidOrdersCount: paidOrders.length,
      totalEarnings,
      rentalsCount: rentals.length,
    };
  }, [farms, listings, orders, rentals]);

  const yieldChartData = useMemo(
    () =>
      recommendations.slice(0, 5).map((rec) => ({
        crop: rec.crop.name,
        suitability: rec.overall_suitability_score,
        estimated_profit: rec.estimated_profit_inr,
        cost: rec.estimated_cost_inr,
      })),
    [recommendations]
  );

  const salesByCropData = useMemo(() => {
    if (orders.length === 0) return [];
    const byCrop = new Map<string, { crop: string; revenue: number; pending: number; orders: number }>();
    orders.forEach((order) => {
      const isPaid = order.payment_status === 'PAID';
      if (!order.items || order.items.length === 0) return;
      order.items.forEach((item) => {
        const name = item.crop_name || item.item_title || 'Harvest Lot';
        const lineAmt = Number(item.total_price ?? item.subtotal_inr ?? order.total_amount_inr) || 0;
        const existing = byCrop.get(name) || { crop: name, revenue: 0, pending: 0, orders: 0 };
        if (isPaid) {
          existing.revenue += lineAmt;
        } else if (order.status !== 'CANCELLED') {
          existing.pending += lineAmt;
        }
        existing.orders += 1;
        byCrop.set(name, existing);
      });
    });
    return Array.from(byCrop.values())
      .slice(0, 6)
      .map((row) => ({ ...row, shortCrop: truncateLabel(row.crop, 12) }));
  }, [orders]);

  const mandiComparisonData = useMemo(
    () =>
      prices.slice(0, 5).map((p) => ({
        label: `${truncateLabel(p.commodity, 10)} (${truncateLabel(p.market_name, 9)})`,
        fullLabel: `${p.commodity} · ${p.market_name} (${p.state})`,
        min: Number(p.min_price_per_quintal) || 0,
        modal: Number(p.modal_price_per_quintal) || 0,
        max: Number(p.max_price_per_quintal) || 0,
      })),
    [prices]
  );

  return (
    <section aria-label="Farm Analytics Overview" className="space-y-6">
      {/* Real Farming Activity Statistics Strip */}
      <div className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-sm">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-emerald-600" aria-hidden="true" />
            <h3 className="text-sm font-extrabold text-slate-900">
              Farming & Commerce Activity Summary
            </h3>
          </div>
          <span className="text-[11px] font-semibold text-slate-500">Live account records</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
          <div className="p-3 rounded-2xl bg-emerald-50/70 border border-emerald-100">
            <span className="text-[10px] font-bold uppercase text-emerald-700 block">Registered Farms</span>
            <strong className="text-lg font-extrabold text-slate-900">{activitySummary.farmsCount}</strong>
            <span className="text-[11px] text-slate-500 block">{activitySummary.totalAcres.toFixed(1)} acres total</span>
          </div>
          <div className="p-3 rounded-2xl bg-sky-50/70 border border-sky-100">
            <span className="text-[10px] font-bold uppercase text-sky-700 block">Active Listings</span>
            <strong className="text-lg font-extrabold text-slate-900">{activitySummary.activeListings}</strong>
            <span className="text-[11px] text-slate-500 block">{listings.length} total listings</span>
          </div>
          <div className="p-3 rounded-2xl bg-amber-50/70 border border-amber-100">
            <span className="text-[10px] font-bold uppercase text-amber-700 block">Buyer Orders</span>
            <strong className="text-lg font-extrabold text-slate-900">{activitySummary.ordersCount}</strong>
            <span className="text-[11px] text-slate-500 block">{activitySummary.paidOrdersCount} paid orders</span>
          </div>
          <div className="p-3 rounded-2xl bg-purple-50/70 border border-purple-100">
            <span className="text-[10px] font-bold uppercase text-purple-700 block">Paid Earnings</span>
            <strong className="text-lg font-extrabold text-slate-900">{formatINR(activitySummary.totalEarnings)}</strong>
            <span className="text-[11px] text-slate-500 block">Verified receipts</span>
          </div>
          <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/70 col-span-2 sm:col-span-1">
            <span className="text-[10px] font-bold uppercase text-slate-600 block">Machinery Rentals</span>
            <strong className="text-lg font-extrabold text-slate-900">{activitySummary.rentalsCount}</strong>
            <span className="text-[11px] text-slate-500 block">Equipment bookings</span>
          </div>
        </div>
      </div>

      {/* Analytics Chart Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartCard
          badge="CROP PERFORMANCE"
          badgeVariant="green"
          icon={Sprout}
          title="Crop Profit vs Cultivation Cost"
          subtitle="Ranked agronomic matches for your active farm profile"
        >
          <YieldChart data={yieldChartData} />
        </ChartCard>

        {salesByCropData.length > 0 ? (
          <ChartCard
            badge="SALES & EARNINGS"
            badgeVariant="blue"
            icon={IndianRupee}
            title="Direct Harvest Sales by Crop"
            subtitle="Paid revenue vs pending settlements across your marketplace orders"
          >
            <div className="w-full h-72 min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={salesByCropData} margin={{ top: 8, right: 12, left: 4, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID_STROKE} vertical={false} />
                  <XAxis
                    dataKey="shortCrop"
                    stroke={CHART_AXIS_COLOR}
                    fontSize={11}
                    tickLine={false}
                    axisLine={{ stroke: '#cbd5e1' }}
                    interval={0}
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
                      const row = payload?.[0]?.payload as { crop?: string; orders?: number } | undefined;
                      return row ? `${row.crop} (${row.orders} order lines)` : '';
                    }}
                    formatter={(val: any, name: any) => [formatINR(Number(val) || 0), String(name)]}
                  />
                  <Legend verticalAlign="top" align="right" iconType="circle" iconSize={8} wrapperStyle={{ fontSize: '11px', paddingBottom: '8px' }} />
                  <Bar
                    dataKey="revenue"
                    name="Paid Earnings"
                    fill="#16a34a"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={32}
                    isAnimationActive={animate}
                    animationDuration={450}
                  />
                  <Bar
                    dataKey="pending"
                    name="Pending Settlement"
                    fill="#f59e0b"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={32}
                    isAnimationActive={animate}
                    animationDuration={450}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>
        ) : (
          <ChartCard
            badge="MANDI COMPARISON"
            badgeVariant="amber"
            icon={TrendingUp}
            title="Regional Mandi Price Comparison"
            subtitle="Modal vs high wholesale price (₹/Quintal) across top markets"
          >
            {mandiComparisonData.length > 0 ? (
              <div className="w-full h-72 min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={mandiComparisonData} margin={{ top: 8, right: 12, left: 4, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID_STROKE} vertical={false} />
                    <XAxis
                      dataKey="label"
                      stroke={CHART_AXIS_COLOR}
                      fontSize={10}
                      tickLine={false}
                      axisLine={{ stroke: '#cbd5e1' }}
                      minTickGap={10}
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
                      labelFormatter={(_, payload) => payload?.[0]?.payload?.fullLabel || ''}
                      formatter={(val: any, name: any) => [
                        `₹${Number(val).toLocaleString('en-IN')} / Qtl`,
                        String(name),
                      ]}
                    />
                    <Legend verticalAlign="top" align="right" iconType="circle" iconSize={8} wrapperStyle={{ fontSize: '11px', paddingBottom: '8px' }} />
                    <Bar
                      dataKey="modal"
                      name="Modal Price"
                      fill="#16a34a"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={28}
                      isAnimationActive={animate}
                      animationDuration={450}
                    />
                    <Bar
                      dataKey="max"
                      name="Max Price"
                      fill="#0284c7"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={28}
                      isAnimationActive={animate}
                      animationDuration={450}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <EmptyState
                icon={BarChart3}
                title="No Direct Sales or Mandi Data Yet"
                description="Publish a harvest listing in Direct Farm Sales to track buyer earnings and orders."
                actionLabel="Open Direct Sales"
                actionTo="/farmer/sales"
                className="border-0 shadow-none p-6"
              />
            )}
          </ChartCard>
        )}
      </div>
    </section>
  );
});

FarmerAnalyticsSection.displayName = 'FarmerAnalyticsSection';
