import React, { useEffect, useState } from 'react';
import {
  Users,
  ShieldCheck,
  ShieldAlert,
  Search,
  CheckCircle,
  XCircle,
  AlertTriangle,
  RefreshCw,
  Clock,
  Filter,
  Eye,
  Trash2
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { formatDate } from '../../utils/formatters';
import { translateDomainValue, translateStateName } from '../../utils/i18nDomain';
import { Card, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { PageHeader } from '../../components/ui/PageHeader';
import { Modal } from '../../components/ui/Modal';
import { TableSkeleton } from '../../components/ui/Skeleton';
import { ErrorAlert } from '../../components/ui/ErrorAlert';
import { EmptyState } from '../../components/ui/EmptyState';
import { DataTable } from '../../components/ui/DataTable';
import { useToast } from '../../components/ui/Toast';
import { adminV3Api } from '../../services/adminV3Api';
import {
  AdminUserItem,
  UserRole,
  UserAccountStatus,
  UserVerificationStatus
} from '../../types';

export const VerificationManager: React.FC = () => {
  const { user: currentUser } = useAuth();
  const { t, language } = useLanguage();
  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  // Filters
  const [selectedRole, setSelectedRole] = useState<UserRole | 'ALL'>('ALL');
  const [selectedVerification, setSelectedVerification] = useState<UserVerificationStatus | 'ALL'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Action Modals
  const [selectedUser, setSelectedUser] = useState<AdminUserItem | null>(null);
  const [verifyModalOpen, setVerifyModalOpen] = useState(false);
  const [verifyNotes, setVerifyNotes] = useState('');

  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  const [suspendModalOpen, setSuspendModalOpen] = useState(false);
  const [suspendReason, setSuspendReason] = useState('');
  const [suspendDays, setSuspendDays] = useState(7);

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const [actionLoading, setActionLoading] = useState(false);
  const toast = useToast();

  const fetchUsers = async () => {
    try {
      setLoading(true);
      setError(null);
      const params: any = {};
      if (selectedRole !== 'ALL') params.role = selectedRole;
      if (selectedVerification !== 'ALL') params.verification_filter = selectedVerification;
      if (searchQuery.trim()) params.q = searchQuery.trim();

      const data = await adminV3Api.getUsers(params);
      setUsers(data);
    } catch (err: any) {
      setError(err.response?.data?.detail || t('admin.verification.loadError', 'Failed to fetch user directory.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, [selectedRole, selectedVerification]);

  const handleVerify = async () => {
    if (!selectedUser) return;
    try {
      setActionLoading(true);
      await adminV3Api.verifyUser(selectedUser.id, verifyNotes);
      setVerifyModalOpen(false);
      setVerifyNotes('');
      toast.success(t('admin.verification.verifiedToast', 'User verified successfully.'));
      await fetchUsers();
    } catch (err: any) {
      toast.error(err.response?.data?.detail || t('common.error', 'Failed to verify user.'));
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async () => {
    if (!selectedUser) return;
    if (!rejectReason.trim()) {
      toast.warning(t('admin.verification.enterRejectReason', 'Please enter a rejection reason.'));
      return;
    }
    try {
      setActionLoading(true);
      await adminV3Api.rejectVerification(selectedUser.id, rejectReason);
      setRejectModalOpen(false);
      setRejectReason('');
      toast.info(t('admin.verification.rejectedToast', 'User verification rejected.'));
      await fetchUsers();
    } catch (err: any) {
      toast.error(err.response?.data?.detail || t('common.error', 'Failed to reject verification.'));
    } finally {
      setActionLoading(false);
    }
  };

  const handleSuspend = async () => {
    if (!selectedUser) return;
    if (!suspendReason.trim()) {
      toast.warning(t('admin.verification.enterSuspendReason', 'Please enter a reason for suspension.'));
      return;
    }
    try {
      setActionLoading(true);
      await adminV3Api.suspendUser(selectedUser.id, suspendReason, suspendDays);
      setSuspendModalOpen(false);
      setSuspendReason('');
      toast.warning(t('admin.verification.suspendedToast', 'User account suspended.'));
      await fetchUsers();
    } catch (err: any) {
      toast.error(err.response?.data?.detail || t('common.error', 'Failed to suspend user.'));
    } finally {
      setActionLoading(false);
    }
  };

  const handleActivate = async (userId: number) => {
    try {
      setActionLoading(true);
      await adminV3Api.activateUser(userId);
      toast.success(t('admin.verification.activatedToast', 'User account activated.'));
      await fetchUsers();
    } catch (err: any) {
      toast.error(err.response?.data?.detail || t('common.error', 'Failed to activate user.'));
    } finally {
      setActionLoading(false);
    }
  };

  const openDeleteModal = (user: AdminUserItem) => {
    setSelectedUser(user);
    setDeleteError(null);
    setDeleteModalOpen(true);
  };

  const closeDeleteModal = () => {
    if (actionLoading) return;
    setDeleteModalOpen(false);
    setDeleteError(null);
  };

  const handleDeleteAccount = async () => {
    if (!selectedUser) return;

    try {
      setActionLoading(true);
      setDeleteError(null);
      const deletedId = selectedUser.id;
      await adminV3Api.deleteUser(deletedId);
      setUsers((prev) => prev.filter((item) => item.id !== deletedId));
      setDeleteModalOpen(false);
      setSelectedUser(null);
      setSuccessNotice(t('admin.verification.deletedToast', 'Account deleted successfully.'));
    } catch (err: any) {
      setDeleteError(err.response?.data?.detail || t('common.error', 'Failed to delete user account.'));
    } finally {
      setActionLoading(false);
    }
  };

  const getVerificationBadge = (status: UserVerificationStatus) => {
    switch (status) {
      case 'VERIFIED':
        return <Badge variant="green" size="sm"><CheckCircle className="w-3 h-3 mr-1" /> {translateDomainValue('status', 'VERIFIED', t)}</Badge>;
      case 'REJECTED':
        return <Badge variant="red" size="sm"><XCircle className="w-3 h-3 mr-1" /> {translateDomainValue('status', 'REJECTED', t)}</Badge>;
      case 'PENDING':
      default:
        return <Badge variant="amber" size="sm"><Clock className="w-3 h-3 mr-1" /> {translateDomainValue('status', 'PENDING', t)}</Badge>;
    }
  };

  const getRoleBadge = (role: UserRole) => {
    switch (role) {
      case 'FARMER':
        return <Badge variant="green" size="sm">{translateDomainValue('role', 'FARMER', t)}</Badge>;
      case 'CUSTOMER':
        return <Badge variant="blue" size="sm">{translateDomainValue('role', 'CUSTOMER', t)}</Badge>;
      case 'SHOPKEEPER':
        return <Badge variant="purple" size="sm">{translateDomainValue('role', 'SHOPKEEPER', t)}</Badge>;
      case 'ADMIN':
        return <Badge variant="slate" size="sm">{translateDomainValue('role', 'ADMIN', t)}</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        variant="admin"
        badge={t('admin.verification.badge', 'ADMIN V3 GOVERNANCE')}
        badgeIcon={ShieldCheck}
        title={t('admin.verification.title', 'User Verification & Moderation')}
        subtitle={t('admin.verification.subtitle', 'Review applicant identities, manage role verification badges, and govern network accounts.')}
        actions={
          <Button
            onClick={fetchUsers}
            disabled={loading}
            variant="secondary"
            size="sm"
            className="gap-2 bg-white/10 text-white border-white/20 hover:bg-white/20"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span>{t('common.refresh', 'Refresh')}</span>
          </Button>
        }
      />

      {successNotice && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-emerald-800 text-xs font-semibold flex items-center justify-between gap-3">
          <span className="flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{successNotice}</span>
          </span>
          <button
            type="button"
            onClick={() => setSuccessNotice(null)}
            className="text-emerald-700 hover:text-emerald-900 font-bold"
          >
            {t('admin.verification.dismiss', 'Dismiss')}
          </button>
        </div>
      )}

      {error && (
        <ErrorAlert
          variant="card"
          title={t('admin.verification.loadErrorTitle', 'Could Not Load Users')}
          message={error}
          onRetry={fetchUsers}
        />
      )}

      {/* Filter Bar */}
      <Card className="p-4 space-y-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              placeholder={t('admin.verification.searchPlaceholder', 'Search by name, email, or state...')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && fetchUsers()}
              className="w-full pl-9 pr-4 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Role Filter */}
            <select
              value={selectedRole}
              onChange={(e) => setSelectedRole(e.target.value as any)}
              className="text-xs border border-slate-200 rounded-xl px-3 py-2 bg-white font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-purple-500"
            >
              <option value="ALL">{t('admin.verification.allRoles', 'All Roles')}</option>
              <option value="FARMER">{translateDomainValue('role', 'FARMER', t)}</option>
              <option value="CUSTOMER">{translateDomainValue('role', 'CUSTOMER', t)}</option>
              <option value="SHOPKEEPER">{translateDomainValue('role', 'SHOPKEEPER', t)}</option>
              <option value="ADMIN">{translateDomainValue('role', 'ADMIN', t)}</option>
            </select>

            {/* Verification Status Filter */}
            <select
              value={selectedVerification}
              onChange={(e) => setSelectedVerification(e.target.value as any)}
              className="text-xs border border-slate-200 rounded-xl px-3 py-2 bg-white font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-purple-500"
            >
              <option value="ALL">{t('admin.verification.allVerifications', 'All Verifications')}</option>
              <option value="PENDING">{t('admin.verification.pendingReview', 'Pending Review')}</option>
              <option value="VERIFIED">{translateDomainValue('status', 'VERIFIED', t)}</option>
              <option value="REJECTED">{translateDomainValue('status', 'REJECTED', t)}</option>
            </select>
          </div>
        </div>
      </Card>

      {/* User Directory Table */}
      <Card className="p-6">
        <CardHeader className="px-0 pt-0 mb-4">
          <CardTitle className="text-base font-bold text-slate-900">
            {t('admin.verification.registeredUsersCount', 'Registered Users ({count})', { count: users.length })}
          </CardTitle>
          <CardDescription className="text-xs text-slate-500">
            {t('admin.verification.subtitle', 'Review credentials, verify profiles to grant high-trust badges, or suspend accounts for policy violations.')}
          </CardDescription>
        </CardHeader>

        {loading ? (
          <TableSkeleton rows={5} cols={6} />
        ) : users.length === 0 ? (
          <EmptyState
            icon={Users}
            title={t('admin.verification.emptyTitle', 'No Matching Accounts Found')}
            description={t('ui.adjustSearchFilter', 'Try adjusting your search or filter settings.')}
            actionLabel={selectedRole !== 'ALL' || selectedVerification !== 'ALL' || searchQuery ? t('common.reset', 'Reset') : t('common.refresh', 'Refresh')}
            onAction={() => {
              if (selectedRole !== 'ALL' || selectedVerification !== 'ALL' || searchQuery) {
                setSelectedRole('ALL');
                setSelectedVerification('ALL');
                setSearchQuery('');
              } else {
                fetchUsers();
              }
            }}
            className="border-0 shadow-none p-6"
          />
        ) : (
          <DataTable
            data={users}
            keyExtractor={(u) => u.id}
            columns={[
              {
                key: 'user',
                header: t('admin.verification.colUser', 'User'),
                render: (u) => (
                  <div>
                    <div className="font-bold text-slate-900 text-sm">{u.full_name}</div>
                    <div className="text-[11px] text-slate-400 font-mono">{u.email}</div>
                  </div>
                ),
              },
              { key: 'role', header: t('common.role', 'Role'), render: (u) => getRoleBadge(u.role) },
              {
                key: 'location',
                header: t('auth.locationDetails', 'Location'),
                render: (u) => <span className="text-slate-600">{u.district ? `${u.district}, ${translateStateName(u.state || '', t)}` : (u.state ? translateStateName(u.state, t) : t('common.na', 'N/A'))}</span>,
              },
              {
                key: 'verification',
                header: t('admin.verification.colVerification', 'Verification'),
                render: (u) => (
                  <div>
                    {getVerificationBadge(u.verification_status)}
                    {u.verified_at && (
                      <div className="text-[10px] text-slate-400 mt-0.5">
                        {formatDate(u.verified_at, language)}
                      </div>
                    )}
                  </div>
                ),
              },
              {
                key: 'status',
                header: t('admin.verification.colAccountStatus', 'Account Status'),
                render: (u) => (
                  <span className={`text-[11px] font-bold ${u.status === 'ACTIVE' ? 'text-emerald-700' : 'text-rose-600'}`}>
                    {translateDomainValue('status', u.status, t)}
                  </span>
                ),
              },
              {
                key: 'actions',
                header: t('admin.verification.colModerationActions', 'Moderation Actions'),
                align: 'right',
                render: (u) => (
                  <div className="flex items-center justify-end gap-1.5">
                    {u.verification_status !== 'VERIFIED' && (
                      <Button
                        size="sm"
                        onClick={() => {
                          setSelectedUser(u);
                          setVerifyModalOpen(true);
                        }}
                        className="px-2.5 text-[11px] bg-emerald-700 hover:bg-emerald-800 text-white gap-1"
                      >
                        <CheckCircle className="w-3 h-3" />
                        <span>{t('admin.verification.verifyBtn', 'Verify')}</span>
                      </Button>
                    )}
                    {u.verification_status === 'PENDING' && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setSelectedUser(u);
                          setRejectModalOpen(true);
                        }}
                        className="px-2.5 text-[11px] text-rose-600 border-rose-200 hover:bg-rose-50 gap-1"
                      >
                        <XCircle className="w-3 h-3" />
                        <span>{t('admin.verification.rejectBtn', 'Reject')}</span>
                      </Button>
                    )}
                    {u.status === 'ACTIVE' ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setSelectedUser(u);
                          setSuspendModalOpen(true);
                        }}
                        className="px-2.5 text-[11px] text-amber-600 border-amber-200 hover:bg-amber-50"
                      >
                        {t('admin.verification.suspendBtn', 'Suspend')}
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleActivate(u.id)}
                        className="px-2.5 text-[11px] text-emerald-700 border-emerald-200 hover:bg-emerald-50"
                      >
                        {t('admin.verification.reactivateBtn', 'Reactivate')}
                      </Button>
                    )}
                    {u.role !== 'ADMIN' && u.id !== currentUser?.id && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openDeleteModal(u)}
                        className="px-2.5 text-[11px] text-rose-700 border-rose-300 bg-rose-50/70 hover:bg-rose-600 hover:text-white hover:border-rose-600 gap-1 transition-colors"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>{t('admin.verification.deleteBtn', 'Delete')}</span>
                      </Button>
                    )}
                  </div>
                ),
              },
            ]}
            renderMobileCard={(u) => (
              <div className="space-y-3 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 text-sm truncate">{u.full_name}</div>
                    <div className="text-[11px] text-slate-500 font-mono break-all">{u.email}</div>
                    <div className="text-slate-500 mt-0.5">{u.district ? `${u.district}, ${translateStateName(u.state || '', t)}` : (u.state ? translateStateName(u.state, t) : t('common.na', 'N/A'))}</div>
                  </div>
                  {getRoleBadge(u.role)}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                  {getVerificationBadge(u.verification_status)}
                  <span className={`text-[11px] font-bold ${u.status === 'ACTIVE' ? 'text-emerald-700' : 'text-rose-600'}`}>
                    {translateDomainValue('status', u.status, t)}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  {u.verification_status !== 'VERIFIED' && (
                    <Button
                      size="sm"
                      onClick={() => {
                        setSelectedUser(u);
                        setVerifyModalOpen(true);
                      }}
                      className="bg-emerald-700 hover:bg-emerald-800 text-white gap-1"
                    >
                      <CheckCircle className="w-3.5 h-3.5" />
                      <span>{t('admin.verification.verifyBtn', 'Verify')}</span>
                    </Button>
                  )}
                  {u.verification_status === 'PENDING' && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setSelectedUser(u);
                        setRejectModalOpen(true);
                      }}
                      className="text-rose-600 border-rose-200 hover:bg-rose-50 gap-1"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>{t('admin.verification.rejectBtn', 'Reject')}</span>
                    </Button>
                  )}
                  {u.status === 'ACTIVE' ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setSelectedUser(u);
                        setSuspendModalOpen(true);
                      }}
                      className="text-amber-600 border-amber-200 hover:bg-amber-50"
                    >
                      {t('admin.verification.suspendBtn', 'Suspend')}
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleActivate(u.id)}
                      className="text-emerald-700 border-emerald-200 hover:bg-emerald-50"
                    >
                      {t('admin.verification.reactivateBtn', 'Reactivate')}
                    </Button>
                  )}
                  {u.role !== 'ADMIN' && u.id !== currentUser?.id && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openDeleteModal(u)}
                      className="text-rose-700 border-rose-300 bg-rose-50/70 hover:bg-rose-600 hover:text-white gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{t('admin.verification.deleteBtn', 'Delete')}</span>
                    </Button>
                  )}
                </div>
              </div>
            )}
          />
        )}
      </Card>

      {/* Verify User Modal */}
      <Modal
        isOpen={verifyModalOpen}
        onClose={() => setVerifyModalOpen(false)}
        title={t('admin.verification.verifyModalTitle', 'Verify {name}', { name: selectedUser?.full_name || '' })}
      >
        <div className="space-y-4 pt-2">
          <p className="text-xs text-slate-500">
            {t('admin.verification.subtitle', 'Review applicant identities, manage role verification badges, and govern network accounts.')}
          </p>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {t('admin.verification.notesLabel', 'Admin Verification Notes (Optional)')}
            </label>
            <textarea
              rows={3}
              value={verifyNotes}
              onChange={(e) => setVerifyNotes(e.target.value)}
              placeholder={t('admin.verification.notesLabel', 'Admin Verification Notes (Optional)')}
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setVerifyModalOpen(false)}>
              {t('common.cancel', 'Cancel')}
            </Button>
            <Button
              onClick={handleVerify}
              disabled={actionLoading}
              className="bg-emerald-700 hover:bg-emerald-800 text-white"
            >
              {actionLoading ? t('admin.verification.verifying', 'Verifying...') : t('admin.verification.confirmVerify', 'Confirm Verification')}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Reject Verification Modal */}
      <Modal
        isOpen={rejectModalOpen}
        onClose={() => setRejectModalOpen(false)}
        title={t('admin.verification.rejectModalTitle', 'Reject Verification: {name}', { name: selectedUser?.full_name || '' })}
      >
        <div className="space-y-4 pt-2">
          <p className="text-xs text-slate-500">
            {t('admin.verification.enterRejectReason', 'Please enter a rejection reason.')}
          </p>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {t('admin.verification.rejectReasonLabel', 'Rejection Reason *')}
            </label>
            <textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder={t('admin.verification.enterRejectReason', 'Please enter a rejection reason.')}
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setRejectModalOpen(false)}>
              {t('common.cancel', 'Cancel')}
            </Button>
            <Button
              onClick={handleReject}
              disabled={actionLoading}
              className="bg-rose-600 hover:bg-rose-700 text-white"
            >
              {actionLoading ? t('admin.verification.rejecting', 'Rejecting...') : t('admin.verification.confirmReject', 'Confirm Rejection')}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Suspend User Modal */}
      <Modal
        isOpen={suspendModalOpen}
        onClose={() => setSuspendModalOpen(false)}
        title={t('admin.verification.suspendModalTitle', 'Suspend Account: {name}', { name: selectedUser?.full_name || '' })}
      >
        <div className="space-y-4 pt-2">
          <p className="text-xs text-slate-500">
            {t('admin.verification.enterSuspendReason', 'Please enter a reason for suspension.')}
          </p>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {t('admin.verification.durationDays', 'Suspension Duration (Days)')}
            </label>
            <input
              type="number"
              min={1}
              max={365}
              value={suspendDays}
              onChange={(e) => setSuspendDays(Number(e.target.value))}
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {t('admin.verification.suspendReasonLabel', 'Reason for Suspension *')}
            </label>
            <textarea
              rows={3}
              value={suspendReason}
              onChange={(e) => setSuspendReason(e.target.value)}
              placeholder={t('admin.verification.enterSuspendReason', 'Please enter a reason for suspension.')}
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setSuspendModalOpen(false)}>
              {t('common.cancel', 'Cancel')}
            </Button>
            <Button
              onClick={handleSuspend}
              disabled={actionLoading}
              className="bg-amber-600 hover:bg-amber-700 text-white"
            >
              {actionLoading ? t('admin.verification.suspending', 'Suspending...') : t('admin.verification.suspendAccountBtn', 'Suspend Account')}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Permanent Delete User Modal */}
      <Modal
        isOpen={deleteModalOpen}
        onClose={closeDeleteModal}
        title={t('admin.verification.deleteModalTitle', 'Delete Account Permanently: {name}', { name: selectedUser?.full_name || '' })}
      >
        <div className="space-y-4 pt-2">
          <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-xs flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="font-extrabold">{t('admin.verification.deleteWarning', 'This action is permanent and cannot be undone.')}</div>
            </div>
          </div>

          {selectedUser && (
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5 text-xs space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-slate-500 font-semibold">{t('admin.verification.accountId', 'Account ID')}</span>
                <span className="font-mono font-bold text-slate-900">#{selectedUser.id}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 font-semibold">{t('auth.fullName', 'Full Name')}</span>
                <span className="font-bold text-slate-900">{selectedUser.full_name}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 font-semibold">{t('common.role', 'Role')}</span>
                <span>{getRoleBadge(selectedUser.role)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 font-semibold">{t('auth.email', 'Email')}</span>
                <span className="font-mono text-slate-800">{selectedUser.email}</span>
              </div>
              {selectedUser.phone_number && (
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 font-semibold">{t('admin.verification.mobileLabel', 'Mobile')}</span>
                  <span className="font-mono text-slate-800">{selectedUser.phone_number}</span>
                </div>
              )}
            </div>
          )}

          {deleteError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
              {deleteError}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={closeDeleteModal} disabled={actionLoading}>
              {t('common.cancel', 'Cancel')}
            </Button>
            <Button
              onClick={handleDeleteAccount}
              disabled={actionLoading}
              className="bg-rose-600 hover:bg-rose-700 text-white gap-1.5 disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{actionLoading ? t('admin.verification.deleting', 'Deleting...') : t('admin.verification.deletePermanentBtn', 'Delete Permanently')}</span>
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
