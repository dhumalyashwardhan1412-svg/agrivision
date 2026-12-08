import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { MainLayout } from '../layouts/MainLayout';
import { FarmerLayout } from '../layouts/FarmerLayout';
import { CustomerLayout } from '../layouts/CustomerLayout';
import { ShopkeeperLayout } from '../layouts/ShopkeeperLayout';
import { AdminLayout } from '../layouts/AdminLayout';

import { ProtectedRoute } from './ProtectedRoute';
import { RoleRoute } from './RoleRoute';
import { useAuth } from '../context/AuthContext';
import { SkeletonText } from '../components/ui/Skeleton';

// Lazy-loaded Public & Auth Pages
const AgriVisionIntro = lazy(() =>
  import('../pages/intro/AgriVisionIntro').then((m) => ({ default: m.AgriVisionIntro }))
);
const LandingPage = lazy(() =>
  import('../pages/landing/LandingPage').then((m) => ({ default: m.LandingPage }))
);
const Login = lazy(() =>
  import('../pages/auth/Login').then((m) => ({ default: m.Login }))
);
const Register = lazy(() =>
  import('../pages/auth/Register').then((m) => ({ default: m.Register }))
);
const VerifyOTP = lazy(() =>
  import('../pages/auth/VerifyOTP').then((m) => ({ default: m.VerifyOTP }))
);
const ForgotPassword = lazy(() =>
  import('../pages/auth/ForgotPassword').then((m) => ({ default: m.ForgotPassword }))
);
const MarketplaceBrowse = lazy(() =>
  import('../pages/customer/MarketplaceBrowse').then((m) => ({ default: m.MarketplaceBrowse }))
);
const MarketIntelligence = lazy(() =>
  import('../pages/farmer/MarketIntelligence').then((m) => ({ default: m.MarketIntelligence }))
);
const CropDoctor = lazy(() =>
  import('../pages/farmer/CropDoctor').then((m) => ({ default: m.CropDoctor }))
);

// Lazy-loaded Farmer Pages
const FarmerDashboard = lazy(() =>
  import('../pages/farmer/FarmerDashboard').then((m) => ({ default: m.FarmerDashboard }))
);
const FarmerProfileSettingsPage = lazy(() =>
  import('../pages/farmer/FarmerProfileSettings').then((m) => ({ default: m.FarmerProfileSettingsPage }))
);
const FarmManagement = lazy(() =>
  import('../pages/farmer/FarmManagement').then((m) => ({ default: m.FarmManagement }))
);
const CropRecommendations = lazy(() =>
  import('../pages/farmer/CropRecommendations').then((m) => ({ default: m.CropRecommendations }))
);
const FarmingPlanDetail = lazy(() =>
  import('../pages/farmer/FarmingPlanDetail').then((m) => ({ default: m.FarmingPlanDetail }))
);
const ProfitCalculator = lazy(() =>
  import('../pages/farmer/ProfitCalculator').then((m) => ({ default: m.ProfitCalculator }))
);
const EquipmentAndShops = lazy(() =>
  import('../pages/farmer/EquipmentAndShops').then((m) => ({ default: m.EquipmentAndShops }))
);
const FarmerSales = lazy(() =>
  import('../pages/farmer/FarmerSales').then((m) => ({ default: m.FarmerSales }))
);
const FarmReportDownload = lazy(() =>
  import('../pages/farmer/FarmReportDownload').then((m) => ({ default: m.FarmReportDownload }))
);
const GovernmentSchemes = lazy(() =>
  import('../pages/farmer/GovernmentSchemes').then((m) => ({ default: m.GovernmentSchemes }))
);
const FarmerBuyerOffers = lazy(() =>
  import('../pages/farmer/BuyerOffers').then((m) => ({ default: m.FarmerBuyerOffers }))
);
const OfflineData = lazy(() =>
  import('../pages/farmer/OfflineData').then((m) => ({ default: m.OfflineData }))
);

// Lazy-loaded Customer Pages
const CustomerDashboard = lazy(() =>
  import('../pages/customer/CustomerDashboard').then((m) => ({ default: m.CustomerDashboard }))
);
const CustomerOrders = lazy(() =>
  import('../pages/customer/CustomerOrders').then((m) => ({ default: m.CustomerOrders }))
);
const PostRequirement = lazy(() =>
  import('../pages/customer/PostRequirement').then((m) => ({ default: m.PostRequirement }))
);
const MyRequirements = lazy(() =>
  import('../pages/customer/MyRequirements').then((m) => ({ default: m.MyRequirements }))
);
const CustomerBuyerOffers = lazy(() =>
  import('../pages/customer/BuyerOffers').then((m) => ({ default: m.CustomerBuyerOffers }))
);

// Lazy-loaded Shopkeeper Pages
const ShopkeeperDashboard = lazy(() =>
  import('../pages/shopkeeper/ShopkeeperDashboard').then((m) => ({ default: m.ShopkeeperDashboard }))
);
const ProductInventory = lazy(() =>
  import('../pages/shopkeeper/ProductInventory').then((m) => ({ default: m.ProductInventory }))
);
const EquipmentManager = lazy(() =>
  import('../pages/shopkeeper/EquipmentManager').then((m) => ({ default: m.EquipmentManager }))
);
const ShopOrders = lazy(() =>
  import('../pages/shopkeeper/ShopOrders').then((m) => ({ default: m.ShopOrders }))
);
const OffersDiscounts = lazy(() =>
  import('../pages/shopkeeper/OffersDiscounts').then((m) => ({ default: m.OffersDiscounts }))
);
const DemandInsights = lazy(() =>
  import('../pages/shopkeeper/DemandInsights').then((m) => ({ default: m.DemandInsights }))
);
const LowStockAlerts = lazy(() =>
  import('../pages/shopkeeper/LowStockAlerts').then((m) => ({ default: m.LowStockAlerts }))
);
const CustomerReviews = lazy(() =>
  import('../pages/shopkeeper/CustomerReviews').then((m) => ({ default: m.CustomerReviews }))
);

// Lazy-loaded Admin Pages
const AdminDashboard = lazy(() =>
  import('../pages/admin/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);
const UserManagement = lazy(() =>
  import('../pages/admin/UserManagement').then((m) => ({ default: m.UserManagement }))
);
const MarketPriceModeration = lazy(() =>
  import('../pages/admin/MarketPriceModeration').then((m) => ({ default: m.MarketPriceModeration }))
);
const VerificationManager = lazy(() =>
  import('../pages/admin/VerificationManager').then((m) => ({ default: m.VerificationManager }))
);
const SchemeManager = lazy(() =>
  import('../pages/admin/SchemeManager').then((m) => ({ default: m.SchemeManager }))
);
const AuditLogs = lazy(() =>
  import('../pages/admin/AuditLogs').then((m) => ({ default: m.AuditLogs }))
);
const OfflineSyncMonitor = lazy(() =>
  import('../pages/admin/OfflineSyncMonitor').then((m) => ({ default: m.OfflineSyncMonitor }))
);
const AccountProfileSettings = lazy(() =>
  import('../pages/common/AccountProfileSettings').then((m) => ({
    default: m.AccountProfileSettings,
  }))
);

// Shared Common Pages
const NotificationsPage = lazy(() =>
  import('../pages/common/NotificationsPage').then((m) => ({ default: m.NotificationsPage }))
);

const RouteFallback: React.FC = () => (
  <div
    role="status"
    aria-label="Loading view"
    className="min-h-[320px] flex items-center justify-center p-6 sm:p-10"
  >
    <div className="w-full max-w-2xl bg-white/95 rounded-3xl border border-slate-200/80 shadow-sm p-6 sm:p-8 space-y-4">
      <div className="flex items-center gap-3">
        <div className="w-3 h-3 rounded-full bg-emerald-600 animate-pulse motion-reduce:animate-none" />
        <span className="text-xs font-bold uppercase tracking-wider text-emerald-800">
          Loading AgriVision Workspace...
        </span>
      </div>
      <SkeletonText lines={4} />
    </div>
  </div>
);

const RoleNotificationsRedirect: React.FC = () => {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  const role = user.role?.toLowerCase();
  if (role === 'farmer') return <Navigate to="/farmer/notifications" replace />;
  if (role === 'customer') return <Navigate to="/customer/notifications" replace />;
  if (role === 'shopkeeper') return <Navigate to="/shopkeeper/notifications" replace />;
  if (role === 'admin') return <Navigate to="/admin/notifications" replace />;
  return <Navigate to="/" replace />;
};

export const AppRoutes: React.FC = () => {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        {/* Glyph Portal Interactive Start/Intro Page */}
        <Route path="/" element={<AgriVisionIntro />} />

        {/* Standalone Full-Screen Premium Authentication Page */}
        <Route path="/login" element={<Login />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />

        {/* Public Pages wrapped in MainLayout */}
        <Route element={<MainLayout />}>
          <Route path="/home" element={<LandingPage />} />
          <Route path="/landing" element={<LandingPage />} />
          <Route path="/register" element={<Register />} />
          <Route path="/verify-otp" element={<VerifyOTP />} />
          <Route path="/marketplace" element={<MarketplaceBrowse />} />
          <Route path="/markets" element={<MarketIntelligence />} />
          <Route path="/crop-doctor" element={<CropDoctor />} />
        </Route>

        {/* Farmer Protected Routes */}
        <Route
          path="/farmer"
          element={
            <ProtectedRoute>
              <RoleRoute allowedRoles={['FARMER', 'ADMIN']}>
                <FarmerLayout />
              </RoleRoute>
            </ProtectedRoute>
          }
        >
          <Route index element={<FarmerDashboard />} />
          <Route path="farms" element={<FarmManagement />} />
          <Route path="schemes" element={<GovernmentSchemes />} />
          <Route path="offers" element={<FarmerBuyerOffers />} />
          <Route path="offline" element={<OfflineData />} />
          <Route path="recommendations" element={<CropRecommendations />} />
          <Route path="plans" element={<FarmingPlanDetail />} />
          <Route path="profit" element={<ProfitCalculator />} />
          <Route path="market" element={<MarketIntelligence />} />
          <Route path="equipment" element={<EquipmentAndShops />} />
          <Route path="doctor" element={<CropDoctor />} />
          <Route path="sales" element={<FarmerSales />} />
          <Route path="profile" element={<FarmerProfileSettingsPage />} />
          <Route path="report" element={<FarmReportDownload />} />
          <Route path="notifications" element={<NotificationsPage />} />
        </Route>

        {/* Customer Protected Routes */}
        <Route
          path="/customer"
          element={
            <ProtectedRoute>
              <RoleRoute allowedRoles={['CUSTOMER', 'ADMIN']}>
                <CustomerLayout />
              </RoleRoute>
            </ProtectedRoute>
          }
        >
          <Route index element={<CustomerDashboard />} />
          <Route path="post-requirement" element={<PostRequirement />} />
          <Route path="requirements" element={<MyRequirements />} />
          <Route path="offers" element={<CustomerBuyerOffers />} />
          <Route path="orders" element={<CustomerOrders />} />
          <Route path="profile" element={<AccountProfileSettings />} />
          <Route path="notifications" element={<NotificationsPage />} />
        </Route>

        {/* Shopkeeper Protected Routes */}
        <Route
          path="/shopkeeper"
          element={
            <ProtectedRoute>
              <RoleRoute allowedRoles={['SHOPKEEPER', 'ADMIN']}>
                <ShopkeeperLayout />
              </RoleRoute>
            </ProtectedRoute>
          }
        >
          <Route index element={<ShopkeeperDashboard />} />
          <Route path="products" element={<ProductInventory />} />
          <Route path="discounts" element={<OffersDiscounts />} />
          <Route path="demand" element={<DemandInsights />} />
          <Route path="low-stock" element={<LowStockAlerts />} />
          <Route path="reviews" element={<CustomerReviews />} />
          <Route path="equipment" element={<EquipmentManager />} />
          <Route path="orders" element={<ShopOrders />} />
          <Route path="profile" element={<AccountProfileSettings />} />
          <Route path="notifications" element={<NotificationsPage />} />
        </Route>

        {/* Admin Protected Routes */}
        <Route
          path="/admin"
          element={
            <ProtectedRoute>
              <RoleRoute allowedRoles={['ADMIN']}>
                <AdminLayout />
              </RoleRoute>
            </ProtectedRoute>
          }
        >
          <Route index element={<AdminDashboard />} />
          <Route path="verifications" element={<VerificationManager />} />
          <Route path="schemes" element={<SchemeManager />} />
          <Route path="audit-logs" element={<AuditLogs />} />
          <Route path="offline-sync" element={<OfflineSyncMonitor />} />
          <Route path="users" element={<UserManagement />} />
          <Route path="markets" element={<MarketPriceModeration />} />
          <Route path="profile" element={<AccountProfileSettings />} />
          <Route path="notifications" element={<NotificationsPage />} />
        </Route>

        {/* Universal Notifications Redirect */}
        <Route
          path="/notifications"
          element={
            <ProtectedRoute>
              <RoleNotificationsRedirect />
            </ProtectedRoute>
          }
        />

        {/* Fallback to Home */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
};
