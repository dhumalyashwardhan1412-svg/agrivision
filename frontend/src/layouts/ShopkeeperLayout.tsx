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
    { name: t('roles.dealerDashboard', 'Dealer Dashboard'), path: '/shopkeeper', icon: Store },
    { name: t('nav.shopInventory', 'Shop Inventory & Machinery'), path: '/shopkeeper/products', icon: PackageCheck },
    { name: t('nav.promotionalDiscounts', 'Promotional Discounts'), path: '/shopkeeper/discounts', icon: Tag },
    { name: t('nav.demandForecast', 'Sowing & Demand Forecast'), path: '/shopkeeper/demand', icon: TrendingUp },
    { name: t('nav.lowStockAlerts', 'Low Stock Alerts'), path: '/shopkeeper/low-stock', icon: AlertTriangle },
    { name: t('nav.customerReviews', 'Customer Reviews'), path: '/shopkeeper/reviews', icon: Star },
    { name: t('nav.equipmentManager', 'Rental Equipment'), path: '/shopkeeper/equipment', icon: Wrench },
    { name: t('nav.storeOrders', 'Store Orders'), path: '/shopkeeper/orders', icon: ShoppingBag },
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
      portalSubtitle={t('common.dealerPortal', 'Agri-Input & Equipment Hub')}
      brandIcon={Store}
      headerTitle={t('layouts.dealerPortalTitle', 'Dealer Workspace')}
      headerSubtitle={t('layouts.dealerSubtitle', 'Predictive Inventory, Discounts & Verified Farmer Relations')}
      profile={{
        name: user?.full_name || t('roles.dealerAccount', 'Agri Store Manager'),
        roleBadge: t('roles.dealer', 'Dealer'),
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
