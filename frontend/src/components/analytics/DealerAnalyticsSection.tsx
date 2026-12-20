import React, { useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { Package, TrendingUp, AlertTriangle } from 'lucide-react';
import { DealerProduct } from '../../services/dealerV3Api';
import { DemandInsightsResponse, LowStockProduct } from '../../types';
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
import { EmptyState } from '../ui/EmptyState';
import { useLanguage } from '../../context/LanguageContext';
import { translateDomainValue } from '../../utils/i18nDomain';

interface DealerAnalyticsSectionProps {
  products: DealerProduct[];
  lowStock: LowStockProduct[];
  demandInsights: DemandInsightsResponse | null;
}

export const DealerAnalyticsSection: React.FC<DealerAnalyticsSectionProps> = React.memo(({
  products,
  lowStock,
  demandInsights,
}) => {
  const { t, language } = useLanguage();
  const animate = useChartAnimation();

  const inventoryStats = useMemo(() => {
    const byCategory = new Map<
      string,
      { category: string; units: number; valueInr: number; lowCount: number }
    >();

    products.forEach((p) => {
      const cat = p.category || 'Other';
      const entry = byCategory.get(cat) || { category: translateDomainValue('category', cat, t), units: 0, valueInr: 0, lowCount: 0 };
      const qty = Number(p.stock_quantity ?? p.stock) || 0;
      const price = Number(p.price) || 0;
      entry.units += qty;
      entry.valueInr += qty * price;
      byCategory.set(cat, entry);
    });

    const healthCounts = { HEALTHY: 0, LOW: 0, CRITICAL: 0, OUT_OF_STOCK: 0 };
    lowStock.forEach((item) => {
      if (item.status in healthCounts) {
        healthCounts[item.status as keyof typeof healthCounts] += 1;
      }
      if (item.status !== 'HEALTHY') {
        const entry = byCategory.get(item.category);
        if (entry) entry.lowCount += 1;
      }
    });

    const chartRows = Array.from(byCategory.values())
      .sort((a, b) => b.valueInr - a.valueInr)
      .slice(0, 6)
      .map((r) => ({ ...r, shortCategory: truncateLabel(r.category, 12) }));

    const totalValue = products.reduce(
      (s, p) => s + (Number(p.price) || 0) * (Number(p.stock_quantity ?? p.stock) || 0),
      0
    );
    const totalUnits = products.reduce((s, p) => s + (Number(p.stock_quantity ?? p.stock) || 0), 0);

    return { chartRows, healthCounts, totalValue, totalUnits };
  }, [products, lowStock, t]);

  return (
    <section aria-label={t('analytics.dealer.title', 'Dealer Inventory & Demand Analytics')} className="space-y-5">
      {/* Live Catalog & Stock Health Summary */}
      <div className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <Package className="w-4 h-4 text-sky-600" aria-hidden="true" />
            <h3 className="text-sm font-extrabold text-slate-900">
              {t('analytics.dealer.subtitle', 'Live Store Inventory & Replenishment Health')}
            </h3>
          </div>
          <span className="text-xs font-bold text-emerald-700">
            {t('analytics.dealer.catalogValue', 'Catalog Value: {amount}', { amount: formatINR(inventoryStats.totalValue) })}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="p-3 rounded-2xl bg-sky-50/70 border border-sky-100">
            <span className="text-[10px] font-bold uppercase text-sky-700 block">{t('analytics.dealer.catalogSkus', 'Catalog SKUs')}</span>
            <strong className="text-lg font-extrabold text-slate-900">{products.length}</strong>
            <span className="text-[11px] text-slate-500 block">{t('analytics.dealer.totalUnitsSub', '{count} total units', { count: inventoryStats.totalUnits.toLocaleString('en-IN') })}</span>
          </div>
          <div className="p-3 rounded-2xl bg-emerald-50/70 border border-emerald-100">
            <span className="text-[10px] font-bold uppercase text-emerald-700 block">{t('analytics.dealer.healthyStock', 'Healthy Stock')}</span>
            <strong className="text-lg font-extrabold text-slate-900">{inventoryStats.healthCounts.HEALTHY}</strong>
            <span className="text-[11px] text-slate-500 block">{t('analytics.dealer.aboveThresholdSub', 'Above threshold')}</span>
          </div>
          <div className="p-3 rounded-2xl bg-amber-50/70 border border-amber-100">
            <span className="text-[10px] font-bold uppercase text-amber-700 block">{t('analytics.dealer.lowStock', 'Low Stock')}</span>
            <strong className="text-lg font-extrabold text-slate-900">{inventoryStats.healthCounts.LOW}</strong>
            <span className="text-[11px] text-slate-500 block">{t('analytics.dealer.needsReorderSub', 'Needs reorder soon')}</span>
          </div>
          <div className="p-3 rounded-2xl bg-rose-50/70 border border-rose-100">
            <span className="text-[10px] font-bold uppercase text-rose-700 block">{t('analytics.dealer.criticalEmpty', 'Critical / Empty')}</span>
            <strong className="text-lg font-extrabold text-slate-900">
              {inventoryStats.healthCounts.CRITICAL + inventoryStats.healthCounts.OUT_OF_STOCK}
            </strong>
            <span className="text-[11px] text-slate-500 block">{t('analytics.dealer.urgentRestockSub', 'Urgent restock')}</span>
          </div>
        </div>
      </div>

      {/* Two-Card Dealer Chart Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ChartCard
          badge={t('analytics.dealer.inventoryBadge', 'INVENTORY STATISTICS')}
          badgeVariant="blue"
          icon={Package}
          title={t('analytics.dealer.stockChartTitle', 'Stock Valuation & Units by Category')}
          subtitle={t('analytics.dealer.subtitle', 'Live Store Inventory & Replenishment Health')}
        >
          {inventoryStats.chartRows.length === 0 ? (
            <EmptyState
              icon={AlertTriangle}
              title={t('analytics.dealer.emptyTitle', 'No Dealer Analytics Yet')}
              description={t('analytics.dealer.emptyDesc', 'Add catalog products to visualize inventory valuation and demand forecasts.')}
              actionLabel={t('nav.shopInventory', 'Product Catalog')}
              actionTo="/shopkeeper/products"
              className="border-0 shadow-none p-6"
            />
          ) : (
            <div className="w-full h-72 min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={inventoryStats.chartRows} margin={{ top: 8, right: 12, left: 4, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID_STROKE} vertical={false} />
                  <XAxis
                    dataKey="shortCategory"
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
                      const row = payload?.[0]?.payload as { category?: string; units?: number } | undefined;
                      return row ? `${row.category} (${t('analytics.dealer.unitsInStock', '{count} units in stock', { count: row.units ?? 0 })})` : '';
                    }}
                    formatter={(val: any) => [formatINR(Number(val) || 0), t('analytics.dealer.stockValueSeries', 'Stock Value')]}
                  />
                  <Bar
                    dataKey="valueInr"
                    name={t('analytics.dealer.stockValueSeries', 'Stock Value')}
                    fill="#0284c7"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={36}
                    isAnimationActive={animate}
                    animationDuration={450}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCard>

        <ChartCard
          badge={t('analytics.dealer.seasonalBadge', 'SEASONAL DEMAND MODEL')}
          badgeVariant="amber"
          icon={TrendingUp}
          title={t('analytics.dealer.demandChartTitle', 'Revenue & Seasonal Demand Projection')}
          subtitle={
            demandInsights?.data_notice ||
            t('analytics.dealer.seasonalProjection', 'Seasonal Projection')
          }
        >
          {demandInsights && demandInsights.monthly_sales_chart.length > 0 ? (
            <div className="w-full h-72 min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={demandInsights.monthly_sales_chart} margin={{ top: 8, right: 12, left: 4, bottom: 4 }}>
                  <defs>
                    <linearGradient id="dealerOverviewActual" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0284c7" stopOpacity={0.32} />
                      <stop offset="95%" stopColor="#0284c7" stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="dealerOverviewProj" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#16a34a" stopOpacity={0.32} />
                      <stop offset="95%" stopColor="#16a34a" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID_STROKE} vertical={false} />
                  <XAxis
                    dataKey="month"
                    stroke={CHART_AXIS_COLOR}
                    fontSize={11}
                    tickLine={false}
                    axisLine={{ stroke: '#cbd5e1' }}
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
                    formatter={(val: any, name: any) => [formatINR(Number(val) || 0), String(name)]}
                  />
                  <Legend verticalAlign="top" align="right" iconType="circle" iconSize={8} wrapperStyle={{ fontSize: '11px', paddingBottom: '8px' }} />
                  <Area
                    type="monotone"
                    dataKey="actual_sales_inr"
                    name={t('analytics.dealer.baselineTurnover', 'Baseline Turnover')}
                    stroke="#0284c7"
                    strokeWidth={2.5}
                    fill="url(#dealerOverviewActual)"
                    isAnimationActive={animate}
                    animationDuration={450}
                  />
                  <Area
                    type="monotone"
                    dataKey="projected_sales_inr"
                    name={t('analytics.dealer.seasonalProjection', 'Seasonal Projection')}
                    stroke="#16a34a"
                    strokeWidth={2.5}
                    strokeDasharray="4 4"
                    fill="url(#dealerOverviewProj)"
                    isAnimationActive={animate}
                    animationDuration={450}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState
              icon={TrendingUp}
              title={t('analytics.dealer.emptyTitle', 'No Dealer Analytics Yet')}
              description={t('analytics.dealer.emptyDesc', 'Add catalog products to visualize inventory valuation and demand forecasts.')}
              actionLabel={t('nav.demandForecast', 'Demand Insights')}
              actionTo="/shopkeeper/demand"
              className="border-0 shadow-none p-6"
            />
          )}
        </ChartCard>
      </div>
    </section>
  );
});

DealerAnalyticsSection.displayName = 'DealerAnalyticsSection';
