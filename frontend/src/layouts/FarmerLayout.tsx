import React from 'react';
import { Link } from 'react-router-dom';
import {
  LayoutDashboard,
  Sprout,
  Sparkles,
  BookOpen,
  Calculator,
  TrendingUp,
  MapPin,
  Stethoscope,
  ShoppingBag,
  FileText,
  User,
  Landmark,
  Handshake,
  WifiOff,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { DashboardLayoutShell, DashboardNavSection } from './DashboardLayoutShell';

export const FarmerLayout: React.FC = () => {
  const { user } = useAuth();
  const { t } = useLanguage();

  const navSections: DashboardNavSection[] = [
    {
      id: 'core',
      title: 'Core Workspace',
      defaultOpen: true,
      items: [
        { name: t('nav.dashboard', 'Dashboard Overview'), path: '/farmer', icon: LayoutDashboard },
        { name: t('nav.myFarms', 'My Farms & Land'), path: '/farmer/farms', icon: Sprout },
        { name: t('nav.myProfileSettings', 'My Profile & Settings'), path: '/farmer/profile', icon: User },
        { name: t('nav.smartReport', 'Smart Farm PDF Report'), path: '/farmer/report', icon: FileText },
      ],
    },
    {
      id: 'agronomy',
      title: 'Agronomy & AI',
      defaultOpen: true,
      items: [
        { name: t('nav.cropRecs', 'Crop Recommendations'), path: '/farmer/recommendations', icon: Sparkles },
        { name: t('nav.farmingPlans', 'Farming Plans (Organic/Modern)'), path: '/farmer/plans', icon: BookOpen },
        { name: t('nav.profitCalc', 'Profit & ROI Calculator'), path: '/farmer/profit', icon: Calculator },
        { name: t('nav.cropDoctor', 'Crop Doctor (Disease Scan)'), path: '/farmer/doctor', icon: Stethoscope },
      ],
    },
    {
      id: 'commerce',
      title: 'Market & Schemes',
      defaultOpen: true,
      items: [
        { name: t('nav.govSchemes', 'Government Scheme Finder'), path: '/farmer/schemes', icon: Landmark },
        { name: t('nav.buyerOffers', 'Buyer Offers & Negotiations'), path: '/farmer/offers', icon: Handshake },
        { name: t('nav.mandiPrices', 'APMC Mandi Prices'), path: '/farmer/market', icon: TrendingUp },
        { name: t('nav.machineryHub', 'Machinery Hub & Shops Map'), path: '/farmer/equipment', icon: MapPin },
        { name: t('nav.produceSales', 'My Produce Sales & Orders'), path: '/farmer/sales', icon: ShoppingBag },
        { name: t('nav.offlineMode', 'Offline Data & Sync'), path: '/farmer/offline', icon: WifiOff },
      ],
    },
  ];

  const locationDetail =
    [user?.district, user?.state].filter(Boolean).join(', ') || user?.email || undefined;

  return (
    <DashboardLayoutShell
      portalVariant="farmer"
      homePath="/farmer"
      brandTitle={t('common.appName', 'AgriVision')}
      portalSubtitle={t('common.farmerPortal', 'Farmer Portal')}
      brandIcon={Sprout}
      headerTitle={`${t('common.appName', 'AgriVision')} ${t('common.farmerPortal', 'Farmer Workspace')}`}
      headerSubtitle="Smart Farming. Connected Markets. Better Decisions."
      profile={{
        name: user?.full_name || 'Farmer Account',
        roleBadge: t('common.verified', 'Verified Farmer'),
        detail: locationDetail,
        fallbackInitial: user?.full_name?.charAt(0)?.toUpperCase() || 'F',
        avatarUrl: user?.avatar_url,
        linkTo: '/farmer/profile',
      }}
      navSections={navSections}
      headerExtraActions={
        <Link
          to="/marketplace"
          className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200/80 hover:bg-emerald-100 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-agri-500"
        >
          <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t('nav.marketplace', 'Buyer Marketplace')}</span>
        </Link>
      }
      showAiGuide
    />
  );
};
