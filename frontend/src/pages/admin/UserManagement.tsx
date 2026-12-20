import React, { useEffect, useMemo, useState } from 'react';
import { Users, CheckCircle, Search, RefreshCw } from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { PageHeader } from '../../components/ui/PageHeader';
import { Input } from '../../components/ui/Input';
import { TableSkeleton } from '../../components/ui/Skeleton';
import { ErrorAlert } from '../../components/ui/ErrorAlert';
import { EmptyState } from '../../components/ui/EmptyState';
import { DataTable } from '../../components/ui/DataTable';
import { adminV3Api } from '../../services/adminV3Api';
import { AdminUserItem, UserRole } from '../../types';
import { useLanguage } from '../../context/LanguageContext';
import { translateDomainValue } from '../../utils/i18nDomain';

export const UserManagement: React.FC = () => {
  const { t } = useLanguage();
  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [roleFilter, setRoleFilter] = useState<UserRole | 'ALL'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchUsers = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await adminV3Api.getUsers();
      setUsers(data);
    } catch (err: any) {
      console.error('Failed to fetch platform users:', err);
      setError(err?.response?.data?.detail || t('admin.users.loadError', 'Unable to load platform user directory.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.filter((u) => {
      const matchesRole = roleFilter === 'ALL' || u.role === roleFilter;
      const matchesQuery =
        !q ||
        u.full_name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.state || '').toLowerCase().includes(q) ||
        (u.district || '').toLowerCase().includes(q);
      return matchesRole && matchesQuery;
    });
  }, [users, roleFilter, searchQuery]);

  return (
    <div className="space-y-6">
      <PageHeader
        variant="admin"
        badge={t('admin.users.badge', 'ADMIN DIRECTORY')}
        badgeIcon={Users}
        title={t('admin.users.title', 'User Directory & Access Control')}
        subtitle={t('admin.users.subtitle', 'Inspect registered accounts, roles, locations, and account verification states across AgriVision.')}
        actions={
          <Button
            onClick={fetchUsers}
            isLoading={loading}
            variant="secondary"
            size="sm"
            icon={RefreshCw}
            className="bg-white/10 text-white border-white/20 hover:bg-white/20"
          >
            {t('admin.users.refreshDirectory', 'Refresh Directory')}
          </Button>
        }
      />

      {error && (
        <ErrorAlert
          variant="card"
          title={t('admin.users.loadErrorTitle', 'Could Not Load User Directory')}
          message={error}
          onRetry={fetchUsers}
        />
      )}

      <Card className="p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="w-full sm:w-72">
            <Input
              icon={Search}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('admin.users.searchPlaceholder', 'Search name, email, or state...')}
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={t('admin.users.colRole', 'Role')}>
            {(['ALL', 'FARMER', 'CUSTOMER', 'SHOPKEEPER', 'ADMIN'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRoleFilter(r)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                  roleFilter === r
                    ? 'bg-purple-700 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {r === 'ALL' ? t('admin.users.allWithCount', 'All ({count})', { count: users.length }) : translateDomainValue('role', r, t)}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <TableSkeleton rows={5} cols={6} />
        ) : filteredUsers.length === 0 ? (
          <EmptyState
            icon={Users}
            title={t('admin.users.emptyTitle', 'No Matching Users')}
            description={t('admin.users.subtitle', 'Adjust your search query or role filter to view platform accounts.')}
            actionLabel={t('admin.users.resetFilters', 'Reset Filters')}
            onAction={() => {
              setRoleFilter('ALL');
              setSearchQuery('');
            }}
            className="border-0 shadow-none p-6"
          />
        ) : (
          <DataTable
            data={filteredUsers}
            keyExtractor={(u) => u.id}
            columns={[
              {
                key: 'id',
                header: t('admin.users.colUserId', 'User ID'),
                render: (u) => <span className="font-mono font-bold text-slate-400">#{u.id}</span>,
              },
              {
                key: 'name',
                header: t('admin.users.colFullName', 'Full Name'),
                render: (u) => <span className="font-bold text-slate-900">{u.full_name}</span>,
              },
              {
                key: 'email',
                header: t('admin.users.colEmail', 'Email'),
                render: (u) => <span className="font-mono text-slate-600">{u.email}</span>,
              },
              {
                key: 'role',
                header: t('admin.users.colRole', 'Role'),
                render: (u) => (
                  <Badge
                    variant={u.role === 'FARMER' ? 'green' : u.role === 'ADMIN' ? 'purple' : 'blue'}
                    size="sm"
                  >
                    {translateDomainValue('role', u.role, t)}
                  </Badge>
                ),
              },
              {
                key: 'location',
                header: t('admin.users.colLocation', 'Location'),
                render: (u) => [u.district, translateDomainValue('states', u.state, t)].filter(Boolean).join(', ') || '—',
              },
              {
                key: 'status',
                header: t('admin.users.colVerificationStatus', 'Verification & Status'),
                render: (u) => (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`font-bold flex items-center gap-1 ${
                        u.status === 'ACTIVE' ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      <CheckCircle className="w-3.5 h-3.5" /> {translateDomainValue('status', u.status, t)}
                    </span>
                    <Badge
                      variant={
                        u.verification_status === 'VERIFIED'
                          ? 'green'
                          : u.verification_status === 'REJECTED'
                          ? 'red'
                          : 'amber'
                      }
                      size="sm"
                    >
                      {translateDomainValue('status', u.verification_status, t)}
                    </Badge>
                  </div>
                ),
              },
            ]}
            renderMobileCard={(u) => (
              <div className="space-y-2 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 text-sm truncate">#{u.id} · {u.full_name}</div>
                    <div className="font-mono text-[11px] text-slate-500 break-all">{u.email}</div>
                    <div className="text-slate-500 mt-0.5">{[u.district, translateDomainValue('states', u.state, t)].filter(Boolean).join(', ') || '—'}</div>
                  </div>
                  <Badge
                    variant={u.role === 'FARMER' ? 'green' : u.role === 'ADMIN' ? 'purple' : 'blue'}
                    size="sm"
                  >
                    {translateDomainValue('role', u.role, t)}
                  </Badge>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                  <span
                    className={`font-bold flex items-center gap-1 ${
                      u.status === 'ACTIVE' ? 'text-emerald-700' : 'text-amber-700'
                    }`}
                  >
                    <CheckCircle className="w-3.5 h-3.5" /> {translateDomainValue('status', u.status, t)}
                  </span>
                  <Badge
                    variant={
                      u.verification_status === 'VERIFIED'
                        ? 'green'
                        : u.verification_status === 'REJECTED'
                        ? 'red'
                        : 'amber'
                    }
                    size="sm"
                  >
                    {translateDomainValue('status', u.verification_status, t)}
                  </Badge>
                </div>
              </div>
            )}
          />
        )}
      </Card>
    </div>
  );
};
