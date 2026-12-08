import React from 'react';
import {
  Store,
  PackageCheck,
  Wrench,
  ShoppingBag,
  Tag,
  TrendingUp,
  AlertTriangle,
  Star,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { DashboardLayoutShell, DashboardNavItem } from './DashboardLayoutShell';

export const ShopkeeperLayout: React.FC = () => {
  const { user } = useAuth();
  const { t } = useLanguage();

  const navItems: DashboardNavItem[] = [
    { name: t('common.dealerPortal', 'Dealer Dashboard'), path: '/shopkeeper', icon: Store },
    { name: t('nav.shopInventory', 'Products & Inventory'), path: '/shopkeeper/products', icon: PackageCheck },
    { name: 'Promotional Discounts', path: '/shopkeeper/discounts', icon: Tag },
    { name: 'Sowing & Demand Forecast', path: '/shopkeeper/demand', icon: TrendingUp },
    { name: 'Low Stock Alerts', path: '/shopkeeper/low-stock', icon: AlertTriangle },
    { name: 'Customer Reviews', path: '/shopkeeper/reviews', icon: Star },
    { name: t('nav.machineryHub', 'Equipment & Machinery'), path: '/shopkeeper/equipment', icon: Wrench },
    { name: t('nav.customerOrders', 'Customer Orders'), path: '/shopkeeper/orders', icon: ShoppingBag },
  ];

  const dealerDetail =
    user?.shopkeeper_profile?.gstin
      ? `GSTIN: ${user.shopkeeper_profile.gstin}`
      : [user?.district, user?.state].filter(Boolean).join(', ') || user?.email || undefined;

  return (
    <DashboardLayoutShell
      portalVariant="dealer"
      homePath="/shopkeeper"
      brandTitle={t('common.appName', 'AgriVision')}
      portalSubtitle={t('common.dealerPortal', 'Dealer & Rental Hub')}
      brandIcon={Store}
      headerTitle={t('common.dealerPortal', 'Agri Inputs & Machinery Management')}
      headerSubtitle="Predictive Inventory, Discounts & Verified Farmer Relations"
      profile={{
        name: user?.full_name || 'Agri Store Manager',
        roleBadge: t('common.verified', 'Certified Input Dealer'),
        detail: dealerDetail,
        fallbackInitial: user?.full_name?.charAt(0)?.toUpperCase() || 'S',
        avatarUrl: user?.avatar_url,
        linkTo: '/shopkeeper/profile',
      }}
      navItems={navItems}
      showAiGuide
    />
  );
};
