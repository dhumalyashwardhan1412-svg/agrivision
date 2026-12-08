import React from 'react';
import {
  ShoppingBag,
  Package,
  Sprout,
  PlusCircle,
  ClipboardList,
  Handshake,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { DashboardLayoutShell, DashboardNavItem } from './DashboardLayoutShell';

export const CustomerLayout: React.FC = () => {
  const { user } = useAuth();
  const { t } = useLanguage();

  const navItems: DashboardNavItem[] = [
    { name: t('nav.marketplace', 'Buyer Dashboard'), path: '/customer', icon: ShoppingBag },
    { name: t('common.customerPortal', 'Fresh Produce Catalog'), path: '/marketplace', icon: Sprout },
    { name: 'Post Requirement', path: '/customer/post-requirement', icon: PlusCircle },
    { name: 'My Requirements', path: '/customer/requirements', icon: ClipboardList },
    { name: 'Negotiations & Offers', path: '/customer/offers', icon: Handshake },
    { name: t('nav.customerOrders', 'My Orders & Deliveries'), path: '/customer/orders', icon: Package },
  ];

  const locationDetail =
    [user?.city || user?.district, user?.state].filter(Boolean).join(', ') || user?.email || undefined;

  return (
    <DashboardLayoutShell
      portalVariant="buyer"
      homePath="/customer"
      brandTitle={t('common.appName', 'AgriVision')}
      portalSubtitle={t('common.customerPortal', 'Direct Farm Buyer')}
      brandIcon={ShoppingBag}
      headerTitle={t('common.customerPortal', 'Customer Produce Marketplace')}
      headerSubtitle="Direct Farm Sourcing & Transparent Price Discovery"
      profile={{
        name: user?.full_name || 'Customer',
        roleBadge: t('common.verified', 'Direct Farm Consumer'),
        detail: locationDetail,
        fallbackInitial: user?.full_name?.charAt(0)?.toUpperCase() || 'C',
        avatarUrl: user?.avatar_url,
        linkTo: '/customer/profile',
      }}
      navItems={navItems}
      showAiGuide
    />
  );
};
