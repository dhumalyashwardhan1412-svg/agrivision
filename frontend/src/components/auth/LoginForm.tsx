import React, { useState, useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sprout,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  Loader2,
  AlertCircle,
  CheckCircle2,
  X,
  Info,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { authApi, RoleOption } from '../../services/authApi';
import { UserRole } from '../../types';
import { useDialogAccessibility } from '../../hooks/useDialogAccessibility';

interface LoginFormProps {
  onSuccess: (role: string) => void;
}

declare global {
  interface Window {
    google?: any;
  }
}

export const LoginForm: React.FC<LoginFormProps> = ({ onSuccess }) => {
  const { login, loginWithGoogle } = useAuth();
  const { t } = useLanguage();
  const location = useLocation();
  const navState = (location.state as { registrationSuccess?: boolean; registrationVerified?: boolean; message?: string } | null) ?? null;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [registrationNotice, setRegistrationNotice] = useState<string | null>(() =>
    navState?.registrationSuccess || navState?.registrationVerified
      ? navState.message || t('auth.accountCreatedMsg', 'Account created successfully. You can now sign in.')
      : null
  );
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [showGoogleModal, setShowGoogleModal] = useState(false);
  const googleModalRef = useRef<HTMLDivElement | null>(null);
  useDialogAccessibility(showGoogleModal, () => setShowGoogleModal(false), googleModalRef);
  const [accountOptions, setAccountOptions] = useState<RoleOption[] | null>(null);
  const [lookupPrompt, setLookupPrompt] = useState<string>(t('auth.selectAccountAccess', 'Which account would you like to access?'));
  const [selectedRole, setSelectedRole] = useState<UserRole | null>(null);
  const [checkedIdentifier, setCheckedIdentifier] = useState<string>('');
  const [isCheckingAccounts, setIsCheckingAccounts] = useState<boolean>(false);
  const passwordInputRef = useRef<HTMLInputElement | null>(null);

  const rawGoogleClientId = (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim();
  const isValidGoogleClientId = /^\d+-[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/.test(
    rawGoogleClientId
  );
  const googleClientId = isValidGoogleClientId ? rawGoogleClientId : '';

  const handleGoogleCredentialResponse = async (response: any) => {
    if (!response?.credential) {
      setError(t('auth.googleCancelled', 'Google Sign-In was cancelled before completion.'));
      setIsGoogleLoading(false);
      return;
    }

    setIsGoogleLoading(true);
    setError(null);

    try {
      const res = await loginWithGoogle(response.credential);
      const detectedRole = res?.role || localStorage.getItem('agrivision_role') || 'CUSTOMER';
      setIsSuccess(true);
      setTimeout(() => {
        onSuccess(detectedRole);
      }, 700);
    } catch (err: any) {
      console.error('Google login error:', err);
      setError(
        err.response?.data?.detail ||
          t('auth.googleAuthFailed', 'Google authentication failed. Please try again.')
      );
    } finally {
      setIsGoogleLoading(false);
    }
  };

  // Initialize Google Identity Services if a valid client ID is configured
  useEffect(() => {
    if (!googleClientId) return;

    const initializeGsi = () => {
      if (window.google?.accounts?.id) {
        window.google.accounts.id.initialize({
          client_id: googleClientId,
          callback: handleGoogleCredentialResponse,
          auto_select: false,
          use_fedcm_for_prompt: true,
        });
      }
    };

    const existingScript = document.getElementById('google-gsi-client') as HTMLScriptElement | null;
    if (existingScript) {
      initializeGsi();
      return;
    }

    const script = document.createElement('script');
    script.id = 'google-gsi-client';
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = initializeGsi;
    document.body.appendChild(script);
  }, [googleClientId]);

  const handleGoogleClick = () => {
    if (isLoading || isSuccess || isGoogleLoading) return;

    if (!googleClientId) {
      // Credentials missing or malformed placeholder: show configuration guidance modal
      setShowGoogleModal(true);
      return;
    }

    // Trigger Google Sign-In prompt if script loaded
    if (window.google?.accounts?.id) {
      setError(null);
      setIsGoogleLoading(true);
      window.google.accounts.id.prompt((notification: any) => {
        if (notification.isNotDisplayed() || notification.isSkippedMoment()) {
          setIsGoogleLoading(false);
          setError(
            t('auth.googleSuppressed', 'Google Sign-In prompt was blocked or dismissed by the browser.')
          );
        } else if (notification.isDismissedMoment()) {
          setIsGoogleLoading(false);
        }
      });
    } else {
      setError(t('auth.googleLoading', 'Google Sign-In script is still loading. Please wait a moment.'));
    }
  };

  const runAccountLookup = async (rawId: string): Promise<boolean> => {
    const cleanId = rawId.trim();
    if (!cleanId) return false;
    setIsCheckingAccounts(true);
    try {
      const lookup = await authApi.lookupLoginAccounts(cleanId);
      setCheckedIdentifier(cleanId);
      if (lookup.multiple_accounts && Array.isArray(lookup.roles) && lookup.roles.length > 1) {
        setAccountOptions(lookup.roles);
        setLookupPrompt(lookup.prompt || t('auth.selectAccountAccess', 'Which account would you like to access?'));
        setSelectedRole(null);
        setPassword('');
        return true;
      }
      setAccountOptions(null);
      setSelectedRole(null);
      return false;
    } catch {
      return false;
    } finally {
      setIsCheckingAccounts(false);
    }
  };

  const handleIdentifierChange = (nextVal: string) => {
    setEmail(nextVal);
    if (error) setError(null);
    if (nextVal.trim() !== checkedIdentifier) {
      setCheckedIdentifier('');
      if (accountOptions) {
        setAccountOptions(null);
        setSelectedRole(null);
        setPassword('');
      }
    }
  };

  const handleIdentifierBlur = async () => {
    const clean = email.trim();
    if (!clean || clean === checkedIdentifier) return;
    const looksComplete =
      (clean.includes('@') && clean.includes('.')) || clean.replace(/\D/g, '').length >= 10;
    if (looksComplete) {
      await runAccountLookup(clean);
    }
  };

  const handleSelectRole = (roleValue: UserRole) => {
    setSelectedRole(roleValue);
    setPassword('');
    setError(null);
    setTimeout(() => {
      passwordInputRef.current?.focus();
    }, 50);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading || isSuccess || isGoogleLoading || isCheckingAccounts) return;

    const cleanId = email.trim();
    if (!cleanId) {
      setError(t('auth.enterEmailOrMobileError', 'Please enter your email address or mobile number.'));
      return;
    }

    setError(null);

    if (checkedIdentifier !== cleanId) {
      const hasMultiple = await runAccountLookup(cleanId);
      if (hasMultiple) {
        return;
      }
    }

    if (accountOptions && !selectedRole) {
      setError(t('auth.selectAccountRoleError', 'Please select which account you would like to access.'));
      return;
    }

    if (!password) {
      setError(t('auth.enterPasswordError', 'Please enter your password.'));
      return;
    }

    setIsLoading(true);

    try {
      const res = await login({
        identifier: cleanId,
        password,
        role: selectedRole ?? undefined,
      });
      const detectedRole = res?.role || localStorage.getItem('agrivision_role') || 'FARMER';
      setIsSuccess(true);
      // Wait for success animation before navigating
      setTimeout(() => {
        onSuccess(detectedRole);
      }, 750);
    } catch (err: any) {
      console.error('Login failure:', err);
      if (err.response?.status === 409) {
        const hasMultiple = await runAccountLookup(cleanId);
        if (hasMultiple) {
          setIsLoading(false);
          return;
        }
      }
      setError(
        err.response?.data?.detail ||
          t('auth.invalidCredentials', 'Incorrect email, mobile number, or password.')
      );
      setIsLoading(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, x: 35, scale: 0.98 }}
      animate={{ opacity: 1, x: 0, scale: 1 }}
      transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
      className="relative w-full xl:w-[52%] bg-white xl:bg-white/95 backdrop-blur-xl rounded-2xl sm:rounded-3xl xl:rounded-[36px] p-5 sm:p-8 xl:p-11 shadow-2xl border border-[#E3ECE7] xl:border-white/80 flex flex-col justify-center"
    >
      {/* Decorative Organic Corner Leaf Accent */}
      <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-bl from-emerald-100/60 xl:from-lime-200/40 via-emerald-100/20 to-transparent rounded-tr-2xl sm:rounded-tr-3xl xl:rounded-tr-[36px] rounded-bl-[60px] pointer-events-none" />

      {/* Header Section */}
      <div className="text-left space-y-1.5 mb-5 sm:mb-6">
        <div className="flex items-center justify-start gap-2.5">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-gradient-to-tr from-[#063D2E] via-[#077A57] to-[#079B70] xl:from-[#163300] xl:via-[#2F6B1B] xl:to-[#65A30D] text-white flex items-center justify-center shadow-md shadow-emerald-900/15">
            <Sprout className="w-5 h-5 sm:w-6 sm:h-6 text-emerald-200 xl:text-[#C7FF00]" />
          </div>
          <span className="text-[11px] sm:text-xs font-extrabold tracking-wider uppercase text-[#079B70] xl:text-[#2F6B1B]">
            {t('auth.portalHeading', 'AgriVision Portal')}
          </span>
        </div>

        <h2 className="text-[22px] sm:text-3xl font-extrabold text-[#172B25] xl:text-[#152012] tracking-tight pt-1">
          {t('auth.welcomeBack', 'Welcome Back')}
        </h2>
        <p className="text-xs sm:text-sm text-[#718078] xl:text-[#6B7566] leading-relaxed">
          {t('auth.welcomeSubtitle', 'Access your AgriVision account and continue growing smarter.')}
        </p>
      </div>

      {/* Registration Success Banner */}
      <AnimatePresence>
        {registrationNotice && !error && (
          <motion.div
            initial={{ opacity: 0, height: 0, marginBottom: 0 }}
            animate={{ opacity: 1, height: 'auto', marginBottom: 16 }}
            exit={{ opacity: 0, height: 0, marginBottom: 0 }}
            transition={{ duration: 0.25 }}
            className="overflow-hidden"
          >
            <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-start gap-3 text-xs font-semibold text-emerald-800 shadow-sm">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <div className="flex-1">{registrationNotice}</div>
              <button
                type="button"
                onClick={() => setRegistrationNotice(null)}
                className="text-emerald-500 hover:text-emerald-700 p-0.5"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Error Banner */}
      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, height: 0, marginBottom: 0 }}
            animate={{ opacity: 1, height: 'auto', marginBottom: 16 }}
            exit={{ opacity: 0, height: 0, marginBottom: 0 }}
            transition={{ duration: 0.25 }}
            className="overflow-hidden"
          >
            <div role="alert" className="p-3.5 bg-rose-50 border border-rose-200 rounded-2xl flex items-start gap-3 text-xs font-semibold text-rose-800 shadow-sm">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="flex-1">{error}</div>
              <button
                type="button"
                aria-label={t('auth.dismissErrorAria', 'Dismiss error message')}
                onClick={() => setError(null)}
                className="text-rose-500 hover:text-rose-700 p-0.5 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Authentication Form */}
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Email Address or Mobile Number (rounded SaaS input on mobile/tablet, minimalist bottom-border on desktop xl+) */}
        <div className="space-y-1.5 group">
          <label
            htmlFor="agri-email"
            className="flex items-center gap-1.5 text-xs font-bold text-[#172B25] xl:text-[#152012] tracking-wide"
          >
            <Mail className="w-3.5 h-3.5 text-[#079B70] xl:text-[#2F6B1B]" />
            {t('auth.emailOrMobile', 'Email Address or Mobile Number')}
          </label>
          <div className="relative">
            <input
              id="agri-email"
              type="text"
              value={email}
              onChange={(e) => handleIdentifierChange(e.target.value)}
              onBlur={handleIdentifierBlur}
              placeholder={t('auth.emailOrMobilePlaceholder', 'Enter email or 10-digit mobile number')}
              autoComplete="username"
              required
              disabled={isLoading || isSuccess || isGoogleLoading}
              className="w-full min-h-[46px] xl:min-h-0 px-3.5 py-2.5 xl:px-1 xl:py-2.5 rounded-xl xl:rounded-none border border-[#E3ECE7] xl:border-0 xl:border-b-2 xl:border-slate-200 bg-[#F6FAF8]/80 xl:bg-transparent text-sm text-[#172B25] xl:text-[#152012] font-medium placeholder-[#718078] xl:placeholder-slate-400 focus:bg-white xl:focus:bg-transparent focus:border-[#079B70] xl:focus:border-[#166534] focus:ring-2 focus:ring-[#079B70]/15 xl:focus:ring-0 focus:outline-none transition-all duration-200"
            />
          </div>
        </div>

        {/* Multi-Account Role Selector (shown ONLY when 2+ roles exist for the identifier) */}
        <AnimatePresence>
          {accountOptions && accountOptions.length > 1 && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.25 }}
              className="overflow-hidden"
            >
              <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200/90 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-bold text-[#152012]">
                  <ShieldCheck className="w-4 h-4 text-[#166534] shrink-0" />
                  <span>{lookupPrompt}</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {accountOptions.map((opt) => {
                    const active = selectedRole === opt.role;
                    return (
                      <button
                        key={opt.role}
                        type="button"
                        onClick={() => handleSelectRole(opt.role)}
                        disabled={isLoading || isSuccess}
                        className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                          active
                            ? 'bg-[#166534] text-white border-[#166534] shadow-sm'
                            : 'bg-white text-[#152012] border-slate-200 hover:border-[#166534]/50 hover:bg-emerald-50/40'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Password input (hidden only while awaiting multi-account role choice) */}
        {(!accountOptions || selectedRole) && (
          <div className="space-y-1.5 group">
            <label
              htmlFor="agri-password"
              className="flex items-center justify-between gap-1.5 text-xs font-bold text-[#172B25] xl:text-[#152012] tracking-wide"
            >
              <span className="flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-[#079B70] xl:text-[#2F6B1B]" />
                {t('auth.password', 'Password')}
              </span>
              {selectedRole && accountOptions && (
                <span className="text-[11px] font-semibold text-[#166534]">
                  {accountOptions.find((o) => o.role === selectedRole)?.label} account
                </span>
              )}
            </label>
            <div className="relative flex items-center">
              <input
                ref={passwordInputRef}
                id="agri-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={
                  selectedRole && accountOptions
                    ? `${accountOptions.find((o) => o.role === selectedRole)?.label} - ${t('auth.password', 'Password')}`
                    : t('auth.password', 'Password')
                }
                autoComplete="current-password"
                disabled={isLoading || isSuccess || isGoogleLoading}
                className="w-full min-h-[46px] xl:min-h-0 px-3.5 py-2.5 xl:px-1 xl:py-2.5 pr-11 xl:pr-10 rounded-xl xl:rounded-none border border-[#E3ECE7] xl:border-0 xl:border-b-2 xl:border-slate-200 bg-[#F6FAF8]/80 xl:bg-transparent text-sm text-[#172B25] xl:text-[#152012] font-medium placeholder-[#718078] xl:placeholder-slate-400 focus:bg-white xl:focus:bg-transparent focus:border-[#079B70] xl:focus:border-[#166534] focus:ring-2 focus:ring-[#079B70]/15 xl:focus:ring-0 focus:outline-none transition-all duration-200"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-pressed={showPassword}
                aria-label={showPassword ? t('auth.hidePassword', 'Hide password') : t('auth.showPassword', 'Show password')}
                className="absolute right-2 xl:right-1 min-w-[36px] min-h-[36px] xl:min-w-0 xl:min-h-0 inline-flex items-center justify-center text-slate-500 hover:text-[#079B70] xl:hover:text-[#166534] p-1.5 rounded-lg transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#079B70] xl:focus-visible:ring-[#166534]"
              >
                {showPassword ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
              </button>
            </div>
          </div>
        )}

        {/* Remember Me & Functional Forgot Password Row */}
        <div className="flex items-center justify-between pt-0.5 xl:pt-1 text-xs font-medium gap-2">
          <label className="flex items-center gap-2 min-h-[36px] cursor-pointer select-none text-[#718078] xl:text-[#6B7566] hover:text-[#172B25] xl:hover:text-[#152012] transition-colors">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="w-4 h-4 rounded-md accent-[#079B70] xl:accent-[#166534] text-[#079B70] xl:text-[#166534] border-[#E3ECE7] xl:border-slate-300 focus:ring-[#079B70] xl:focus:ring-[#166534] cursor-pointer"
            />
            <span>{t('auth.rememberMe', 'Remember me')}</span>
          </label>

          {/* Yellow Feature A: Functional Link to Forgot Password Flow */}
          <Link
            to="/forgot-password"
            className="min-h-[36px] inline-flex items-center font-bold text-[#063D2E] hover:text-[#079B70] xl:text-[#166534] xl:hover:text-[#14532D] hover:underline transition-colors"
          >
            {t('auth.forgotPassword', 'Forgot Password?')}
          </Link>
        </div>

        {/* Blue Feature: Redesigned Professional SaaS Login Button */}
        <div className="pt-1.5 xl:pt-2">
          <button
            type="submit"
            disabled={isLoading || isSuccess || isGoogleLoading || isCheckingAccounts || (Boolean(accountOptions) && !selectedRole)}
            className={`w-full group h-[48px] xl:h-[52px] rounded-xl px-5 text-white font-bold text-sm sm:text-base flex items-center justify-between transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-[#079B70] xl:focus:ring-[#166534] focus:ring-offset-2 ${
              isSuccess
                ? 'bg-emerald-600 shadow-emerald-600/30 cursor-default'
                : 'bg-gradient-to-r from-[#079B70] to-[#057A58] hover:from-[#068862] hover:to-[#046648] shadow-[0_8px_20px_-6px_rgba(7,155,112,0.45)] xl:bg-none xl:bg-[#166534] xl:hover:bg-[#14532D] xl:shadow-md xl:shadow-emerald-950/15 hover:shadow-lg active:scale-[0.99] motion-reduce:transform-none'
            } disabled:opacity-75 disabled:cursor-not-allowed`}
          >
            {/* Left Status Label */}
            <span className="flex items-center gap-2.5">
              {isLoading || isCheckingAccounts ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-emerald-200" />
                  <span>{isCheckingAccounts ? t('auth.checkingAccount', 'Checking account...') : t('auth.signingIn', 'Signing in...')}</span>
                </>
              ) : isSuccess ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-200" />
                  <span>{t('auth.signInSuccess', 'Sign In Successful')}</span>
                </>
              ) : accountOptions && !selectedRole ? (
                <span>{t('auth.selectRoleAbove', 'Select an Account Role Above')}</span>
              ) : (
                <span>{t('auth.loginTitle', 'Sign In to AgriVision')}</span>
              )}
            </span>

            {/* Right Subtle Arrow Icon */}
            <ArrowRight
              className={`w-4 h-4 transition-transform duration-200 ${
                isSuccess
                  ? 'text-emerald-200'
                  : 'text-white/90 group-hover:translate-x-0.5'
              }`}
            />
          </button>
        </div>
      </form>

      {/* Account Links & Divider */}
      <div className="mt-4 sm:mt-5 space-y-3.5">
        <div className="text-center text-xs text-[#718078] xl:text-[#6B7566]">
          {t('auth.dontHaveAccount', "Don't have an account?")}{' '}
          <Link
            to="/register"
            className="font-bold text-[#063D2E] hover:text-[#079B70] xl:text-[#166534] xl:hover:text-[#14532D] hover:underline ml-1"
          >
            {t('auth.createAccount', 'Create Account')}
          </Link>
        </div>

        {/* Subtle Divider */}
        <div className="relative flex items-center justify-center">
          <div className="w-full border-t border-[#E3ECE7] xl:border-slate-200" />
          <span className="absolute bg-white px-3 text-[11px] font-semibold text-[#718078] xl:text-slate-400 uppercase tracking-wider">
            {t('common.or', 'or')}
          </span>
        </div>

        {/* Yellow Feature B: Continue with Google Button */}
        <button
          type="button"
          onClick={handleGoogleClick}
          disabled={isLoading || isSuccess || isGoogleLoading}
          className="w-full h-11 px-4 rounded-xl border border-[#E3ECE7] xl:border-slate-200 bg-white xl:bg-slate-50/70 hover:bg-[#F6FAF8] xl:hover:bg-slate-100/90 text-xs font-bold text-[#172B25] xl:text-slate-700 flex items-center justify-center gap-3 transition-colors shadow-sm xl:shadow-none hover:shadow-sm active:bg-slate-100 xl:active:bg-slate-200/60 disabled:opacity-60 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-[#079B70] xl:focus-visible:ring-[#166534]"
        >
          {isGoogleLoading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin text-slate-500" />
              <span>{t('auth.connectingGoogle', 'Connecting to Google...')}</span>
            </>
          ) : (
            <>
              {/* Google Icon SVG */}
              <svg className="w-4 h-4" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                />
              </svg>
              <span>{t('auth.continueWithGoogle', 'Continue with Google')}</span>
            </>
          )}
        </button>
      </div>

      {/* Google OAuth Configuration & Guidance Modal (When Credentials Not Set in Env) */}
      <AnimatePresence>
        {showGoogleModal && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-[2px]"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowGoogleModal(false);
            }}
          >
            <motion.div
              ref={googleModalRef}
              role="dialog"
              aria-modal="true"
              aria-label={t('auth.googleSetupTitle', 'Google OAuth Configuration Required')}
              tabIndex={-1}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl p-4 sm:p-7 max-w-md w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-100 relative space-y-4 focus:outline-none"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                    <Info className="w-4 h-4" />
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 truncate">{t('auth.googleSetupTitle', 'Google OAuth Configuration Required')}</h3>
                </div>
                <button
                  type="button"
                  aria-label={t('common.close', 'Close')}
                  onClick={() => setShowGoogleModal(false)}
                  className="min-w-[40px] min-h-[40px] p-2 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <p className="text-xs text-slate-600 leading-relaxed">
                {t('auth.googleSetupBody', 'Configure VITE_GOOGLE_CLIENT_ID in the frontend environment to enable one-click Google sign-in.')}
              </p>

              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-700 space-y-2 font-mono">
                <div>
                  <span className="font-semibold text-slate-900">Frontend (.env):</span>
                  <div className="text-[11px] text-emerald-800 bg-white p-1.5 rounded mt-0.5 border border-slate-200 select-all break-all">
                    VITE_GOOGLE_CLIENT_ID=&lt;your-client-id&gt;.apps.googleusercontent.com
                  </div>
                </div>
                <div>
                  <span className="font-semibold text-slate-900">Backend (.env):</span>
                  <div className="text-[11px] text-emerald-800 bg-white p-1.5 rounded mt-0.5 border border-slate-200 select-all break-all">
                    GOOGLE_CLIENT_ID=&lt;your-client-id&gt;.apps.googleusercontent.com
                  </div>
                </div>
              </div>

              <div className="text-[11px] text-slate-500 leading-normal">
                Once configured, Google Sign-In will securely verify user identity through Google Identity Services without passwords.
              </div>

              <button
                type="button"
                onClick={() => setShowGoogleModal(false)}
                className="w-full py-2.5 bg-[#166534] text-white font-bold rounded-xl text-xs hover:bg-[#14532D] transition-colors"
              >
                {t('common.close', 'Close')}
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};
