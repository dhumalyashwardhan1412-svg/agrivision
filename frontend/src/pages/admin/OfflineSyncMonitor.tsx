import React, { useEffect, useState } from 'react';
import {
  WifiOff,
  Wifi,
  CheckCircle,
  AlertTriangle,
  RefreshCw,
  Clock,
  RotateCcw,
  Layers,
  ArrowUpRight,
  Database
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCardSkeleton, TableSkeleton } from '../../components/ui/Skeleton';
import { ErrorAlert } from '../../components/ui/ErrorAlert';
import { EmptyState } from '../../components/ui/EmptyState';
import { DataTable } from '../../components/ui/DataTable';
import { useToast } from '../../components/ui/Toast';
import { adminV3Api } from '../../services/adminV3Api';
import { OfflineSyncStats, OfflineSyncMonitorItem } from '../../types';
import { useLanguage } from '../../context/LanguageContext';
import { formatTimeOnly } from '../../utils/formatters';
import { translateDomainValue } from '../../utils/i18nDomain';

export const OfflineSyncMonitor: React.FC = () => {
  const { t, language } = useLanguage();
  const [stats, setStats] = useState<OfflineSyncStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [retryingId, setRetryingId] = useState<number | null>(null);
  const toast = useToast();

  const fetchStats = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await adminV3Api.getOfflineSyncStats(
        statusFilter === 'ALL' ? undefined : statusFilter
      );
      setStats(data);
    } catch (err: any) {
      setError(err.response?.data?.detail || t('admin.offlineSync.loadError', 'Failed to fetch offline sync analytics.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, [statusFilter]);

  const handleRetry = async (recordId: number) => {
    try {
      setRetryingId(recordId);
      await adminV3Api.retryOfflineSync(recordId);
      toast.success(t('admin.offlineSync.retriedToast', 'Offline sync record retried successfully.'));
      await fetchStats();
    } catch (err: any) {
      toast.error(err.response?.data?.detail || t('admin.offlineSync.retryFailedToast', 'Retry execution failed.'));
    } finally {
      setRetryingId(null);
    }
  };

  const getStatusBadge = (st: string) => {
    switch (st.toUpperCase()) {
      case 'SUCCESS':
        return <Badge variant="green" size="sm"><CheckCircle className="w-3 h-3 mr-1" /> {translateDomainValue('status', 'SUCCESS', t)}</Badge>;
      case 'FAILED':
        return <Badge variant="red" size="sm"><AlertTriangle className="w-3 h-3 mr-1" /> {translateDomainValue('status', 'FAILED', t)}</Badge>;
      case 'PENDING':
        return <Badge variant="amber" size="sm"><Clock className="w-3 h-3 mr-1" /> {translateDomainValue('status', 'PENDING', t)}</Badge>;
      case 'CONFLICT':
        return <Badge variant="red" size="sm">{translateDomainValue('status', 'CONFLICT', t)}</Badge>;
      default:
        return <Badge variant="slate" size="sm">{st}</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        variant="admin"
        badge={t('admin.offlineSync.badge', 'PWA RESILIENCY ENGINE')}
        badgeIcon={Database}
        title={t('admin.offlineSync.title', 'Offline Mutation Queue & Sync Monitor')}
        subtitle={t('admin.offlineSync.subtitle', 'Supervise field mutations generated under zero or intermittent internet connectivity.')}
        actions={
          <Button
            onClick={fetchStats}
            disabled={loading}
            variant="secondary"
            size="sm"
            className="gap-2 bg-white/10 text-white border-white/20 hover:bg-white/20"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span>{t('admin.offlineSync.refreshQueue', 'Refresh Queue')}</span>
          </Button>
        }
      />

      {error && (
        <ErrorAlert
          variant="card"
          title={t('admin.offlineSync.loadErrorTitle', 'Could Not Load Sync Status')}
          message={error}
          onRetry={fetchStats}
        />
      )}

      {/* KPI Stats */}
      {loading && !stats && (
        <StatCardSkeleton count={4} />
      )}
      {stats && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">{t('admin.offlineSync.totalEvents', 'Total Offline Events')}</span>
              <Database className="w-4 h-4 text-slate-400" />
            </div>
            <div className="text-3xl font-black text-slate-900 mt-2">
              {stats.total_sync_events}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">{t('admin.offlineSync.ingestedDesc', 'Ingested from client IndexedDB')}</div>
          </Card>

          <Card className="p-4 border-l-4 border-l-emerald-500">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">{t('admin.offlineSync.successfullyReconciled', 'Successfully Reconciled')}</span>
              <CheckCircle className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="text-3xl font-black text-emerald-700 mt-2">
              {stats.successful_syncs}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">{t('admin.offlineSync.parityDesc', '100% database parity achieved')}</div>
          </Card>

          <Card className="p-4 border-l-4 border-l-amber-500">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">{t('admin.offlineSync.pendingIngestion', 'Pending Ingestion')}</span>
              <Clock className="w-4 h-4 text-amber-600" />
            </div>
            <div className="text-3xl font-black text-amber-600 mt-2">
              {stats.pending_syncs}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">{t('admin.offlineSync.awaitingDesc', 'Awaiting network trigger')}</div>
          </Card>

          <Card className="p-4 border-l-4 border-l-rose-500">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">{t('admin.offlineSync.failuresConflicts', 'Sync Failures & Conflicts')}</span>
              <AlertTriangle className="w-4 h-4 text-rose-600" />
            </div>
            <div className="text-3xl font-black text-rose-600 mt-2">
              {stats.failed_syncs + stats.conflicts}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">{t('admin.offlineSync.manualRetryDesc', 'Requires manual retry or resolution')}</div>
          </Card>
        </div>
      )}

      {/* Filter Tabs */}
      <Card className="p-4">
        <div className="flex items-center gap-2 overflow-x-auto">
          <span className="text-xs font-bold text-slate-500 mr-2">{t('admin.offlineSync.statusFilter', 'Status:')}</span>
          {['ALL', 'SUCCESS', 'PENDING', 'FAILED', 'CONFLICT'].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition whitespace-nowrap ${
                statusFilter === st
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {translateDomainValue('status', st, t)}
            </button>
          ))}
        </div>
      </Card>

      {/* Sync Records Table */}
      <Card className="p-6">
        <CardHeader className="px-0 pt-0 mb-4">
          <CardTitle className="text-base font-bold text-slate-900">
            {t('admin.offlineSync.telemetryLog', 'Sync Telemetry Log')}
          </CardTitle>
          <CardDescription className="text-xs text-slate-500">
            {t('admin.offlineSync.subtitle', 'Supervise field mutations generated under zero or intermittent internet connectivity.')}
          </CardDescription>
        </CardHeader>

        {loading ? (
          <TableSkeleton rows={5} cols={7} />
        ) : !stats || stats.records.length === 0 ? (
          <EmptyState
            icon={Database}
            title={t('admin.offlineSync.emptyTitle', 'No Sync Records Logged')}
            description={t('ui.adjustSearchFilter', 'Try adjusting your search or filter settings.')}
            actionLabel={statusFilter !== 'ALL' ? t('admin.offlineSync.showAllEvents', 'Show All Events') : t('admin.offlineSync.refreshQueue', 'Refresh Queue')}
            onAction={() => (statusFilter !== 'ALL' ? setStatusFilter('ALL') : fetchStats())}
            className="border-0 shadow-none p-6"
          />
        ) : (
          <DataTable
            data={stats.records}
            keyExtractor={(r) => r.id}
            columns={[
              {
                key: 'id',
                header: t('admin.offlineSync.colRecordId', 'Record ID'),
                render: (r) => <span className="font-mono font-bold text-slate-400">#{r.id}</span>,
              },
              {
                key: 'user',
                header: t('admin.offlineSync.colUser', 'User'),
                render: (r) => (
                  <div>
                    <div className="font-bold text-slate-900">{r.user_name || `#${r.user_id}`}</div>
                    <div className="text-[10px] text-slate-400">{r.user_role ? translateDomainValue('role', r.user_role, t) : ''}</div>
                  </div>
                ),
              },
              {
                key: 'type',
                header: t('admin.offlineSync.colActionType', 'Action Type'),
                render: (r) => <span className="font-mono text-[11px] text-slate-700">{r.sync_item_type}</span>,
              },
              { key: 'status', header: t('common.status', 'Status'), render: (r) => getStatusBadge(r.status) },
              {
                key: 'attempts',
                header: t('admin.offlineSync.colAttempts', 'Attempts'),
                render: (r) => <span className="font-mono text-slate-600">{r.retry_count}</span>,
              },
              {
                key: 'error',
                header: t('admin.offlineSync.colErrorDiag', 'Error / Diagnosis'),
                className: 'max-w-xs truncate text-[11px]',
                render: (r) =>
                  r.error_message ? (
                    <span className="text-rose-600 font-mono">{r.error_message}</span>
                  ) : (
                    <span className="text-slate-400 font-mono">{t('admin.offlineSync.none', 'None')}</span>
                  ),
              },
              {
                key: 'reconciled',
                header: t('admin.offlineSync.colReconciledAt', 'Reconciled At'),
                render: (r) => (
                  <span className="font-mono text-[11px] text-slate-500">
                    {r.synced_at ? formatTimeOnly(r.synced_at, language) : t('admin.offlineSync.pending', 'Pending')}
                  </span>
                ),
              },
              {
                key: 'action',
                header: t('admin.offlineSync.colAction', 'Action'),
                align: 'right',
                render: (r) =>
                  r.status === 'FAILED' || r.status === 'PENDING' ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleRetry(r.id)}
                      disabled={retryingId === r.id}
                      className="px-2.5 text-[11px] gap-1 text-sky-700 border-sky-200 hover:bg-sky-50"
                    >
                      <RotateCcw className={`w-3 h-3 ${retryingId === r.id ? 'animate-spin' : ''}`} />
                      <span>{t('admin.offlineSync.retryBtn', 'Retry')}</span>
                    </Button>
                  ) : null,
              },
            ]}
            renderMobileCard={(r) => (
              <div className="space-y-2 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-bold text-slate-900">{r.user_name || `#${r.user_id}`}</div>
                    <div className="font-mono text-[11px] text-slate-500">#{r.id} · {r.sync_item_type}</div>
                  </div>
                  {getStatusBadge(r.status)}
                </div>
                {r.error_message && (
                  <div className="text-[11px] text-rose-600 font-mono break-all">{r.error_message}</div>
                )}
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                  <span className="text-[11px] text-slate-500">
                    {t('admin.offlineSync.colAttempts', 'Attempts')}: <strong>{r.retry_count}</strong> · {r.synced_at ? formatTimeOnly(r.synced_at, language) : t('admin.offlineSync.pending', 'Pending')}
                  </span>
                  {(r.status === 'FAILED' || r.status === 'PENDING') && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleRetry(r.id)}
                      disabled={retryingId === r.id}
                      className="gap-1 text-sky-700 border-sky-200 hover:bg-sky-50"
                    >
                      <RotateCcw className={`w-3.5 h-3.5 ${retryingId === r.id ? 'animate-spin' : ''}`} />
                      <span>{t('admin.offlineSync.retryBtn', 'Retry')}</span>
                    </Button>
                  )}
                </div>
              </div>
            )}
          />
        )}
      </Card>
    </div>
  );
};
