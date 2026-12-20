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
import { Users, ShoppingBag, ShieldCheck } from 'lucide-react';
import { AdminUserItem, Order, UserRole } from '../../types';
import { formatINR } from '../../utils/formatters';
import {
  CHART_AXIS_COLOR,
  CHART_GRID_STROKE,
  CHART_TOOLTIP_ITEM_STYLE,
  CHART_TOOLTIP_LABEL_STYLE,
  CHART_TOOLTIP_STYLE,
  ChartCard,
  useChartAnimation,
} from '../charts/chartUtils';
import { EmptyState } from '../ui/EmptyState';
import { useLanguage } from '../../context/LanguageContext';
import { translateDomainValue } from '../../utils/i18nDomain';

interface AdminAnalyticsSectionProps {
  users: AdminUserItem[];
  orders: Order[];
}

const STATUS_COLORS: Record<string, string> = {
  DELIVERED: '#16a34a',
  CONFIRMED: '#0284c7',
  PACKED: '#0d9488',
  IN_TRANSIT: '#d97706',
  PENDING: '#7c3aed',
  CANCELLED: '#ef4444',
};

export const AdminAnalyticsSection: React.FC<AdminAnalyticsSectionProps> = React.memo(({
  users,
  orders,
}) => {
  const { t } = useLanguage();
  const [roleFilter, setRoleFilter] = useState<UserRole | 'ALL'>('ALL');
  const animate = useChartAnimation();

  const userDistribution = useMemo(() => {
    const roles: { key: UserRole; label: string }[] = [
      { key: 'FARMER', label: translateDomainValue('role', 'FARMER', t) },
      { key: 'CUSTOMER', label: translateDomainValue('role', 'CUSTOMER', t) },
      { key: 'SHOPKEEPER', label: translateDomainValue('role', 'SHOPKEEPER', t) },
      { key: 'ADMIN', label: translateDomainValue('role', 'ADMIN', t) },
    ];
    return roles
      .filter((r) => roleFilter === 'ALL' || r.key === roleFilter)
      .map((r) => {
        const subset = users.filter((u) => u.role === r.key);
        const verified = subset.filter((u) => u.verification_status === 'VERIFIED').length;
        const pending = subset.filter((u) => u.verification_status === 'PENDING').length;
        const rejected = subset.filter((u) => u.verification_status === 'REJECTED').length;
        return {
          role: r.label,
          verified,
          pending,
          rejected,
          total: subset.length,
        };
      });
  }, [users, roleFilter, t]);

  const orderSummary = useMemo(() => {
    const map = new Map<string, { status: string; count: number; amount: number }>();
    let totalGmv = 0;
    let paidGmv = 0;
    orders.forEach((o) => {
      const amt = Number(o.total_amount_inr) || 0;
      totalGmv += amt;
      if (o.payment_status === 'PAID') paidGmv += amt;
      const st = o.status || 'PENDING';
      const entry = map.get(st) || { status: st, count: 0, amount: 0 };
      entry.count += 1;
      entry.amount += amt;
      map.set(st, entry);
    });
    return {
      rows: Array.from(map.values()),
      totalOrders: orders.length,
      totalGmv,
      paidGmv,
    };
  }, [orders]);

  const roleFilterControl = (
    <div className="inline-flex items-center rounded-xl bg-slate-100 p-1 gap-1" role="group" aria-label={t('analytics.admin.roleFilterAria', 'Role filter')}>
      {(['ALL', 'FARMER', 'CUSTOMER', 'SHOPKEEPER'] as const).map((r) => (
        <button
          key={r}
          type="button"
          onClick={() => setRoleFilter(r)}
          className={`px-2 py-1 rounded-lg text-[10px] font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500 ${
            roleFilter === r ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          {r === 'ALL' ? t('analytics.admin.allRoles', 'All Roles') : translateDomainValue('role', r, t)}
        </button>
      ))}
    </div>
  );

  return (
    <section aria-label={t('analytics.admin.title', 'Admin Platform Analytics')} className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <ChartCard
        badge={t('analytics.admin.userGovBadge', 'USER GOVERNANCE')}
        badgeVariant="purple"
        icon={Users}
        title={t('analytics.admin.userChartTitle', 'Registered Users & Verification Status')}
        subtitle={t('analytics.admin.title', 'Admin Platform Analytics')}
        actions={roleFilterControl}
      >
        {users.length === 0 ? (
          <EmptyState
            icon={ShieldCheck}
            title={t('analytics.admin.emptyUsersTitle', 'No User Role Data')}
            description={t('ui.adjustSearchFilter', 'Try adjusting your search or filter settings.')}
            className="border-0 shadow-none p-6"
          />
        ) : (
          <div className="w-full h-72 min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={userDistribution} margin={{ top: 8, right: 12, left: 4, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID_STROKE} vertical={false} />
                <XAxis
                  dataKey="role"
                  stroke={CHART_AXIS_COLOR}
                  fontSize={11}
                  tickLine={false}
                  axisLine={{ stroke: '#cbd5e1' }}
                />
                <YAxis
                  width={42}
                  allowDecimals={false}
                  stroke={CHART_AXIS_COLOR}
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  contentStyle={CHART_TOOLTIP_STYLE}
                  labelStyle={CHART_TOOLTIP_LABEL_STYLE}
                  itemStyle={CHART_TOOLTIP_ITEM_STYLE}
                  formatter={(val: any, name: any) => [`${val} ${t('analytics.admin.accountsUnit', 'accounts')}`, String(name)]}
                />
                <Legend verticalAlign="top" align="right" iconType="circle" iconSize={8} wrapperStyle={{ fontSize: '11px', paddingBottom: '8px' }} />
                <Bar
                  dataKey="verified"
                  name={t('analytics.admin.verifiedSeries', 'Verified')}
                  stackId="users"
                  fill="#16a34a"
                  radius={[0, 0, 0, 0]}
                  maxBarSize={42}
                  isAnimationActive={animate}
                  animationDuration={450}
                />
                <Bar
                  dataKey="pending"
                  name={t('analytics.admin.pendingSeries', 'Pending Review')}
                  stackId="users"
                  fill="#f59e0b"
                  radius={[0, 0, 0, 0]}
                  maxBarSize={42}
                  isAnimationActive={animate}
                  animationDuration={450}
                />
                <Bar
                  dataKey="rejected"
                  name={t('analytics.admin.rejectedSeries', 'Rejected')}
                  stackId="users"
                  fill="#ef4444"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={42}
                  isAnimationActive={animate}
                  animationDuration={450}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </ChartCard>

      <ChartCard
        badge={t('analytics.admin.commerceBadge', 'COMMERCE TELEMETRY')}
        badgeVariant="blue"
        icon={ShoppingBag}
        title={t('analytics.admin.orderChartTitle', 'Platform Order Status & GMV')}
        subtitle={t('analytics.admin.orderSub', 'Total GMV: {gmv} · Paid: {paid} ({count} orders)', {
          gmv: formatINR(orderSummary.totalGmv),
          paid: formatINR(orderSummary.paidGmv),
          count: orderSummary.totalOrders,
        })}
      >
        {orderSummary.rows.length === 0 ? (
          <EmptyState
            icon={ShoppingBag}
            title={t('analytics.admin.emptyOrdersTitle', 'No Platform Order Data')}
            description={t('ui.noRecordsFound', 'No Records Found')}
            className="border-0 shadow-none p-6"
          />
        ) : (
          <div className="w-full h-72 min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart margin={{ top: 4, right: 8, bottom: 4, left: 8 }}>
                <Pie
                  data={orderSummary.rows}
                  cx="50%"
                  cy="44%"
                  innerRadius="46%"
                  outerRadius="72%"
                  paddingAngle={2.5}
                  dataKey="count"
                  nameKey="status"
                  isAnimationActive={animate}
                  animationDuration={450}
                >
                  {orderSummary.rows.map((entry) => (
                    <Cell
                      key={entry.status}
                      fill={STATUS_COLORS[entry.status] || '#64748b'}
                      stroke="#ffffff"
                      strokeWidth={2}
                    />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={CHART_TOOLTIP_STYLE}
                  itemStyle={CHART_TOOLTIP_ITEM_STYLE}
                  formatter={(value: any, _name: any, props: any) => {
                    const row = props?.payload as { status?: string; amount?: number } | undefined;
                    return [
                      `${value} ${t('analytics.admin.ordersUnit', 'orders')} (${formatINR(row?.amount || 0)})`,
                      row?.status ? translateDomainValue('status', row.status, t) : t('analytics.admin.statusLabel', 'Status'),
                    ];
                  }}
                />
                <Legend
                  layout="horizontal"
                  verticalAlign="bottom"
                  align="center"
                  iconType="circle"
                  iconSize={8}
                  formatter={(val) => translateDomainValue('status', String(val), t)}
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

AdminAnalyticsSection.displayName = 'AdminAnalyticsSection';
