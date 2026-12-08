import React from 'react';
import {
  ShieldAlert,
  Users,
  TrendingUp,
  Activity,
  ShieldCheck,
  Landmark,
  FileText,
  Database,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { DashboardLayoutShell, DashboardNavItem } from './DashboardLayoutShell';

export const AdminLayout: React.FC = () => {
  const { user } = useAuth();
  const { t } = useLanguage();

  const navItems: DashboardNavItem[] = [
    { name: t('nav.adminDashboard', 'Admin Dashboard'), path: '/admin', icon: Activity },
    { name: 'User Verifications', path: '/admin/verifications', icon: ShieldCheck },
    { name: 'Scheme Registry', path: '/admin/schemes', icon: Landmark },
    { name: 'System Audit Logs', path: '/admin/audit-logs', icon: FileText },
    { name: 'Offline Sync Monitor', path: '/admin/offline-sync', icon: Database },
    { name: t('nav.userManagement', 'User Directory'), path: '/admin/users', icon: Users },
    { name: t('nav.marketModeration', 'Mandi Price Moderation'), path: '/admin/markets', icon: TrendingUp },
  ];

  const adminDetail =
    user?.email || [user?.district, user?.state].filter(Boolean).join(', ') || 'National Oversight';

  return (
    <DashboardLayoutShell
      portalVariant="admin"
      homePath="/admin"
      brandTitle={t('common.appName', 'AgriVision')}
      portalSubtitle={t('common.adminPortal', 'Admin Central')}
      brandIcon={ShieldAlert}
      headerTitle={`${t('common.appName', 'AgriVision')} ${t('common.adminPortal', 'Platform Administration')}`}
      headerSubtitle="National Agricultural Oversight, Verification & Audit Trails"
      profile={{
        name: user?.full_name || 'Platform Admin',
        roleBadge: t('common.verified', 'System Administrator'),
        detail: adminDetail,
        fallbackInitial: user?.full_name?.charAt(0)?.toUpperCase() || 'A',
        avatarUrl: user?.avatar_url,
        linkTo: '/admin/profile',
      }}
      navItems={navItems}
      showAiGuide={false}
    />
  );
};
