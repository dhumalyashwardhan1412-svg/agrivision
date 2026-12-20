import React, { useEffect, useRef, useState } from 'react';
import { Outlet, Link, useLocation } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { LogOut, Menu, X, ChevronRight, ChevronDown, ShieldCheck, LucideIcon } from 'lucide-react';
import clsx from 'clsx';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { LanguageSelector } from '../components/common/LanguageSelector';
import { AgriGuideDrawer } from '../components/ai/AgriGuideDrawer';
import { ConnectivityBadge } from '../components/common/ConnectivityBadge';
import { NotificationBell } from '../components/common/NotificationBell';
import { ErrorBoundary } from '../components/common/ErrorBoundary';
import { resolveMediaUrl } from '../utils/formatters';
import { shouldAnimate } from '../utils/animationConfig';

export type DashboardPortalVariant = 'farmer' | 'buyer' | 'dealer' | 'admin';

export interface DashboardNavItem {
  name: string;
  path: string;
  icon: LucideIcon;
}

export interface DashboardNavSection {
  id: string;
  title: string;
  defaultOpen?: boolean;
  items: DashboardNavItem[];
}

export interface DashboardProfileInfo {
  name: string;
  roleBadge: string;
  detail?: string;
  fallbackInitial: string;
  avatarUrl?: string | null;
  linkTo?: string;
}

interface DashboardLayoutShellProps {
  portalVariant: DashboardPortalVariant;
  homePath: string;
  brandTitle: string;
  portalSubtitle: string;
  brandIcon: LucideIcon;
  headerTitle: string;
  headerSubtitle: string;
  profile: DashboardProfileInfo;
  navItems?: DashboardNavItem[];
  navSections?: DashboardNavSection[];
  headerExtraActions?: React.ReactNode;
  showAiGuide?: boolean;
}

const PORTAL_THEMES: Record<
  DashboardPortalVariant,
  {
    isDarkSidebar: boolean;
    sidebar: string;
    sidebarBorder: string;
    logoBadge: string;
    logoSubtitle: string;
    closeBtn: string;
    activeNav: string;
    inactiveNav: string;
    inactiveIcon: string;
    sectionHeader: string;
    profileCard: string;
    profileBadge: string;
    versionBadge: string;
    signOutSidebar: string;
  }
> = {
  farmer: {
    isDarkSidebar: false,
    sidebar: 'bg-white border-r border-slate-200',
    sidebarBorder: 'border-slate-100',
    logoBadge: 'bg-agri-700 text-white',
    logoSubtitle: 'text-agri-700',
    closeBtn: 'text-slate-500 hover:text-slate-800 hover:bg-slate-100',
    activeNav: 'bg-agri-700 text-white shadow-sm shadow-agri-700/20 translate-x-0.5',
    inactiveNav: 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
    inactiveIcon: 'text-slate-400',
    sectionHeader: 'text-slate-400 hover:text-slate-700',
    profileCard: 'bg-gradient-to-br from-agri-900 via-emerald-950 to-slate-900 border-emerald-700/40 text-white',
    profileBadge: 'text-emerald-300',
    versionBadge: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    signOutSidebar: 'text-rose-600 hover:bg-rose-50',
  },
  buyer: {
    isDarkSidebar: false,
    sidebar: 'bg-white border-r border-slate-200',
    sidebarBorder: 'border-slate-100',
    logoBadge: 'bg-emerald-600 text-white',
    logoSubtitle: 'text-emerald-600',
    closeBtn: 'text-slate-500 hover:text-slate-800 hover:bg-slate-100',
    activeNav: 'bg-emerald-700 text-white shadow-sm shadow-emerald-700/20 translate-x-0.5',
    inactiveNav: 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
    inactiveIcon: 'text-slate-400',
    sectionHeader: 'text-slate-400 hover:text-slate-700',
    profileCard: 'bg-gradient-to-br from-emerald-950 via-agri-900 to-slate-900 border-emerald-700/40 text-white',
    profileBadge: 'text-emerald-300',
    versionBadge: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    signOutSidebar: 'text-rose-600 hover:bg-rose-50',
  },
  dealer: {
    isDarkSidebar: false,
    sidebar: 'bg-white border-r border-slate-200',
    sidebarBorder: 'border-slate-100',
    logoBadge: 'bg-sky-700 text-white',
    logoSubtitle: 'text-sky-700',
    closeBtn: 'text-slate-500 hover:text-slate-800 hover:bg-slate-100',
    activeNav: 'bg-sky-700 text-white shadow-sm shadow-sky-700/20 translate-x-0.5',
    inactiveNav: 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
    inactiveIcon: 'text-slate-400',
    sectionHeader: 'text-slate-400 hover:text-slate-700',
    profileCard: 'bg-gradient-to-br from-slate-900 via-sky-950 to-slate-950 border-sky-700/40 text-white',
    profileBadge: 'text-sky-300',
    versionBadge: 'bg-sky-100 text-sky-800 border-sky-200',
    signOutSidebar: 'text-rose-600 hover:bg-rose-50',
  },
  admin: {
    isDarkSidebar: true,
    sidebar: 'bg-slate-900 text-white border-r border-slate-800',
    sidebarBorder: 'border-slate-800',
    logoBadge: 'bg-purple-600 text-white',
    logoSubtitle: 'text-purple-400',
    closeBtn: 'text-slate-300 hover:text-white hover:bg-slate-800',
    activeNav: 'bg-purple-600 text-white shadow-sm shadow-purple-600/25 translate-x-0.5',
    inactiveNav: 'text-slate-300 hover:bg-slate-800 hover:text-white',
    inactiveIcon: 'text-slate-400',
    sectionHeader: 'text-slate-400 hover:text-slate-200',
    profileCard: 'bg-gradient-to-br from-purple-950 via-slate-800 to-slate-900 border-purple-500/30 text-white',
    profileBadge: 'text-purple-300',
    versionBadge: 'bg-purple-100 text-purple-800 border-purple-200',
    signOutSidebar: 'text-rose-400 hover:bg-rose-950/40',
  },
};

export const DashboardLayoutShell: React.FC<DashboardLayoutShellProps> = ({
  portalVariant,
  homePath,
  brandTitle,
  portalSubtitle,
  brandIcon: BrandIcon,
  headerTitle,
  headerSubtitle,
  profile,
  navItems,
  navSections,
  headerExtraActions,
  showAiGuide = true,
}) => {
  const { logout } = useAuth();
  const { t } = useLanguage();
  const location = useLocation();
  const mainRef = useRef<HTMLElement | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const prefersReduced = useReducedMotion();
  const animate = !prefersReduced && shouldAnimate();

  const [openSections, setOpenSections] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    navSections?.forEach((sec) => {
      initial[sec.id] = sec.defaultOpen ?? true;
    });
    return initial;
  });

  const toggleSection = (sectionId: string) => {
    setOpenSections((prev) => ({
      ...prev,
      [sectionId]: !(prev[sectionId] ?? true),
    }));
  };

  const theme = PORTAL_THEMES[portalVariant];
  const resolvedAvatar = resolveMediaUrl(profile.avatarUrl);

  const isPathActive = (itemPath: string) =>
    itemPath === homePath
      ? location.pathname === itemPath
      : location.pathname === itemPath || location.pathname.startsWith(`${itemPath}/`);

  // Automatically expand any section containing the current active route
  useEffect(() => {
    if (!navSections) return;
    navSections.forEach((sec) => {
      if (sec.items.some((i) => isPathActive(i.path))) {
        setOpenSections((prev) => (prev[sec.id] ? prev : { ...prev, [sec.id]: true }));
      }
    });
  }, [location.pathname]);

  // Close mobile drawer and reset main dashboard scroll position on route change
  useEffect(() => {
    setSidebarOpen(false);
    if (mainRef.current) {
      mainRef.current.scrollTop = 0;
    }
  }, [location.pathname]);

  // Close mobile drawer on Escape
  useEffect(() => {
    if (!sidebarOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSidebarOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [sidebarOpen]);

  const renderNavItem = (item: DashboardNavItem) => {
    const Icon = item.icon;
    const isActive = isPathActive(item.path);

    return (
      <Link
        key={item.path}
        to={item.path}
        onClick={() => setSidebarOpen(false)}
        aria-current={isActive ? 'page' : undefined}
        className={clsx(
          'dashboard-nav-item relative flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all duration-200 motion-reduce:transition-none motion-reduce:transform-none focus:outline-none focus-visible:ring-2 focus-visible:ring-agri-500 active:scale-[0.98] motion-reduce:active:scale-100',
          isActive ? theme.activeNav : theme.inactiveNav
        )}
      >
        <Icon
          className={clsx('w-4 h-4 shrink-0', isActive ? 'text-white' : theme.inactiveIcon)}
          aria-hidden="true"
        />
        <span className="truncate">{item.name}</span>
        {isActive && <ChevronRight className="w-4 h-4 ml-auto text-white/75 shrink-0" aria-hidden="true" />}
      </Link>
    );
  };

  const profileCardContent = (
    <div className="flex items-center gap-3">
      <div className="w-11 h-11 rounded-full bg-white/15 ring-2 ring-white/20 text-white flex items-center justify-center font-bold text-sm overflow-hidden shrink-0">
        {resolvedAvatar ? (
          <img src={resolvedAvatar} alt={profile.name} className="w-full h-full object-cover" />
        ) : (
          <span>{profile.fallbackInitial}</span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <h4 className="font-bold text-sm truncate text-white">{profile.name}</h4>
        <p className={clsx('text-[11px] font-medium truncate flex items-center gap-1 mt-0.5', theme.profileBadge)}>
          <ShieldCheck className="w-3 h-3 shrink-0" aria-hidden="true" />
          <span className="truncate">{profile.roleBadge}</span>
        </p>
        {profile.detail && (
          <p className="text-[11px] text-white/65 truncate mt-0.5">{profile.detail}</p>
        )}
      </div>
      {profile.linkTo && (
        <ChevronRight className="w-4 h-4 text-white/50 shrink-0" aria-hidden="true" />
      )}
    </div>
  );

  return (
    <div
      className="h-screen overflow-hidden bg-slate-50 flex"
      style={{ height: '100dvh' }}
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:px-4 focus:py-2 focus:rounded-xl focus:bg-emerald-700 focus:text-white focus:text-xs focus:font-bold focus:shadow-lg"
      >
        {t('layouts.skipToContent', 'Skip to main content')}
      </a>
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          role="presentation"
          aria-hidden="true"
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px] z-40 lg:hidden animate-in fade-in"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Left Sidebar / Mobile Navigation Drawer */}
      <aside
        id="dashboard-sidebar"
        aria-label={t('layouts.navigationAria', '{portal} navigation', { portal: portalSubtitle })}
        className={clsx(
          'fixed inset-y-0 left-0 z-50 h-full w-72 lg:w-64 xl:w-72 shrink-0 flex flex-col overflow-hidden transition-transform duration-300 ease-out motion-reduce:transition-none lg:static lg:translate-x-0',
          theme.sidebar,
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        {/* Brand Header (always routes to role's dashboard home, never restarts public intro) */}
        <div className={clsx('p-5 border-b flex items-center justify-between gap-2 shrink-0', theme.sidebarBorder)}>
          <Link
            to={homePath}
            onClick={() => setSidebarOpen(false)}
            className="flex items-center gap-2.5 min-w-0 rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-agri-500 active:scale-[0.98] transition-transform motion-reduce:transition-none motion-reduce:active:scale-100"
            aria-label={`${brandTitle} ${portalSubtitle} home`}
          >
            <div className={clsx('w-9 h-9 rounded-xl flex items-center justify-center shadow-sm shrink-0', theme.logoBadge)}>
              <BrandIcon className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <span
                className={clsx(
                  'font-extrabold text-base tracking-tight block truncate',
                  theme.isDarkSidebar ? 'text-white' : 'text-slate-900'
                )}
              >
                {brandTitle}
              </span>
              <span className={clsx('block text-[10px] font-bold uppercase -mt-0.5 truncate', theme.logoSubtitle)}>
                {portalSubtitle}
              </span>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label={t('layouts.closeMenuAria', 'Close navigation menu')}
            className={clsx(
              'lg:hidden min-w-[40px] min-h-[40px] p-2 inline-flex items-center justify-center rounded-lg transition focus:outline-none focus-visible:ring-2 focus-visible:ring-agri-500',
              theme.closeBtn
            )}
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Standardized Profile Card */}
        {profile.linkTo ? (
          <Link
            to={profile.linkTo}
            onClick={() => setSidebarOpen(false)}
            className={clsx(
              'block shrink-0 p-4 mx-4 mt-4 rounded-2xl border shadow-sm hover:brightness-110 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 active:scale-[0.99] motion-reduce:transition-none motion-reduce:active:scale-100',
              theme.profileCard
            )}
          >
            {profileCardContent}
          </Link>
        ) : (
          <div className={clsx('shrink-0 p-4 mx-4 mt-4 rounded-2xl border shadow-sm', theme.profileCard)}>
            {profileCardContent}
          </div>
        )}

        {/* Navigation Links (Supports expandable sections or flat list with independent scroll) */}
        <nav
          id="dashboard-sidebar-nav"
          className="flex-1 min-h-0 px-3 py-4 space-y-3 overflow-y-auto overflow-x-hidden overscroll-contain touch-pan-y"
          aria-label={t('layouts.dashboardSectionsAria', 'Dashboard sections')}
        >
          {navSections ? (
            navSections.map((section) => {
              const isExpanded = openSections[section.id] ?? true;
              const groupId = `sidebar-section-${section.id}`;
              return (
                <div key={section.id} className="space-y-1">
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    aria-controls={groupId}
                    onClick={() => toggleSection(section.id)}
                    className={clsx(
                      'w-full flex items-center justify-between px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wider rounded-lg transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-agri-500',
                      theme.sectionHeader
                    )}
                  >
                    <span>{section.title}</span>
                    <ChevronDown
                      aria-hidden="true"
                      className={clsx(
                        'w-3.5 h-3.5 transition-transform duration-200 motion-reduce:transition-none',
                        isExpanded ? 'rotate-0' : '-rotate-90'
                      )}
                    />
                  </button>

                  {animate ? (
                    <AnimatePresence initial={false}>
                      {isExpanded && (
                        <motion.div
                          id={groupId}
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                          className="space-y-1 overflow-hidden"
                        >
                          {section.items.map(renderNavItem)}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  ) : (
                    isExpanded && (
                      <div id={groupId} className="space-y-1">
                        {section.items.map(renderNavItem)}
                      </div>
                    )
                  )}
                </div>
              );
            })
          ) : (
            <div className="space-y-1">{(navItems || []).map(renderNavItem)}</div>
          )}
        </nav>

        {/* Bottom Account Action */}
        <div className={clsx('p-4 border-t shrink-0', theme.sidebarBorder)}>
          <button
            type="button"
            onClick={logout}
            className={clsx(
              'w-full flex items-center gap-2.5 px-3.5 py-2.5 text-xs font-semibold rounded-xl transition focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/40 active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100',
              theme.signOutSidebar
            )}
          >
            <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{t('common.signOut', 'Sign Out')}</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 h-full overflow-hidden">
        {/* Top Sticky Header */}
        <header className="h-16 shrink-0 bg-white border-b border-slate-200 px-3 sm:px-6 lg:px-7 flex items-center justify-between gap-1.5 sm:gap-3 sticky top-0 z-30">
          <div className="flex items-center gap-1.5 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label={t('layouts.openMenuAria', 'Open navigation menu')}
              aria-expanded={sidebarOpen}
              aria-controls="dashboard-sidebar"
              className="lg:hidden min-w-[40px] min-h-[40px] p-2 inline-flex items-center justify-center text-slate-600 rounded-xl hover:bg-slate-100 shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-agri-500"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-xs sm:text-lg font-extrabold text-slate-800 tracking-tight truncate">
                  {headerTitle}
                </h2>
                <span
                  className={clsx(
                    'hidden md:inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0',
                    theme.versionBadge
                  )}
                >
                  {t('layouts.versionBadge', 'Version 3')}
                </span>
              </div>
              <p className="hidden sm:block text-[11px] text-slate-400 font-medium truncate">
                {headerSubtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 sm:gap-3 shrink-0">
            <ConnectivityBadge />
            <NotificationBell variant="light" />
            <LanguageSelector variant="light" />
            {headerExtraActions}
            <button
              type="button"
              onClick={logout}
              aria-label={t('common.signOut', 'Sign Out')}
              title={t('common.signOut', 'Sign Out')}
              className="lg:hidden min-w-[40px] min-h-[40px] p-2 inline-flex items-center justify-center text-rose-600 hover:bg-rose-50 rounded-xl transition focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/40"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Dynamic Page Router Outlet with Smooth Enter Transition */}
        <main
          ref={mainRef}
          id="main-content"
          tabIndex={-1}
          className="flex-1 min-h-0 relative z-0 px-4 pt-4 pb-20 sm:px-6 sm:pt-5 lg:px-7 lg:pt-6 overflow-y-auto overflow-x-hidden overscroll-contain touch-pan-y focus:outline-none"
        >
          <div className="max-w-7xl mx-auto w-full">
            <ErrorBoundary key={location.pathname} fallbackTitle={t('layouts.fallbackTitle', 'Unable to render this view')}>
              {animate ? (
                <motion.div
                  key={location.pathname}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  className="space-y-5"
                >
                  <Outlet />
                </motion.div>
              ) : (
                <div key={location.pathname} className="space-y-5">
                  <Outlet />
                </div>
              )}
            </ErrorBoundary>
          </div>
        </main>
      </div>

      {/* AI Assistant */}
      {showAiGuide && <AgriGuideDrawer />}
    </div>
  );
};
