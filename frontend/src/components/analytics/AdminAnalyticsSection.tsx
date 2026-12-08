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
  const [roleFilter, setRoleFilter] = useState<UserRole | 'ALL'>('ALL');
  const animate = useChartAnimation();

  const userDistribution = useMemo(() => {
    const roles: { key: UserRole; label: string }[] = [
      { key: 'FARMER', label: 'Farmers' },
      { key: 'CUSTOMER', label: 'Buyers' },
      { key: 'SHOPKEEPER', label: 'Dealers' },
      { key: 'ADMIN', label: 'Admins' },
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
  }, [users, roleFilter]);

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
    <div className="inline-flex items-center rounded-xl bg-slate-100 p-1 gap-1" role="group" aria-label="Role filter">
      {(['ALL', 'FARMER', 'CUSTOMER', 'SHOPKEEPER'] as const).map((r) => (
        <button
          key={r}
          type="button"
          onClick={() => setRoleFilter(r)}
          className={`px-2 py-1 rounded-lg text-[10px] font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500 ${
            roleFilter === r ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          {r === 'ALL' ? 'All Roles' : r === 'SHOPKEEPER' ? 'Dealers' : r === 'CUSTOMER' ? 'Buyers' : 'Farmers'}
        </button>
      ))}
    </div>
  );

  return (
    <section aria-label="Admin Platform Analytics" className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <ChartCard
        badge="USER GOVERNANCE"
        badgeVariant="purple"
        icon={Users}
        title="Registered Users & Verification Status"
        subtitle="Live database accounts segmented by role and verification progress"
        actions={roleFilterControl}
      >
        {users.length === 0 ? (
          <EmptyState
            icon={ShieldCheck}
            title="No Registered Accounts Found"
            description="Platform user statistics will appear once user records are loaded."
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
                  formatter={(val: any, name: any) => [`${val} accounts`, String(name)]}
                />
                <Legend verticalAlign="top" align="right" iconType="circle" iconSize={8} wrapperStyle={{ fontSize: '11px', paddingBottom: '8px' }} />
                <Bar
                  dataKey="verified"
                  name="Verified"
                  stackId="users"
                  fill="#16a34a"
                  radius={[0, 0, 0, 0]}
                  maxBarSize={42}
                  isAnimationActive={animate}
                  animationDuration={450}
                />
                <Bar
                  dataKey="pending"
                  name="Pending Review"
                  stackId="users"
                  fill="#f59e0b"
                  radius={[0, 0, 0, 0]}
                  maxBarSize={42}
                  isAnimationActive={animate}
                  animationDuration={450}
                />
                <Bar
                  dataKey="rejected"
                  name="Rejected"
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
        badge="COMMERCE TELEMETRY"
        badgeVariant="blue"
        icon={ShoppingBag}
        title="Platform Order Status & GMV"
        subtitle={`Total GMV: ${formatINR(orderSummary.totalGmv)} · Paid: ${formatINR(orderSummary.paidGmv)} (${orderSummary.totalOrders} orders)`}
      >
        {orderSummary.rows.length === 0 ? (
          <EmptyState
            icon={ShoppingBag}
            title="No Platform Orders Placed Yet"
            description="Order status distribution and gross merchandise volume will appear once buyers place orders."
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
                      `${value} orders (${formatINR(row?.amount || 0)})`,
                      row?.status || 'Status',
                    ];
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

AdminAnalyticsSection.displayName = 'AdminAnalyticsSection';
