import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Sprout, CheckCircle2, ArrowRight, Sparkles } from 'lucide-react';
import { AuthBackground } from '../../components/auth/AuthBackground';
import { LoginVisualPanel } from '../../components/auth/LoginVisualPanel';
import { LoginForm } from '../../components/auth/LoginForm';
import { LanguageSelector } from '../../components/common/LanguageSelector';
import { useLanguage } from '../../context/LanguageContext';
import { translateDomainValue } from '../../utils/i18nDomain';

export const Login: React.FC = () => {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [successRole, setSuccessRole] = useState<string | null>(null);

  const handleRoleRedirect = (role: string) => {
    setSuccessRole(role);
    // Smooth transition into dashboard
    setTimeout(() => {
      const normalizedRole = role?.toUpperCase();
      if (normalizedRole === 'ADMIN') {
        navigate('/admin');
      } else if (normalizedRole === 'CUSTOMER') {
        navigate('/customer');
      } else if (normalizedRole === 'SHOPKEEPER') {
        navigate('/shopkeeper');
      } else {
        navigate('/farmer');
      }
    }, 750);
  };

  return (
    <div className="min-h-screen w-full relative flex flex-col justify-between overflow-x-hidden select-none bg-[#0a1a0d]">
      {/* Cinematic Farmland Background */}
      <AuthBackground />

      {/* Mobile & Tablet Compact Forest-Green Header (< 1280px only) */}
      <header className="xl:hidden sticky top-0 z-30 w-full bg-[#063D2E]/95 backdrop-blur-md border-b border-white/10 shadow-[0_4px_20px_-6px_rgba(0,0,0,0.45)]">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 h-13 py-2.5 flex items-center justify-between gap-2">
          <Link to="/home" className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#079B70] to-[#057A58] border border-emerald-300/30 flex items-center justify-center shrink-0 shadow-sm">
              <Sprout className="w-4 h-4 text-white" aria-hidden="true" />
            </div>
            <div className="min-w-0 leading-none">
              <span className="text-[16px] font-extrabold tracking-tight text-white flex items-center truncate">
                Agri<span className="text-emerald-300">Vision</span>
              </span>
              <span className="hidden sm:block text-[9px] font-semibold uppercase tracking-widest text-emerald-200/75 mt-0.5 truncate">
                {t('auth.platformSubtitle', 'Smart Farming Platform')}
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              to="/register"
              className="px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-semibold text-emerald-50/90 hover:text-white bg-white/[0.08] hover:bg-white/[0.15] border border-white/10 transition whitespace-nowrap"
            >
              {t('auth.createAccount', 'Create Account')}
            </Link>
            <LanguageSelector variant="dark" />
          </div>
        </div>
      </header>

      {/* Desktop Floating Glassmorphic Top Pill Navbar (>= 1280px preserved identically) */}
      <header className="hidden xl:flex relative z-20 w-full xl:pt-6 px-4 justify-center">
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: 'easeOut' }}
          className="inline-flex items-center gap-3 px-5 py-2.5 rounded-full bg-black/40 backdrop-blur-md border border-white/20 text-white shadow-xl"
        >
          <Link
            to="/"
            className="flex items-center gap-2 hover:opacity-90 transition-opacity"
          >
            <div className="w-6 h-6 rounded-lg bg-gradient-to-tr from-[#163300] to-[#65A30D] flex items-center justify-center">
              <Sprout className="w-3.5 h-3.5 text-[#C7FF00]" />
            </div>
            <span className="text-xs font-black tracking-tight text-white">
              Agri<span className="text-[#C7FF00]">Vision</span>
            </span>
          </Link>
          <span className="text-white/30 text-xs">•</span>
          <span className="text-[11px] font-semibold text-white/85 tracking-wide">
            {t('auth.topPillTagline', 'Smart Farming • Direct Markets • Better Decisions')}
          </span>
          <span className="text-white/30 text-xs">•</span>
          <Link
            to="/home"
            className="text-[11px] font-bold text-[#C7FF00] hover:underline flex items-center gap-1"
          >
            <span>{t('auth.explorePlatform', 'Explore Platform')}</span>
            <ArrowRight className="w-3 h-3" />
          </Link>
        </motion.div>
      </header>

      {/* Main Centered Authentication Container */}
      <main className="relative z-10 w-full flex-1 flex items-start sm:items-center justify-center px-3.5 sm:px-6 xl:px-8 py-4 sm:py-8 xl:py-10">
        <div className="w-full max-w-[440px] sm:max-w-[540px] md:max-w-[580px] lg:max-w-[620px] xl:max-w-6xl mx-auto flex flex-col xl:flex-row items-stretch gap-3.5 sm:gap-5 xl:gap-8">
          {/* Compact Mobile & Tablet Branding Welcome Card (< 1280px only) */}
          <div className="xl:hidden relative overflow-hidden rounded-2xl sm:rounded-3xl border border-white/15 bg-gradient-to-br from-[#063D2E]/92 via-[#084534]/88 to-[#04241B]/95 backdrop-blur-xl px-4 py-3.5 sm:px-7 sm:py-5 text-white shadow-xl">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-2xl sm:rounded-3xl ring-1 ring-inset ring-white/15"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(7,155,112,0.32),transparent_65%)]"
            />
            <svg
              aria-hidden="true"
              viewBox="0 0 220 110"
              className="pointer-events-none absolute -right-6 -bottom-5 w-44 h-24 text-emerald-300/15"
              fill="none"
            >
              <circle cx="155" cy="65" r="56" stroke="currentColor" strokeWidth="1" />
              <circle cx="155" cy="65" r="36" stroke="currentColor" strokeWidth="1" />
            </svg>

            <div className="relative z-10 flex items-center justify-between gap-3">
              <div className="min-w-0 space-y-1">
                <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-white/10 border border-emerald-300/25 text-[10px] font-bold uppercase tracking-wider text-emerald-200">
                  <Sparkles className="w-3 h-3 text-emerald-300 shrink-0" aria-hidden="true" />
                  <span>{t('auth.visualBadge', 'SMART FARMING PLATFORM')}</span>
                </div>
                <h1 className="text-[18px] sm:text-2xl font-extrabold tracking-tight leading-snug text-white">
                  {t('auth.visualTitle', 'Grow Smarter. Sell Better. Earn More.')}
                </h1>
                <p className="text-[11.5px] sm:text-[13px] text-emerald-100/85 leading-relaxed">
                  {t('auth.visualDesc', 'A unified platform linking soil science, live mandi intelligence, and transparent direct trade.')}
                </p>
              </div>
              <div className="hidden sm:flex w-11 h-11 rounded-2xl bg-gradient-to-br from-[#079B70]/40 to-[#063D2E]/60 border border-emerald-300/30 items-center justify-center shrink-0 text-emerald-100 shadow-inner">
                <Sprout className="w-5 h-5" aria-hidden="true" />
              </div>
            </div>
          </div>

          {/* Left Visual Frosted Panel (Desktop >= 1280px preserved identically) */}
          <LoginVisualPanel />

          {/* Right Organic Login Card (Authentication Form) */}
          <LoginForm onSuccess={handleRoleRedirect} />
        </div>
      </main>

      {/* Bottom Subtle Copyright Bar */}
      <footer className="relative z-20 pb-4 px-4 text-center">
        <p className="text-[11px] font-medium text-white/50 tracking-wider">
          {t('auth.copyrightBanner', '© 2026 AgriVision Inc. · Protected by Enterprise JWT & Role-Based Access Control')}
        </p>
      </footer>

      {/* Success Full-Screen Portal Transition */}
      <AnimatePresence>
        {successRole && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md"
          >
            <motion.div
              initial={{ scale: 0.85, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.4, ease: 'easeOut' }}
              className="text-center p-8 rounded-3xl bg-[#0f2913]/90 border border-[#2F6B1B]/80 shadow-2xl max-w-sm mx-4 space-y-4 text-white"
            >
              <div className="w-16 h-16 mx-auto rounded-full bg-gradient-to-tr from-[#2F6B1B] to-[#C7FF00] p-1 flex items-center justify-center shadow-lg shadow-emerald-500/30">
                <div className="w-full h-full rounded-full bg-[#0a1c0e] flex items-center justify-center">
                  <CheckCircle2 className="w-8 h-8 text-[#C7FF00]" />
                </div>
              </div>
              <div className="space-y-1">
                <h3 className="text-xl font-extrabold text-white">
                  {t('auth.portalWelcomeTitle', 'Welcome to AgriVision')}
                </h3>
                <p className="text-xs text-emerald-200/80">
                  {t('auth.portalLaunching', 'Authentication verified. Launching your {role} workspace...', {
                    role: translateDomainValue('role', successRole, t),
                  })}
                </p>
              </div>
              <div className="w-36 h-1 mx-auto bg-black/40 rounded-full overflow-hidden">
                <motion.div
                  initial={{ x: '-100%' }}
                  animate={{ x: '100%' }}
                  transition={{ repeat: Infinity, duration: 0.8, ease: 'easeInOut' }}
                  className="w-full h-full bg-[#C7FF00]"
                />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Login;
