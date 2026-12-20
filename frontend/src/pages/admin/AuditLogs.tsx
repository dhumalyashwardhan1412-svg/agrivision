import React, { useEffect, useState } from 'react';
import {
  FileText,
  Shield,
  Search,
  RefreshCw,
  Eye,
  Filter,
  CheckCircle,
  ArrowRight
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { PageHeader } from '../../components/ui/PageHeader';
import { Modal } from '../../components/ui/Modal';
import { TableSkeleton } from '../../components/ui/Skeleton';
import { ErrorAlert } from '../../components/ui/ErrorAlert';
import { EmptyState } from '../../components/ui/EmptyState';
import { DataTable } from '../../components/ui/DataTable';
import { adminV3Api } from '../../services/adminV3Api';
import { AuditLog } from '../../types';
import { useLanguage } from '../../context/LanguageContext';
import { formatDateTime } from '../../utils/formatters';
import { translateDomainValue } from '../../utils/i18nDomain';

export const AuditLogs: React.FC = () => {
  const { t, language } = useLanguage();
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionFilter, setActionFilter] = useState<string>('ALL');
  const [entityFilter, setEntityFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Diff inspection modal
  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null);
  const [diffModalOpen, setDiffModalOpen] = useState(false);

  const fetchLogs = async () => {
    try {
      setLoading(true);
      setError(null);
      const params: any = { limit: 100 };
      if (actionFilter !== 'ALL') params.action = actionFilter;
      if (entityFilter !== 'ALL') params.entity_type = entityFilter;
      const data = await adminV3Api.getAuditLogs(params);
      setLogs(data);
    } catch (err: any) {
      setError(err.response?.data?.detail || t('admin.audit.loadError', 'Failed to fetch audit trails.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [actionFilter, entityFilter]);

  const handleInspect = (log: AuditLog) => {
    setSelectedLog(log);
    setDiffModalOpen(true);
  };

  const filteredLogs = logs.filter((l) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      (l.user_name && l.user_name.toLowerCase().includes(q)) ||
      (l.action && l.action.toLowerCase().includes(q)) ||
      (l.description && l.description.toLowerCase().includes(q)) ||
      (l.entity_type && l.entity_type.toLowerCase().includes(q))
    );
  });

  const getActionBadge = (action: string) => {
    if (action.includes('VERIFY')) return <Badge variant="green" size="sm">{action}</Badge>;
    if (action.includes('REJECT') || action.includes('SUSPEND') || action.includes('DELETE'))
      return <Badge variant="red" size="sm">{action}</Badge>;
    if (action.includes('OFFER') || action.includes('ACCEPT'))
      return <Badge variant="blue" size="sm">{action}</Badge>;
    if (action.includes('STOCK')) return <Badge variant="amber" size="sm">{action}</Badge>;
    return <Badge variant="slate" size="sm">{action}</Badge>;
  };

  return (
    <div className="space-y-6">
      <PageHeader
        variant="admin"
        badge={t('admin.audit.badge', 'IMMUTABLE LEDGER')}
        badgeIcon={Shield}
        title={t('admin.audit.title', 'Platform Audit Trail & Security Logs')}
        subtitle={t('admin.audit.subtitle', 'Tamper-evident logs of negotiations, stock updates, scheme updates, and user moderation.')}
        actions={
          <Button
            onClick={fetchLogs}
            disabled={loading}
            variant="secondary"
            size="sm"
            className="gap-2 bg-white/10 text-white border-white/20 hover:bg-white/20"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span>{t('admin.audit.refreshLogs', 'Refresh Logs')}</span>
          </Button>
        }
      />

      {error && (
        <ErrorAlert
          variant="card"
          title={t('admin.audit.loadErrorTitle', 'Could Not Load Audit Logs')}
          message={error}
          onRetry={fetchLogs}
        />
      )}

      {/* Filter Bar */}
      <Card className="p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <input
            type="text"
            placeholder={t('admin.audit.searchPlaceholder', 'Search by user, action, or description...')}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className="text-xs border border-slate-200 rounded-xl px-3 py-2 bg-white font-semibold text-slate-700"
          >
            <option value="ALL">{t('admin.audit.allActions', 'All Actions')}</option>
            <option value="ACCEPT_OFFER">ACCEPT_OFFER</option>
            <option value="COUNTER_OFFER">COUNTER_OFFER</option>
            <option value="CREATE_OFFER">CREATE_OFFER</option>
            <option value="VERIFY_USER">VERIFY_USER</option>
            <option value="REJECT_VERIFICATION">REJECT_VERIFICATION</option>
            <option value="SUSPEND_USER">SUSPEND_USER</option>
            <option value="ACCOUNT_DELETED">ACCOUNT_DELETED</option>
            <option value="UPDATE_STOCK">UPDATE_STOCK</option>
            <option value="VERIFY_SCHEME">VERIFY_SCHEME</option>
            <option value="SUBMIT_REVIEW">SUBMIT_REVIEW</option>
          </select>

          <select
            value={entityFilter}
            onChange={(e) => setEntityFilter(e.target.value)}
            className="text-xs border border-slate-200 rounded-xl px-3 py-2 bg-white font-semibold text-slate-700"
          >
            <option value="ALL">{t('admin.audit.allEntities', 'All Entities')}</option>
            <option value="Offer">Offer</option>
            <option value="User">User</option>
            <option value="ShopProduct">ShopProduct</option>
            <option value="GovernmentScheme">GovernmentScheme</option>
            <option value="TransactionReview">TransactionReview</option>
          </select>
        </div>
      </Card>

      {/* Logs Table */}
      <Card className="p-6">
        <CardHeader className="px-0 pt-0 mb-4">
          <CardTitle className="text-base font-bold text-slate-900">
            {t('admin.audit.recordedEventsCount', 'Recorded Audit Events ({count})', { count: filteredLogs.length })}
          </CardTitle>
          <CardDescription className="text-xs text-slate-500">
            {t('admin.audit.subtitle', 'Tamper-evident logs of negotiations, stock updates, scheme updates, and user moderation.')}
          </CardDescription>
        </CardHeader>

        {loading ? (
          <TableSkeleton rows={5} cols={6} />
        ) : filteredLogs.length === 0 ? (
          <EmptyState
            icon={FileText}
            title={t('admin.audit.emptyTitle', 'No Audit Records Found')}
            description={t('ui.adjustSearchFilter', 'Try adjusting your search or filter settings.')}
            actionLabel={searchQuery || actionFilter !== 'ALL' || entityFilter !== 'ALL' ? t('common.reset', 'Reset') : t('admin.audit.refreshLogs', 'Refresh Logs')}
            onAction={() => {
              if (searchQuery || actionFilter !== 'ALL' || entityFilter !== 'ALL') {
                setSearchQuery('');
                setActionFilter('ALL');
                setEntityFilter('ALL');
              } else {
                fetchLogs();
              }
            }}
            className="border-0 shadow-none p-6"
          />
        ) : (
          <DataTable
            data={filteredLogs}
            keyExtractor={(l) => l.id}
            columns={[
              {
                key: 'time',
                header: t('admin.audit.colEventTime', 'Event Time'),
                render: (l) => (
                  <span className="font-mono text-[11px] text-slate-500 whitespace-nowrap">
                    {formatDateTime(l.created_at, language)}
                  </span>
                ),
              },
              {
                key: 'initiator',
                header: t('admin.audit.colInitiator', 'Initiator'),
                render: (l) => (
                  <div>
                    <div className="font-bold text-slate-900">{l.user_name || t('admin.audit.systemActor', 'System')}</div>
                    <div className="text-[10px] text-slate-400">{l.user_role ? translateDomainValue('role', l.user_role, t) : t('admin.audit.automatedRole', 'AUTOMATED')}</div>
                  </div>
                ),
              },
              { key: 'action', header: t('admin.audit.colAction', 'Action'), render: (l) => getActionBadge(l.action) },
              {
                key: 'entity',
                header: t('admin.audit.colTargetEntity', 'Target Entity'),
                render: (l) => (
                  <span className="font-mono text-[11px] text-slate-600">
                    {l.entity_type} {l.entity_id ? `#${l.entity_id}` : ''}
                  </span>
                ),
              },
              {
                key: 'summary',
                header: t('admin.audit.colEventSummary', 'Event Summary'),
                className: 'max-w-sm truncate text-slate-800',
                render: (l) => l.description,
              },
              {
                key: 'details',
                header: t('admin.audit.colDetails', 'Details'),
                align: 'right',
                render: (l) =>
                  l.before_state || l.after_state ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleInspect(l)}
                      className="px-2.5 text-[11px] gap-1 text-purple-700 border-purple-200 hover:bg-purple-50"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>{t('admin.audit.diffBtn', 'Diff')}</span>
                    </Button>
                  ) : (
                    <span className="text-slate-300 text-[11px] font-mono">—</span>
                  ),
              },
            ]}
            renderMobileCard={(l) => (
              <div className="space-y-2 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-bold text-slate-900">{l.user_name || t('admin.audit.systemActor', 'System')}</div>
                    <div className="font-mono text-[10px] text-slate-400">
                      {formatDateTime(l.created_at, language)}
                    </div>
                  </div>
                  {getActionBadge(l.action)}
                </div>
                <p className="text-slate-700 break-words">{l.description}</p>
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                  <span className="font-mono text-[11px] text-slate-500">
                    {l.entity_type} {l.entity_id ? `#${l.entity_id}` : ''}
                  </span>
                  {(l.before_state || l.after_state) && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleInspect(l)}
                      className="gap-1 text-purple-700 border-purple-200 hover:bg-purple-50"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>{t('admin.audit.inspectDiff', 'Inspect Diff')}</span>
                    </Button>
                  )}
                </div>
              </div>
            )}
          />
        )}
      </Card>

      {/* Diff Inspection Modal */}
      <Modal
        isOpen={diffModalOpen}
        onClose={() => setDiffModalOpen(false)}
        title={t('admin.audit.modalTitle', 'Audit Event #{id} – State Transition', { id: selectedLog?.id ?? '' })}
      >
        <div className="space-y-4 pt-2">
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs space-y-1">
            <div><span className="font-bold">{t('admin.audit.colAction', 'Action')}:</span> {selectedLog?.action}</div>
            <div><span className="font-bold">{t('admin.audit.colInitiator', 'Initiator')}:</span> {selectedLog?.user_name || t('admin.audit.systemActor', 'System')} ({selectedLog?.user_role ? translateDomainValue('role', selectedLog.user_role, t) : t('admin.audit.automatedRole', 'AUTOMATED')})</div>
            <div><span className="font-bold">{t('admin.audit.colEventSummary', 'Summary')}:</span> {selectedLog?.description}</div>
            <div><span className="font-bold">{t('admin.audit.colEventTime', 'Timestamp')}:</span> {selectedLog && formatDateTime(selectedLog.created_at, language)}</div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <div className="text-xs font-bold text-slate-600 mb-1 flex items-center gap-1">
                <span>{t('admin.audit.beforeState', 'Before State')}</span>
              </div>
              <pre className="p-3 bg-rose-50/50 border border-rose-200 rounded-xl text-[11px] font-mono text-slate-800 max-h-60 overflow-y-auto whitespace-pre-wrap">
                {selectedLog?.before_state ? JSON.stringify(selectedLog.before_state, null, 2) : t('admin.audit.nullState', 'null (Created or Initial)')}
              </pre>
            </div>

            <div>
              <div className="text-xs font-bold text-slate-600 mb-1 flex items-center gap-1">
                <span>{t('admin.audit.afterState', 'After State')}</span>
                <CheckCircle className="w-3 h-3 text-emerald-600" />
              </div>
              <pre className="p-3 bg-emerald-50/50 border border-emerald-200 rounded-xl text-[11px] font-mono text-slate-800 max-h-60 overflow-y-auto whitespace-pre-wrap">
                {selectedLog?.after_state ? JSON.stringify(selectedLog.after_state, null, 2) : 'null'}
              </pre>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <Button variant="outline" onClick={() => setDiffModalOpen(false)}>
              {t('common.close', 'Close')}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
