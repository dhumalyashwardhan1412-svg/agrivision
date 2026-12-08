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

export const UserManagement: React.FC = () => {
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
      setError(err?.response?.data?.detail || 'Unable to load platform user directory.');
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
        badge="ADMIN DIRECTORY"
        badgeIcon={Users}
        title="User Directory & Access Control"
        subtitle="Inspect registered accounts, roles, locations, and account verification states across AgriVision."
        actions={
          <Button
            onClick={fetchUsers}
            isLoading={loading}
            variant="secondary"
            size="sm"
            icon={RefreshCw}
            className="bg-white/10 text-white border-white/20 hover:bg-white/20"
          >
            Refresh Directory
          </Button>
        }
      />

      {error && (
        <ErrorAlert
          variant="card"
          title="Could Not Load User Directory"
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
              placeholder="Search name, email, or state..."
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter users by role">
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
                {r === 'ALL' ? `All (${users.length})` : r}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <TableSkeleton rows={5} cols={6} />
        ) : filteredUsers.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No Matching Users"
            description="Adjust your search query or role filter to view platform accounts."
            actionLabel="Reset Filters"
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
                header: 'User ID',
                render: (u) => <span className="font-mono font-bold text-slate-400">#{u.id}</span>,
              },
              {
                key: 'name',
                header: 'Full Name',
                render: (u) => <span className="font-bold text-slate-900">{u.full_name}</span>,
              },
              {
                key: 'email',
                header: 'Email',
                render: (u) => <span className="font-mono text-slate-600">{u.email}</span>,
              },
              {
                key: 'role',
                header: 'Role',
                render: (u) => (
                  <Badge
                    variant={u.role === 'FARMER' ? 'green' : u.role === 'ADMIN' ? 'purple' : 'blue'}
                    size="sm"
                  >
                    {u.role}
                  </Badge>
                ),
              },
              {
                key: 'location',
                header: 'Location',
                render: (u) => [u.district, u.state].filter(Boolean).join(', ') || 'Not specified',
              },
              {
                key: 'status',
                header: 'Verification & Status',
                render: (u) => (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`font-bold flex items-center gap-1 ${
                        u.status === 'ACTIVE' ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      <CheckCircle className="w-3.5 h-3.5" /> {u.status}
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
                      {u.verification_status}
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
                    <div className="text-slate-500 mt-0.5">{[u.district, u.state].filter(Boolean).join(', ') || 'Not specified'}</div>
                  </div>
                  <Badge
                    variant={u.role === 'FARMER' ? 'green' : u.role === 'ADMIN' ? 'purple' : 'blue'}
                    size="sm"
                  >
                    {u.role}
                  </Badge>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                  <span
                    className={`font-bold flex items-center gap-1 ${
                      u.status === 'ACTIVE' ? 'text-emerald-700' : 'text-amber-700'
                    }`}
                  >
                    <CheckCircle className="w-3.5 h-3.5" /> {u.status}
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
                    {u.verification_status}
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
