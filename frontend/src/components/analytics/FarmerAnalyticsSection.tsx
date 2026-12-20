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
import { useLanguage } from '../../context/LanguageContext';
import { translateCropName, translateStateName } from '../../utils/i18nDomain';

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
  const { t, language } = useLanguage();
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
        const rawName = item.crop_name || item.item_title || t('common.crop', 'Crop');
        const name = translateCropName(rawName, t);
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
  }, [orders, t]);

  const mandiComparisonData = useMemo(
    () =>
      prices.slice(0, 5).map((p) => {
        const cropLabel = translateCropName(p.commodity, t);
        const stateLabel = translateStateName(p.state, t);
        return {
          label: `${truncateLabel(cropLabel, 10)} (${truncateLabel(p.market_name, 9)})`,
          fullLabel: `${cropLabel} · ${p.market_name} (${stateLabel})`,
          min: Number(p.min_price_per_quintal) || 0,
          modal: Number(p.modal_price_per_quintal) || 0,
          max: Number(p.max_price_per_quintal) || 0,
        };
      }),
    [prices, t]
  );

  return (
    <section aria-label={t('analytics.farmer.title', 'Farm Analytics Overview')} className="space-y-5">
      {/* Real Farming Activity Statistics Strip */}
      <div className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-sm">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-emerald-600" aria-hidden="true" />
            <h3 className="text-sm font-extrabold text-slate-900">
              {t('analytics.farmer.subtitle', 'Farming & Commerce Activity Summary')}
            </h3>
          </div>
          <span className="text-[11px] font-semibold text-slate-500">{t('analytics.farmer.liveRecords', 'Live account records')}</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
          <div className="p-3 rounded-2xl bg-emerald-50/70 border border-emerald-100">
            <span className="text-[10px] font-bold uppercase text-emerald-700 block">{t('analytics.farmer.registeredFarms', 'Registered Farms')}</span>
            <strong className="text-lg font-extrabold text-slate-900">{activitySummary.farmsCount}</strong>
            <span className="text-[11px] text-slate-500 block">{t('analytics.farmer.acresTotalSub', '{acres} acres total', { acres: activitySummary.totalAcres.toFixed(1) })}</span>
          </div>
          <div className="p-3 rounded-2xl bg-sky-50/70 border border-sky-100">
            <span className="text-[10px] font-bold uppercase text-sky-700 block">{t('analytics.farmer.activeListings', 'Active Listings')}</span>
            <strong className="text-lg font-extrabold text-slate-900">{activitySummary.activeListings}</strong>
            <span className="text-[11px] text-slate-500 block">{t('analytics.farmer.totalListingsSub', '{count} total listings', { count: listings.length })}</span>
          </div>
          <div className="p-3 rounded-2xl bg-amber-50/70 border border-amber-100">
            <span className="text-[10px] font-bold uppercase text-amber-700 block">{t('analytics.farmer.buyerOrders', 'Buyer Orders')}</span>
            <strong className="text-lg font-extrabold text-slate-900">{activitySummary.ordersCount}</strong>
            <span className="text-[11px] text-slate-500 block">{t('analytics.farmer.paidOrdersSub', '{count} paid orders', { count: activitySummary.paidOrdersCount })}</span>
          </div>
          <div className="p-3 rounded-2xl bg-purple-50/70 border border-purple-100">
            <span className="text-[10px] font-bold uppercase text-purple-700 block">{t('analytics.farmer.paidEarnings', 'Paid Earnings')}</span>
            <strong className="text-lg font-extrabold text-slate-900">{formatINR(activitySummary.totalEarnings)}</strong>
            <span className="text-[11px] text-slate-500 block">{t('analytics.farmer.verifiedReceiptsSub', 'Verified receipts')}</span>
          </div>
          <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/70 col-span-2 sm:col-span-1">
            <span className="text-[10px] font-bold uppercase text-slate-600 block">{t('analytics.farmer.machineryRentals', 'Machinery Rentals')}</span>
            <strong className="text-lg font-extrabold text-slate-900">{activitySummary.rentalsCount}</strong>
            <span className="text-[11px] text-slate-500 block">{t('analytics.farmer.bookingsSub', 'Equipment bookings')}</span>
          </div>
        </div>
      </div>

      {/* Analytics Chart Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ChartCard
          badge={t('analytics.farmer.cropPerfBadge', 'CROP PERFORMANCE')}
          badgeVariant="green"
          icon={Sprout}
          title={t('analytics.farmer.cropPerfTitle', 'Crop Profit vs Cultivation Cost')}
          subtitle={t('analytics.farmer.liveRecords', 'Live account records')}
        >
          <YieldChart data={yieldChartData} />
        </ChartCard>

        {salesByCropData.length > 0 ? (
          <ChartCard
            badge={t('analytics.farmer.salesBadge', 'SALES & EARNINGS')}
            badgeVariant="blue"
            icon={IndianRupee}
            title={t('analytics.farmer.salesTitle', 'Direct Harvest Sales by Crop')}
            subtitle={t('analytics.farmer.verifiedReceiptsSub', 'Verified receipts')}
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
                    interval="preserveStartEnd"
                    minTickGap={16}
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
                    labelFormatter={(_, payload) => {
                      const row = payload?.[0]?.payload as { crop?: string; orders?: number } | undefined;
                      return row ? `${row.crop} (${row.orders} ${t('analytics.farmer.orderLinesUnit', 'order lines')})` : '';
                    }}
                    formatter={(val: any, name: any) => [formatINR(Number(val) || 0), String(name)]}
                  />
                  <Legend verticalAlign="top" align="right" iconType="circle" iconSize={8} wrapperStyle={{ fontSize: '11px', paddingBottom: '8px' }} />
                  <Bar
                    dataKey="revenue"
                    name={t('analytics.farmer.paidEarningsSeries', 'Paid Earnings')}
                    fill="#16a34a"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={32}
                    isAnimationActive={animate}
                    animationDuration={450}
                  />
                  <Bar
                    dataKey="pending"
                    name={t('analytics.farmer.pendingSettlementSeries', 'Pending Settlement')}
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
            badge={t('analytics.farmer.mandiBadge', 'MANDI COMPARISON')}
            badgeVariant="amber"
            icon={TrendingUp}
            title={t('analytics.farmer.mandiTitle', 'Regional Mandi Price Comparison')}
            subtitle={t('marketIntel.modalPrice', 'Modal Price')}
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
                      tickFormatter={(v) => formatCompactINR(Number(v), language)}
                    />
                    <Tooltip
                      contentStyle={CHART_TOOLTIP_STYLE}
                      labelStyle={CHART_TOOLTIP_LABEL_STYLE}
                      itemStyle={CHART_TOOLTIP_ITEM_STYLE}
                      labelFormatter={(_, payload) => payload?.[0]?.payload?.fullLabel || ''}
                      formatter={(val: any, name: any) => [
                        `₹${Number(val).toLocaleString('en-IN')} ${t('common.perQtl', '/ Qtl')}`,
                        String(name),
                      ]}
                    />
                    <Legend verticalAlign="top" align="right" iconType="circle" iconSize={8} wrapperStyle={{ fontSize: '11px', paddingBottom: '8px' }} />
                    <Bar
                      dataKey="modal"
                      name={t('marketIntel.modalPrice', 'Modal Price')}
                      fill="#16a34a"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={28}
                      isAnimationActive={animate}
                      animationDuration={450}
                    />
                    <Bar
                      dataKey="max"
                      name={t('marketIntel.maxPrice', 'Max Price')}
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
                title={t('analytics.farmer.emptyTitle', 'No Farm Analytics Available')}
                description={t('analytics.farmer.emptyDesc', 'Add a farm, crop recommendations, or produce listings to visualize analytics.')}
                actionLabel={t('farmer.directSales', 'Direct Farm Sales')}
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
