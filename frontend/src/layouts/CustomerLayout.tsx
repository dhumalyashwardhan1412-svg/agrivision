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
    { name: t('roles.buyerDashboard', 'Buyer Dashboard'), path: '/customer', icon: ShoppingBag },
    { name: t('nav.marketplace', 'Marketplace'), path: '/marketplace', icon: Sprout },
    { name: t('nav.postRequirement', 'Post Requirement'), path: '/customer/post-requirement', icon: PlusCircle },
    { name: t('nav.myRequirements', 'My Requirements'), path: '/customer/requirements', icon: ClipboardList },
    { name: t('nav.buyerOffers', 'Offers & Negotiations'), path: '/customer/offers', icon: Handshake },
    { name: t('nav.customerOrders', 'My Produce Orders'), path: '/customer/orders', icon: Package },
  ];

  const locationDetail =
    [user?.city || user?.district, user?.state].filter(Boolean).join(', ') || user?.email || undefined;

  return (
    <DashboardLayoutShell
      portalVariant="buyer"
      homePath="/customer"
      brandTitle={t('common.appName', 'AgriVision')}
      portalSubtitle={t('common.customerPortal', 'Buyer Marketplace')}
      brandIcon={ShoppingBag}
      headerTitle={t('layouts.buyerPortalTitle', 'Buyer Workspace')}
      headerSubtitle={t('layouts.buyerSubtitle', 'Direct Farm Sourcing & Transparent Price Discovery')}
      profile={{
        name: user?.full_name || t('roles.buyerAccount', 'Customer Account'),
        roleBadge: t('roles.buyer', 'Buyer'),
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
