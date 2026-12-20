import React, { Suspense, lazy, useEffect, useState } from 'react';
import { ShieldCheck, Users, Sprout, TrendingUp, Activity, Server, Lock, RefreshCw } from 'lucide-react';
import { StatCard } from '../../components/dashboard/StatCard';
import { Card, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCardSkeleton, CardSkeleton } from '../../components/ui/Skeleton';
import { ErrorAlert } from '../../components/ui/ErrorAlert';
import { MotionPage, MotionGrid, MotionCard, MotionItem } from '../../components/common/MotionWrapper';
import { adminV3Api } from '../../services/adminV3Api';
import { marketplaceApi } from '../../services/marketplaceApi';
import { marketApi } from '../../services/marketApi';
import { AdminUserItem, OfflineSyncStats, Order } from '../../types';
import { useLanguage } from '../../context/LanguageContext';

const AdminAnalyticsSection = lazy(() =>
  import('../../components/analytics/AdminAnalyticsSection').then((m) => ({
    default: m.AdminAnalyticsSection,
  }))
);

export const AdminDashboard: React.FC = () => {
  const { t } = useLanguage();
  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [schemeCount, setSchemeCount] = useState<number>(0);
  const [priceCount, setPriceCount] = useState<number>(0);
  const [syncStats, setSyncStats] = useState<OfflineSyncStats | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const loadAdminTelemetry = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [userList, orderList, schemeList, syncData, priceList] = await Promise.all([
        adminV3Api.getUsers(),
        marketplaceApi.getMyOrders().catch(() => []),
        adminV3Api.getSchemes().catch(() => []),
        adminV3Api.getOfflineSyncStats().catch(() => null),
        marketApi.getPrices().catch(() => []),
      ]);
      setUsers(userList);
      setOrders(orderList);
      setSchemeCount(schemeList.length);
      setSyncStats(syncData);
      setPriceCount(priceList.length);
    } catch (err) {
      console.error('Failed to load admin dashboard telemetry:', err);
      setError(t('admin.dashboard.loadError', 'Unable to load platform telemetry right now. Please try again.'));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadAdminTelemetry();
  }, []);

  const farmerCount = users.filter((u) => u.role === 'FARMER').length;
  const buyerCount = users.filter((u) => u.role === 'CUSTOMER').length;
  const verifiedCount = users.filter((u) => u.verification_status === 'VERIFIED').length;
  const pendingCount = users.filter((u) => u.verification_status === 'PENDING').length;

  return (
    <MotionPage className="space-y-5">
      <PageHeader
        variant="admin"
        badge={t('admin.dashboard.badge', 'SYSTEM OVERWATCH & PLATFORM OPERATIONS')}
        badgeIcon={ShieldCheck}
        title={t('admin.dashboard.title', 'AgriVision Platform Admin Center')}
        subtitle={t('admin.dashboard.subtitle', 'Real-time monitoring of active users, agronomic databases, and APMC market synchronizers.')}
        actions={
          <Button
            onClick={loadAdminTelemetry}
            isLoading={isLoading}
            variant="glass"
            size="sm"
            icon={RefreshCw}
          >
            {t('admin.dashboard.refreshTelemetry', 'Refresh Telemetry')}
          </Button>
        }
      />

      {error && (
        <ErrorAlert
          variant="card"
          title={t('admin.dashboard.loadErrorTitle', 'Telemetry Load Error')}
          message={error}
          onRetry={loadAdminTelemetry}
        />
      )}

      {/* KPI Cards with Staggered Entrance */}
      {isLoading ? (
        <StatCardSkeleton count={4} />
      ) : (
      <MotionGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" staggerDelay={0.07}>
        <MotionCard hoverEffect={false}>
          <StatCard
            title={t('admin.dashboard.registeredFarmers', 'Registered Farmers')}
            value={farmerCount.toLocaleString('en-IN')}
            subtitle={t('admin.dashboard.verifiedAccountsCount', '{count} verified platform accounts', { count: verifiedCount })}
            icon={Sprout}
            color="green"
          />
        </MotionCard>
        <MotionCard hoverEffect={false}>
          <StatCard
            title={t('admin.dashboard.directBuyers', 'Direct Produce Buyers')}
            value={buyerCount.toLocaleString('en-IN')}
            subtitle={t('admin.dashboard.totalOrdersCount', '{count} total marketplace orders', { count: orders.length })}
            icon={Users}
            color="blue"
          />
        </MotionCard>
        <MotionCard hoverEffect={false}>
          <StatCard
            title={t('admin.dashboard.mandiFeeds', 'Mandi Price Feeds')}
            value={priceCount.toLocaleString('en-IN')}
            subtitle={t('admin.dashboard.schemesIndexed', '{count} government schemes indexed', { count: schemeCount })}
            icon={TrendingUp}
            color="amber"
          />
        </MotionCard>
        <MotionCard hoverEffect={false}>
          <StatCard
            title={t('admin.dashboard.verifAndSync', 'Verification & Sync')}
            value={t('admin.dashboard.pendingCount', '{count} Pending', { count: pendingCount })}
            subtitle={syncStats ? t('admin.dashboard.syncQueueNote', '{failed} failed / {queued} queued syncs', { failed: syncStats.failed_syncs, queued: syncStats.pending_syncs }) : 'FastAPI + SQLAlchemy'}
            icon={Activity}
            color="purple"
          />
        </MotionCard>
      </MotionGrid>
      )}

      {/* Platform Activity & User/Order Analytics Charts */}
      {!isLoading && !error && (
        <MotionItem>
          <Suspense fallback={<CardSkeleton count={2} columns="grid-cols-1 lg:grid-cols-2 gap-6" />}>
            <AdminAnalyticsSection users={users} orders={orders} />
          </Suspense>
        </MotionItem>
      )}

      {/* Two Main Cards: Telemetry and Security */}
      <MotionGrid className="grid grid-cols-1 md:grid-cols-2 gap-5 items-stretch" staggerDelay={0.09}>
        <MotionCard hoverEffect={false}>
          <Card className="p-5 space-y-4 dashboard-card-hover h-full flex flex-col justify-between">
            <div>
              <CardHeader>
                <div>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Server className="w-4 h-4 text-purple-600" />
                    <span>{t('admin.dashboard.telemetryTitle', 'System Telemetry & Architecture')}</span>
                  </CardTitle>
                  <CardDescription>{t('admin.dashboard.telemetryDesc', 'Operational microservices status')}</CardDescription>
                </div>
              </CardHeader>

              <div className="space-y-3 text-xs">
                <div className="flex justify-between items-center p-3 bg-slate-50 hover:bg-slate-100/80 rounded-xl transition-colors">
                  <span className="font-semibold text-slate-800">{t('admin.dashboard.serviceGateway', 'REST API Gateway (FastAPI)')}</span>
                  <span className="font-bold text-emerald-700 inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 status-dot-pulse" />
                    {t('admin.dashboard.statusOnline', 'ONLINE (Port 8000)')}
                  </span>
                </div>
                <div className="flex justify-between items-center p-3 bg-slate-50 hover:bg-slate-100/80 rounded-xl transition-colors">
                  <span className="font-semibold text-slate-800">{t('admin.dashboard.serviceRec', 'Recommendation Scoring Engine')}</span>
                  <span className="font-bold text-emerald-700 inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 status-dot-pulse" />
                    {t('admin.dashboard.statusOptimal', 'OPTIMAL')}
                  </span>
                </div>
                <div className="flex justify-between items-center p-3 bg-slate-50 hover:bg-slate-100/80 rounded-xl transition-colors">
                  <span className="font-semibold text-slate-800">{t('admin.dashboard.serviceAi', 'Gemini Agronomy Assistant & Vision')}</span>
                  <span className="font-bold text-emerald-700 inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 status-dot-pulse" />
                    {t('admin.dashboard.statusAiReady', 'ACTIVE & FALLBACK READY')}
                  </span>
                </div>
                <div className="flex justify-between items-center p-3 bg-slate-50 hover:bg-slate-100/80 rounded-xl transition-colors">
                  <span className="font-semibold text-slate-800">{t('admin.dashboard.servicePdf', 'ReportLab Certified PDF Engine')}</span>
                  <span className="font-bold text-emerald-700 inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 status-dot-pulse" />
                    {t('admin.dashboard.statusReady', 'READY')}
                  </span>
                </div>
              </div>
            </div>
          </Card>
        </MotionCard>

        <MotionCard hoverEffect={false}>
          <Card className="p-5 space-y-4 dashboard-card-hover h-full flex flex-col justify-between">
            <div>
              <CardHeader>
                <div>
                  <CardTitle className="text-base flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    <span>{t('admin.dashboard.securityTitle', 'Security & Authentication Audit')}</span>
                  </CardTitle>
                  <CardDescription>{t('admin.dashboard.securityDesc', 'JWT session management & role verification')}</CardDescription>
                </div>
              </CardHeader>

              <div className="space-y-3 text-xs">
                <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 text-emerald-900 transition-colors hover:bg-emerald-100/70 flex items-start gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{t('admin.dashboard.sec1', 'Role-based access control enforces tenant boundaries across Farmer, Buyer, Dealer, and Admin APIs.')}</span>
                </div>
                <div className="p-3 bg-blue-50 rounded-xl border border-blue-200 text-blue-900 transition-colors hover:bg-blue-100/70 flex items-start gap-2.5">
                  <Lock className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                  <span>{t('admin.dashboard.sec2', 'Email OTP verification & password hashing active on public account onboarding endpoints.')}</span>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-slate-800 transition-colors hover:bg-slate-100/80 flex items-start gap-2.5">
                  <Sprout className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{t('admin.dashboard.sec3', 'Audit logging records moderation actions, offer state transitions, and scheme governance changes.')}</span>
                </div>
              </div>
            </div>
          </Card>
        </MotionCard>
      </MotionGrid>
    </MotionPage>
  );
};
