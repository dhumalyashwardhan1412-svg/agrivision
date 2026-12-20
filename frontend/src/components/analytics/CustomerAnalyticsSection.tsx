import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { IndianRupee, PieChart as PieIcon, ShoppingBag } from 'lucide-react';
import { Order } from '../../types';
import { formatINR } from '../../utils/formatters';
import {
  CHART_AXIS_COLOR,
  CHART_GRID_STROKE,
  CHART_TOOLTIP_ITEM_STYLE,
  CHART_TOOLTIP_LABEL_STYLE,
  CHART_TOOLTIP_STYLE,
  ChartCard,
  formatCompactINR,
  formatShortDate,
  truncateLabel,
  useChartAnimation,
} from '../charts/chartUtils';
import { EmptyState } from '../ui/EmptyState';
import { useLanguage } from '../../context/LanguageContext';
import { translateCropName, translateDomainValue } from '../../utils/i18nDomain';

interface CustomerAnalyticsSectionProps {
  orders: Order[];
}

type RangeFilter = 'ALL' | 'LAST_30_DAYS' | 'PAID_ONLY';

const CATEGORY_COLORS = ['#16a34a', '#0284c7', '#d97706', '#7c3aed', '#0d9488', '#475569'];

export const CustomerAnalyticsSection: React.FC<CustomerAnalyticsSectionProps> = React.memo(({ orders }) => {
  const { t, language } = useLanguage();
  const [range, setRange] = useState<RangeFilter>('ALL');
  const animate = useChartAnimation();

  const filteredOrders = useMemo(() => {
    const now = Date.now();
    const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
    return orders.filter((order) => {
      if (range === 'PAID_ONLY') {
        return order.payment_status === 'PAID';
      }
      if (range === 'LAST_30_DAYS') {
        const ts = new Date(order.created_at).getTime();
        return Number.isNaN(ts) || now - ts <= thirtyDaysMs;
      }
      return true;
    });
  }, [orders, range]);

  const spendingSeries = useMemo(() => {
    const sorted = [...filteredOrders].sort(
      (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    );
    return sorted.slice(-10).map((o) => ({
      label: formatShortDate(o.created_at, language) || `#${o.order_number.slice(-4)}`,
      orderNumber: o.order_number,
      amount: Number(o.total_amount_inr) || 0,
      status: o.status,
      paymentStatus: o.payment_status || 'PENDING',
    }));
  }, [filteredOrders, language]);

  const produceBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    filteredOrders.forEach((order) => {
      if (order.status === 'CANCELLED') return;
      if (order.items && order.items.length > 0) {
        order.items.forEach((item) => {
          const rawName = item.crop_name || item.item_title || t('analytics.customer.farmProduceFallback', 'Farm Produce');
          const name = translateCropName(rawName, t);
          const amt =
            Number(item.total_price ?? item.subtotal_inr ?? item.quantity * item.unit_price) || 0;
          map.set(name, (map.get(name) || 0) + (amt > 0 ? amt : Number(order.total_amount_inr) || 0));
        });
      } else {
        const directLabel = t('analytics.customer.directHarvestFallback', 'Direct Harvest');
        map.set(directLabel, (map.get(directLabel) || 0) + (Number(order.total_amount_inr) || 0));
      }
    });
    const rows = Array.from(map.entries())
      .map(([name, value]) => ({ name: truncateLabel(name, 16), fullName: name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 6);
    const total = rows.reduce((s, r) => s + r.value, 0);
    return { rows, total };
  }, [filteredOrders, t]);

  const statusCounts = useMemo(() => {
    const counts = { delivered: 0, active: 0, pendingPayment: 0, cancelled: 0 };
    filteredOrders.forEach((o) => {
      if (o.status === 'DELIVERED') counts.delivered += 1;
      else if (o.status === 'CANCELLED') counts.cancelled += 1;
      else if (o.payment_status === 'PENDING' && o.payment_method === 'UPI') counts.pendingPayment += 1;
      else counts.active += 1;
    });
    return counts;
  }, [filteredOrders]);

  const filterButtons = (
    <div className="inline-flex items-center rounded-xl bg-slate-100 p-1 gap-1" role="group" aria-label={t('analytics.customer.filterAria', 'Analytics filter')}>
      {[
        { id: 'ALL' as const, label: t('analytics.customer.allOrders', 'All Orders') },
        { id: 'LAST_30_DAYS' as const, label: t('analytics.customer.days30', '30 Days') },
        { id: 'PAID_ONLY' as const, label: t('analytics.customer.paidOnly', 'Paid Only') },
      ].map((btn) => (
        <button
          key={btn.id}
          type="button"
          onClick={() => setRange(btn.id)}
          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
            range === btn.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          {btn.label}
        </button>
      ))}
    </div>
  );

  return (
    <section aria-label={t('analytics.customer.title', 'Buyer Purchase & Spending Analytics')} className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <ChartCard
        badge={t('analytics.customer.spendingBadge', 'SPENDING OVERVIEW')}
        badgeVariant="blue"
        icon={IndianRupee}
        title={t('analytics.customer.spendingTitle', 'Purchase & Spending History')}
        subtitle={t('analytics.customer.title', 'Buyer Purchase & Spending Analytics')}
        actions={filterButtons}
      >
        {spendingSeries.length === 0 ? (
          <EmptyState
            icon={ShoppingBag}
            title={t('analytics.customer.emptyTitle', 'No Purchase Analytics Yet')}
            description={t('analytics.customer.emptyDesc', 'Place orders in the marketplace to visualize spending and category breakdowns.')}
            actionLabel={orders.length === 0 ? t('nav.marketplace', 'Marketplace') : t('analytics.customer.allOrders', 'All Orders')}
            actionTo={orders.length === 0 ? '/marketplace' : undefined}
            onAction={orders.length === 0 ? undefined : () => setRange('ALL')}
            className="border-0 shadow-none p-6"
          />
        ) : (
          <div className="w-full h-72 min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={spendingSeries} margin={{ top: 8, right: 12, left: 4, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID_STROKE} vertical={false} />
                <XAxis
                  dataKey="label"
                  stroke={CHART_AXIS_COLOR}
                  fontSize={11}
                  tickLine={false}
                  axisLine={{ stroke: '#cbd5e1' }}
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
                    const row = payload?.[0]?.payload as { orderNumber?: string; status?: string; paymentStatus?: string } | undefined;
                    return row ? `#${row.orderNumber} · ${translateDomainValue('status', row.status || '', t)} (${translateDomainValue('status', row.paymentStatus || '', t)})` : '';
                  }}
                  formatter={(val: any) => [formatINR(Number(val) || 0), t('analytics.customer.orderTotalSeries', 'Order Total')]}
                />
                <Bar
                  dataKey="amount"
                  name={t('analytics.customer.orderSpendSeries', 'Order Spend')}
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
        badge={t('analytics.customer.mixBadge', 'CATEGORY & ORDER MIX')}
        badgeVariant="green"
        icon={PieIcon}
        title={t('analytics.customer.mixTitle', 'Produce Category & Order Statistics')}
        subtitle={t('analytics.customer.title', 'Buyer Purchase & Spending Analytics')}
      >
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-3 text-center text-xs">
          <div className="p-2 rounded-xl bg-emerald-50 border border-emerald-100">
            <span className="text-[10px] font-bold text-emerald-700 block">{t('analytics.customer.delivered', 'Delivered')}</span>
            <strong className="text-sm font-extrabold text-slate-900">{statusCounts.delivered}</strong>
          </div>
          <div className="p-2 rounded-xl bg-sky-50 border border-sky-100">
            <span className="text-[10px] font-bold text-sky-700 block">{t('analytics.customer.active', 'Active')}</span>
            <strong className="text-sm font-extrabold text-slate-900">{statusCounts.active}</strong>
          </div>
          <div className="p-2 rounded-xl bg-amber-50 border border-amber-100">
            <span className="text-[10px] font-bold text-amber-700 block">{t('analytics.customer.awaitingPay', 'Awaiting Pay')}</span>
            <strong className="text-sm font-extrabold text-slate-900">{statusCounts.pendingPayment}</strong>
          </div>
          <div className="p-2 rounded-xl bg-slate-100 border border-slate-200">
            <span className="text-[10px] font-bold text-slate-600 block">{t('analytics.customer.cancelled', 'Cancelled')}</span>
            <strong className="text-sm font-extrabold text-slate-900">{statusCounts.cancelled}</strong>
          </div>
        </div>

        {produceBreakdown.rows.length === 0 ? (
          <EmptyState
            icon={PieIcon}
            title={t('analytics.customer.emptyTitle', 'No Purchase Analytics Yet')}
            description={t('analytics.customer.emptyDesc', 'Place orders in the marketplace to visualize spending and category breakdowns.')}
            className="border-0 shadow-none p-6"
          />
        ) : (
          <div className="w-full h-64 min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart margin={{ top: 4, right: 8, bottom: 4, left: 8 }}>
                <Pie
                  data={produceBreakdown.rows}
                  cx="50%"
                  cy="44%"
                  innerRadius="46%"
                  outerRadius="72%"
                  paddingAngle={2.5}
                  dataKey="value"
                  isAnimationActive={animate}
                  animationDuration={450}
                >
                  {produceBreakdown.rows.map((entry, idx) => (
                    <Cell
                      key={entry.name}
                      fill={CATEGORY_COLORS[idx % CATEGORY_COLORS.length]}
                      stroke="#ffffff"
                      strokeWidth={2}
                    />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={CHART_TOOLTIP_STYLE}
                  itemStyle={CHART_TOOLTIP_ITEM_STYLE}
                  formatter={(value: any, _name: any, props: any) => {
                    const num = Number(value) || 0;
                    const pct =
                      produceBreakdown.total > 0
                        ? Math.round((num / produceBreakdown.total) * 100)
                        : 0;
                    const label = props?.payload?.fullName || props?.name || t('analytics.customer.farmProduceFallback', 'Farm Produce');
                    return [`${formatINR(num)} (${pct}%)`, label];
                  }}
                />
                <Legend
                  layout="horizontal"
                  verticalAlign="bottom"
                  align="center"
                  iconType="circle"
                  iconSize={8}
                  wrapperStyle={{ fontSize: '11px', lineHeight: '16px', paddingTop: '6px' }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        )}
      </ChartCard>
    </section>
  );
});

CustomerAnalyticsSection.displayName = 'CustomerAnalyticsSection';
