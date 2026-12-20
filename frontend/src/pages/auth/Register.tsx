import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { Input } from '../../components/ui/Input';
import { StateSelector } from '../../components/common/StateSelector';
import { PreferredLanguagePicker } from '../../components/common/PreferredLanguagePicker';
import {
  getPrimaryLanguageForState,
  resolveStateRule,
} from '../../utils/indianLanguages';
import {
  Sprout,
  UserPlus,
  Mail,
  Key,
  User,
  Phone,
  MapPin,
  ShoppingBag,
  Store,
  Eye,
  EyeOff,
  ShieldCheck,
  CheckCircle2,
  Sparkles,
  Cpu,
  TrendingUp,
  Globe,
} from 'lucide-react';
import loginFarmlandBg from '../../assets/login-farmland-bg.jpg';

type PublicRegistrationRole = 'FARMER' | 'CUSTOMER' | 'SHOPKEEPER';

export const Register: React.FC = () => {
  const { register } = useAuth();
  const { t, setLanguage } = useLanguage();
  const navigate = useNavigate();

  const [role, setRole] = useState<PublicRegistrationRole>('FARMER');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [phone, setPhone] = useState('');
  const [state, setState] = useState('');
  const [district, setDistrict] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState('en');
  const [landArea, setLandArea] = useState('');
  const [irrigation, setIrrigation] = useState('');

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleStateChange = (nextState: string) => {
    handleFieldChange('state', nextState, setState);
    const matchedRule = resolveStateRule(nextState);
    if (matchedRule) {
      setPreferredLanguage(matchedRule.primaryLanguage);
    } else if (!nextState.trim()) {
      setPreferredLanguage('en');
    }
  };

  const handlePhoneChange = (val: string) => {
    const digitsOnly = val.replace(/\D/g, '').slice(0, 10);
    handleFieldChange('phone', digitsOnly, setPhone);
  };


  const validateField = (
    field: string,
    value: any,
    currentRole = role,
    currentPassword = password
  ): string | null => {
    switch (field) {
      case 'fullName': {
        const v = (value || '').trim();
        if (!v) return t('validation.nameRequired', 'Full name is required');
        if (v.length < 2 || v.length > 100) return t('validation.nameLength', 'Full name must be between 2 and 100 characters');
        if (/\d/.test(v)) return t('validation.nameNoNumbers', 'Full name cannot contain numbers');
        if (!/^[\p{L}\s'-.]+$/u.test(v)) return t('validation.nameInvalidChars', 'Full name contains invalid characters. Only letters, spaces, hyphens, and apostrophes are allowed');
        const letterCount = (v.match(/\p{L}/gu) || []).length;
        if (letterCount < 2) return t('validation.nameMinLetters', 'Full name must contain at least 2 letters');
        return null;
      }
      case 'phone': {
        const v = (value || '').trim();
        if (!v) return t('validation.phoneRequired', 'Phone number is required');
        if (/[^\d]/.test(v)) return t('validation.phoneDigitsOnly', 'Phone number must contain digits only without letters, spaces, or symbols');
        if (!/^[6-9]\d{9}$/.test(v)) return t('validation.phoneInvalidFormat', 'Phone number must be a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9');
        return null;
      }
      case 'email': {
        const v = (value || '').trim();
        if (!v) return t('validation.emailRequired', 'Email address is required');
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return t('validation.emailInvalid', 'Please enter a valid email address');
        return null;
      }
      case 'password': {
        if (!value) return t('validation.passwordRequired', 'Password is required');
        if (value.length < 6) return t('validation.passwordMinLength', 'Password must be at least 6 characters long');
        return null;
      }
      case 'confirmPassword': {
        if (!value) return t('validation.confirmPasswordRequired', 'Please confirm your password');
        if (value !== currentPassword) return t('validation.passwordMismatch', 'Passwords do not match');
        return null;
      }
      case 'state': {
        const v = (value || '').trim();
        if (!v) return t('validation.stateRequired', 'State is required');
        if (v.length < 2 || v.length > 100) return t('validation.stateLength', 'State must be between 2 and 100 characters');
        if (/\d/.test(v)) return t('validation.stateNoNumbers', 'State cannot contain numbers');
        if (!/^[\p{L}\s'-.]+$/u.test(v)) return t('validation.stateInvalidChars', 'State contains invalid characters. Only letters, spaces, and hyphens are allowed');
        const letterCount = (v.match(/\p{L}/gu) || []).length;
        if (letterCount < 2) return t('validation.stateMinLetters', 'State must contain at least 2 letters');
        return null;
      }
      case 'district': {
        const v = (value || '').trim();
        if (!v) return t('validation.districtRequired', 'District is required');
        if (v.length < 2 || v.length > 100) return t('validation.districtLength', 'District must be between 2 and 100 characters');
        if (/\d/.test(v)) return t('validation.districtNoNumbers', 'District cannot contain numbers');
        if (!/^[\p{L}\s'-.]+$/u.test(v)) return t('validation.districtInvalidChars', 'District contains invalid characters. Only letters, spaces, and hyphens are allowed');
        const letterCount = (v.match(/\p{L}/gu) || []).length;
        if (letterCount < 2) return t('validation.districtMinLetters', 'District must contain at least 2 letters');
        return null;
      }
      case 'landArea': {
        if (currentRole === 'FARMER') {
          const v = (value || '').toString().trim();
          if (!v) return t('validation.landRequired', 'Total farm land area is required for farmers');
          const parsed = parseFloat(v);
          if (isNaN(parsed) || !isFinite(parsed) || parsed <= 0) {
            return t('validation.landInvalid', 'Total farm land area must be a valid positive number greater than 0');
          }
          if (parsed > 10000) return t('validation.landMax', 'Total farm land area cannot exceed 10,000 acres');
        }
        return null;
      }
      case 'irrigation': {
        if (currentRole === 'FARMER' && value) {
          const v = value.trim();
          if (v.length > 0) {
            if (v.length < 2 || v.length > 100) return t('validation.irrigationLength', 'Primary irrigation source must be between 2 and 100 characters');
            if (!/[\p{L}]/u.test(v)) return t('validation.irrigationMustHaveLetters', 'Primary irrigation source must contain valid alphabetic text');
            if (/[<>{};$]/.test(v)) return t('validation.irrigationInvalidChars', 'Primary irrigation source contains invalid characters');
          }
        }
        return null;
      }
      default:
        return null;
    }
  };

  const handleBlur = (field: string, value: any) => {
    setTouched(prev => ({ ...prev, [field]: true }));
    const err = validateField(field, value);
    setFieldErrors(prev => ({ ...prev, [field]: err || '' }));
  };

  const handleFieldChange = (field: string, value: string, setter: (val: string) => void) => {
    setter(value);
    if (error) setError(null);

    if (field === 'password') {
      const nextPasswordErr = touched.password ? validateField('password', value, role, value) : undefined;
      const shouldValidateConfirm = touched.confirmPassword || confirmPassword.length > 0;
      const nextConfirmErr = shouldValidateConfirm
        ? validateField('confirmPassword', confirmPassword, role, value)
        : undefined;

      setFieldErrors((prev) => ({
        ...prev,
        ...(touched.password ? { password: nextPasswordErr || '' } : {}),
        ...(shouldValidateConfirm ? { confirmPassword: nextConfirmErr || '' } : {}),
      }));
      return;
    }

    if (touched[field] || (field === 'confirmPassword' && value.length > 0)) {
      const err = validateField(field, value, role, password);
      setFieldErrors((prev) => ({ ...prev, [field]: err || '' }));
    }
  };

  const handleRoleChange = (newRole: PublicRegistrationRole) => {
    setRole(newRole);
    if (error) setError(null);
    if (newRole !== 'FARMER') {
      setFieldErrors(prev => {
        const next = { ...prev };
        delete next.landArea;
        delete next.irrigation;
        return next;
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // Validate all fields
    const fieldsToValidate = ['fullName', 'phone', 'email', 'password', 'confirmPassword', 'state', 'district'];
    if (role === 'FARMER') {
      fieldsToValidate.push('landArea');
      if (irrigation) fieldsToValidate.push('irrigation');
    }

    const currentValues: Record<string, any> = {
      fullName,
      phone,
      email,
      password,
      confirmPassword,
      state,
      district,
      landArea,
      irrigation,
    };

    const newErrors: Record<string, string> = {};
    const allTouched: Record<string, boolean> = {};

    fieldsToValidate.forEach((f) => {
      allTouched[f] = true;
      const err = validateField(f, currentValues[f], role);
      if (err) newErrors[f] = err;
    });

    setTouched(prev => ({ ...prev, ...allTouched }));
    setFieldErrors(newErrors);

    if (Object.keys(newErrors).length > 0) {
      setError(t('auth.fixErrors', 'Please correct the highlighted validation errors before proceeding.'));
      return;
    }

    setIsLoading(true);

    try {
      const resolvedLang = preferredLanguage || getPrimaryLanguageForState(state.trim());
      setLanguage(resolvedLang, false);

      const res = await register({
        email: email.trim().toLowerCase(),
        password,
        full_name: fullName.trim(),
        phone_number: phone.trim(),
        role,
        preferred_language: resolvedLang,
        state: state.trim(),
        district: district.trim(),
        total_land_area: role === 'FARMER' ? parseFloat(landArea) : undefined,
        irrigation_source: role === 'FARMER' && irrigation.trim() ? irrigation.trim() : undefined,
      });

      const sessionId = typeof res?.session_id === 'string' ? res.session_id.trim() : '';
      if (!sessionId || sessionId === 'undefined' || sessionId === 'null') {
        setError(
          t(
            'auth.missingVerificationSession',
            'Unable to start email verification session. Please ensure the backend server is up to date and try again.'
          )
        );
        return;
      }

      navigate(`/verify-otp?session=${encodeURIComponent(sessionId)}`, {
        state: {
          session_id: sessionId,
          email_masked: res.email_masked,
          email_verified: res.email_verified,
          account_activated: res.account_activated,
          expires_in_seconds: res.expires_in_seconds,
          email_cooldown_seconds: res.email_cooldown_seconds,
          message: res.message,
        },
      });
    } catch (err: any) {
      console.error('Registration failed', err);
      if (err.response?.status === 422 && Array.isArray(err.response?.data?.detail)) {
        const backendErrors: Record<string, string> = {};
        err.response.data.detail.forEach((item: any) => {
          const fieldKey = item.loc?.[item.loc.length - 1];
          const mappedKey = fieldKey === 'full_name' ? 'fullName'
            : fieldKey === 'phone_number' ? 'phone'
            : fieldKey === 'total_land_area' ? 'landArea'
            : fieldKey === 'irrigation_source' ? 'irrigation'
            : fieldKey;
          const cleanMsg = (item.msg || '').replace(/^Value error,\s*/i, '');
          if (mappedKey) {
            backendErrors[mappedKey] = cleanMsg;
          }
        });
        setFieldErrors(prev => ({ ...prev, ...backendErrors }));
        setError(t('auth.fixErrors', 'Please correct the highlighted validation errors.'));
      } else {
        const errorDetail = err.response?.data?.detail;
        setError(typeof errorDetail === 'string' ? errorDetail : t('auth.registrationFailed', 'Registration failed. Please check your details.'));
      }
    } finally {
      setIsLoading(false);
    }
  };

  const getSubmitButtonLabel = () => {
    if (isLoading) return t('auth.creatingAccount', 'Creating Account...');
    if (role === 'FARMER') return t('auth.createFarmerAccount', 'Create Farmer Account');
    if (role === 'CUSTOMER') return t('auth.createBuyerAccount', 'Create Buyer Account');
    return t('auth.createDealerAccount', 'Create Dealer Account');
  };

  return (
    <div className="w-full min-h-[calc(100vh-3rem)] sm:min-h-[calc(100vh-3.5rem)] xl:min-h-[calc(100vh-4rem)] bg-[#F6FAF8] xl:bg-[#F7FAF7] pt-2.5 pb-24 sm:pt-6 md:pt-8 xl:py-10 px-3 sm:px-6 xl:px-8 flex items-start xl:items-center justify-center">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: 'easeOut' }}
        className="w-full max-w-lg sm:max-w-2xl lg:max-w-[780px] xl:max-w-7xl mx-auto bg-white rounded-2xl sm:rounded-3xl shadow-[0_12px_36px_-12px_rgba(6,61,46,0.10)] xl:shadow-xl xl:shadow-slate-900/5 border border-[#E3ECE7] xl:border-slate-200/80 overflow-hidden grid grid-cols-1 xl:grid-cols-12 xl:min-h-[740px]"
      >
        {/* ========================================================= */}
        {/* MOBILE & TABLET COMPACT WELCOME BANNER (< 1280px only)    */}
        {/* ========================================================= */}
        <div className="xl:hidden relative overflow-hidden px-4 py-3.5 sm:px-8 sm:py-6 text-white border-b border-[#063D2E]/10">
          <div
            className="absolute inset-0 bg-cover bg-center bg-no-repeat scale-105"
            style={{ backgroundImage: `url(${loginFarmlandBg})` }}
            aria-hidden="true"
          />
          <div
            className="absolute inset-0 bg-gradient-to-br from-[#063D2E]/95 via-[#074A38]/90 to-[#04281E]/95"
            aria-hidden="true"
          />
          <div
            className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(7,155,112,0.32),transparent_65%)]"
            aria-hidden="true"
          />
          {/* Subtle organic contour rings */}
          <svg
            aria-hidden="true"
            viewBox="0 0 240 120"
            className="pointer-events-none absolute -right-8 -bottom-6 w-52 h-28 text-emerald-300/15"
            fill="none"
          >
            <circle cx="170" cy="70" r="64" stroke="currentColor" strokeWidth="1" />
            <circle cx="170" cy="70" r="44" stroke="currentColor" strokeWidth="1" />
            <circle cx="170" cy="70" r="24" stroke="currentColor" strokeWidth="1" />
          </svg>

          <div className="relative z-10 flex items-center justify-between gap-4">
            <div className="min-w-0 space-y-1.5">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#E9F8F1]/12 border border-emerald-300/25 text-[#E9F8F1] text-[10px] font-bold tracking-wider uppercase backdrop-blur-sm">
                <Sparkles className="w-3 h-3 text-emerald-300 shrink-0" aria-hidden="true" />
                <span>{t('auth.platformSubtitle', 'Smart Farming Platform')}</span>
              </div>
              <h1 className="text-[20px] sm:text-[24px] font-extrabold tracking-tight text-white leading-tight">
                {t('auth.compactHeroHeadline', 'Grow Smarter. Harvest Better.')}
              </h1>
              <p className="text-xs sm:text-[13px] text-[#E9F8F1]/85 font-medium leading-snug">
                {t('auth.compactHeroSubtitle', 'Your smart farming journey starts here.')}
              </p>
            </div>
            <div className="flex w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-br from-[#079B70]/40 to-[#063D2E]/60 border border-emerald-300/30 items-center justify-center shrink-0 text-[#E9F8F1] shadow-inner backdrop-blur-sm">
              <Sprout className="w-5 h-5 sm:w-6 sm:h-6" aria-hidden="true" />
            </div>
          </div>
        </div>

        {/* ========================================================= */}
        {/* LEFT COLUMN: DESKTOP BRAND STORYTELLING (>= 1280px only)  */}
        {/* ========================================================= */}
        <div className="hidden xl:flex xl:col-span-5 relative overflow-hidden flex-col justify-between p-8 sm:p-10 xl:p-12 text-white min-h-[460px] xl:min-h-full">
          {/* Background Farmland Landscape Photography */}
          <div
            className="absolute inset-0 bg-cover bg-center bg-no-repeat transition-transform duration-1000 scale-105"
            style={{ backgroundImage: `url(${loginFarmlandBg})` }}
          />

          {/* Deep Forest-Green Overlays for Pristine Legibility */}
          <div className="absolute inset-0 bg-gradient-to-b from-emerald-950/90 via-emerald-950/80 to-slate-950/95" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(34,197,94,0.22),transparent_70%)]" />

          {/* Content Layer */}
          <div className="relative z-10 flex flex-col justify-between h-full space-y-8">
            {/* Top Brand Identity */}
            <div className="space-y-4">
              <Link to="/" className="inline-flex items-center gap-3 group">
                <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-emerald-600 to-emerald-400 text-white flex items-center justify-center shadow-lg shadow-emerald-950/40 border border-white/20 group-hover:scale-105 transition-transform">
                  <Sprout className="w-6 h-6" />
                </div>
                <div>
                  <span className="text-xl sm:text-2xl font-black tracking-tight text-white flex items-center gap-1">
                    Agri<span className="text-emerald-400">Vision</span>
                  </span>
                  <span className="text-[10px] tracking-wider uppercase font-bold text-emerald-200/80 block -mt-1">
                    {t('auth.platformSubtitle', 'Smart Farming Platform')}
                  </span>
                </div>
              </Link>

              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/25 text-emerald-300 text-[10px] font-bold tracking-widest uppercase backdrop-blur-md">
                <Sparkles className="w-3 h-3 text-emerald-400" />
                {t('auth.heroEyebrow', 'SMART FARMING & DIRECT MARKET PLATFORM')}
              </div>
            </div>

            {/* Central Narrative & Core Value Proposition */}
            <div className="space-y-6 my-auto py-4 xl:py-0">
              <div className="space-y-3">
                <h1 className="text-3xl sm:text-4xl xl:text-[40px] font-black tracking-tight leading-[1.15] text-white">
                  {t('auth.heroHeadline', 'Grow Smarter. Harvest Better. Earn More.')}
                </h1>
                <p className="text-xs sm:text-sm text-emerald-100/85 leading-relaxed max-w-md pt-1">
                  {t('auth.heroBody', 'Connect soil intelligence, crop advisory, mandi pricing, and direct buyer markets in one unified agricultural workspace.')}
                </p>
              </div>

              {/* 3 Core Agricultural Feature Highlights */}
              <div className="space-y-3 pt-1">
                <div className="flex items-start gap-3.5 p-3 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-md hover:bg-white/10 transition-colors">
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-emerald-300 shrink-0 mt-0.5">
                    <Cpu className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs sm:text-sm font-bold text-white">{t('auth.featAiTitle', 'AI-Powered Farming')}</h4>
                    <p className="text-[11px] sm:text-xs text-emerald-200/75">{t('auth.featAiDesc', 'Personalized crop schedules and soil nutrition guidance.')}</p>
                  </div>
                </div>

                <div className="flex items-start gap-3.5 p-3 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-md hover:bg-white/10 transition-colors">
                  <div className="w-9 h-9 rounded-xl bg-teal-500/20 border border-teal-400/30 flex items-center justify-center text-teal-300 shrink-0 mt-0.5">
                    <TrendingUp className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs sm:text-sm font-bold text-white">{t('auth.featMandiTitle', 'Live Mandi Insights')}</h4>
                    <p className="text-[11px] sm:text-xs text-emerald-200/75">{t('auth.featMandiDesc', 'Track regional APMC modal rates and seasonal price shifts.')}</p>
                  </div>
                </div>

                <div className="flex items-start gap-3.5 p-3 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-md hover:bg-white/10 transition-colors">
                  <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-400/30 flex items-center justify-center text-amber-300 shrink-0 mt-0.5">
                    <ShoppingBag className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs sm:text-sm font-bold text-white">{t('auth.featMarketTitle', 'Direct Marketplace')}</h4>
                    <p className="text-[11px] sm:text-xs text-emerald-200/75">{t('auth.featMarketDesc', 'Connect directly with verified buyers and input dealers.')}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Trust Endorsement */}
            <div className="pt-6 border-t border-white/10 flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-emerald-400 shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <p className="text-xs text-emerald-100/90 font-medium">
                {t('auth.heroBottomTagline', 'Built for the next generation of Indian agriculture.')}
              </p>
            </div>
          </div>
        </div>

        {/* ========================================================= */}
        {/* RIGHT COLUMN: REGISTRATION EXPERIENCE (~58% desktop width) */}
        {/* ========================================================= */}
        <div className="register-refined xl:col-span-7 bg-white xl:bg-[#F9FBFA] p-3.5 sm:p-7 md:p-9 xl:p-12 flex flex-col justify-between xl:border-l border-slate-100">
          <div className="space-y-4 sm:space-y-5 xl:space-y-6">
            {/* Header Intro */}
            <div className="space-y-1 xl:space-y-1.5">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-[#079B70] xl:bg-emerald-600 animate-pulse motion-reduce:animate-none" />
                <span className="text-[11px] font-extrabold uppercase tracking-widest text-[#079B70] xl:text-emerald-700">
                  {t('auth.joinBadge', 'JOIN AGRIVISION')}
                </span>
              </div>
              <h2 className="text-xl sm:text-2xl xl:text-3xl font-extrabold text-[#172B25] xl:text-slate-900 tracking-tight">
                {t('auth.registerTitle', 'Create your account')}
              </h2>
              <p className="text-xs sm:text-sm text-[#718078] xl:text-slate-500">
                {t('auth.registerSubtitle', 'Start making smarter farming and business decisions today.')}
              </p>
            </div>

            {/* Account-Type Selection Cards */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-[#172B25] xl:text-slate-700 tracking-wide">
                {t('auth.selectAccountType', 'Select Account Type')}
              </label>
              <div className="grid grid-cols-3 gap-2 sm:gap-3">
                {/* Farmer Option */}
                <button
                  type="button"
                  onClick={() => handleRoleChange('FARMER')}
                  aria-pressed={role === 'FARMER'}
                  className={`relative p-2.5 sm:p-3.5 xl:p-4 min-h-[84px] sm:min-h-[112px] xl:min-h-0 rounded-xl sm:rounded-2xl border flex flex-col items-center justify-center xl:block text-center transition-all duration-200 cursor-pointer active:scale-[0.98] xl:active:scale-100 motion-reduce:transform-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#079B70]/40 xl:focus:ring-2 xl:focus:ring-emerald-600/30 min-w-0 ${
                    role === 'FARMER'
                      ? 'border-[#079B70] bg-[#E9F8F1] ring-1 ring-[#079B70]/25 shadow-sm xl:border-emerald-600 xl:bg-emerald-50/70 xl:ring-2 xl:ring-emerald-600/15'
                      : 'border-[#E3ECE7] bg-white hover:border-[#079B70]/40 hover:bg-[#F6FAF8] text-[#172B25] xl:border-slate-200 xl:hover:border-slate-300 xl:hover:bg-slate-50/70 xl:text-slate-700'
                  }`}
                >
                  {role === 'FARMER' && (
                    <div className="absolute top-1.5 right-1.5 sm:top-2.5 sm:right-2.5 text-[#079B70] xl:text-emerald-600">
                      <CheckCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-emerald-100" aria-hidden="true" />
                    </div>
                  )}
                  <div className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center mx-auto mb-1.5 sm:mb-2 transition-colors ${
                    role === 'FARMER'
                      ? 'bg-[#079B70] text-white shadow-sm shadow-[#063D2E]/15 xl:bg-emerald-600 xl:shadow-emerald-700/20'
                      : 'bg-[#E9F8F1] text-[#063D2E] xl:bg-emerald-50 xl:text-emerald-700'
                  }`}>
                    <Sprout className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
                  </div>
                  <span className={`text-xs sm:text-sm font-bold block truncate max-w-full ${role === 'FARMER' ? 'text-[#063D2E] xl:text-emerald-950 font-extrabold' : 'text-[#172B25] xl:text-slate-800'}`}>
                    <span className="sm:hidden">{t('common.farmer', 'Farmer')}</span>
                    <span className="hidden sm:inline">{t('auth.farmer', 'Farmer')}</span>
                  </span>
                  <span className="hidden sm:block text-[11px] text-[#718078] xl:text-slate-500 mt-0.5 font-medium leading-tight">
                    {t('auth.farmerSub', 'Growers & Producers')}
                  </span>
                </button>

                {/* Buyer / Customer Option */}
                <button
                  type="button"
                  onClick={() => handleRoleChange('CUSTOMER')}
                  aria-pressed={role === 'CUSTOMER'}
                  className={`relative p-2.5 sm:p-3.5 xl:p-4 min-h-[84px] sm:min-h-[112px] xl:min-h-0 rounded-xl sm:rounded-2xl border flex flex-col items-center justify-center xl:block text-center transition-all duration-200 cursor-pointer active:scale-[0.98] xl:active:scale-100 motion-reduce:transform-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#079B70]/40 xl:focus:ring-2 xl:focus:ring-emerald-600/30 min-w-0 ${
                    role === 'CUSTOMER'
                      ? 'border-[#079B70] bg-[#E9F8F1] ring-1 ring-[#079B70]/25 shadow-sm xl:border-emerald-600 xl:bg-emerald-50/70 xl:ring-2 xl:ring-emerald-600/15'
                      : 'border-[#E3ECE7] bg-white hover:border-[#079B70]/40 hover:bg-[#F6FAF8] text-[#172B25] xl:border-slate-200 xl:hover:border-slate-300 xl:hover:bg-slate-50/70 xl:text-slate-700'
                  }`}
                >
                  {role === 'CUSTOMER' && (
                    <div className="absolute top-1.5 right-1.5 sm:top-2.5 sm:right-2.5 text-[#079B70] xl:text-emerald-600">
                      <CheckCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-emerald-100" aria-hidden="true" />
                    </div>
                  )}
                  <div className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center mx-auto mb-1.5 sm:mb-2 transition-colors ${
                    role === 'CUSTOMER'
                      ? 'bg-[#079B70] text-white shadow-sm shadow-[#063D2E]/15 xl:bg-emerald-600 xl:shadow-emerald-700/20'
                      : 'bg-[#E9F8F1] text-[#063D2E] xl:bg-teal-50 xl:text-teal-700'
                  }`}>
                    <ShoppingBag className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
                  </div>
                  <span className={`text-xs sm:text-sm font-bold block truncate max-w-full ${role === 'CUSTOMER' ? 'text-[#063D2E] xl:text-emerald-950 font-extrabold' : 'text-[#172B25] xl:text-slate-800'}`}>
                    <span className="sm:hidden">{t('common.buyer', 'Buyer')}</span>
                    <span className="hidden sm:inline">{t('auth.buyer', 'Buyer / Customer')}</span>
                  </span>
                  <span className="hidden sm:block text-[11px] text-[#718078] xl:text-slate-500 mt-0.5 font-medium leading-tight">
                    {t('auth.buyerSub', 'Direct Farm Produce')}
                  </span>
                </button>

                {/* Dealer / Rental Option */}
                <button
                  type="button"
                  onClick={() => handleRoleChange('SHOPKEEPER')}
                  aria-pressed={role === 'SHOPKEEPER'}
                  className={`relative p-2.5 sm:p-3.5 xl:p-4 min-h-[84px] sm:min-h-[112px] xl:min-h-0 rounded-xl sm:rounded-2xl border flex flex-col items-center justify-center xl:block text-center transition-all duration-200 cursor-pointer active:scale-[0.98] xl:active:scale-100 motion-reduce:transform-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#079B70]/40 xl:focus:ring-2 xl:focus:ring-emerald-600/30 min-w-0 ${
                    role === 'SHOPKEEPER'
                      ? 'border-[#079B70] bg-[#E9F8F1] ring-1 ring-[#079B70]/25 shadow-sm xl:border-emerald-600 xl:bg-emerald-50/70 xl:ring-2 xl:ring-emerald-600/15'
                      : 'border-[#E3ECE7] bg-white hover:border-[#079B70]/40 hover:bg-[#F6FAF8] text-[#172B25] xl:border-slate-200 xl:hover:border-slate-300 xl:hover:bg-slate-50/70 xl:text-slate-700'
                  }`}
                >
                  {role === 'SHOPKEEPER' && (
                    <div className="absolute top-1.5 right-1.5 sm:top-2.5 sm:right-2.5 text-[#079B70] xl:text-emerald-600">
                      <CheckCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-emerald-100" aria-hidden="true" />
                    </div>
                  )}
                  <div className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center mx-auto mb-1.5 sm:mb-2 transition-colors ${
                    role === 'SHOPKEEPER'
                      ? 'bg-[#079B70] text-white shadow-sm shadow-[#063D2E]/15 xl:bg-emerald-600 xl:shadow-emerald-700/20'
                      : 'bg-[#E9F8F1] text-[#063D2E] xl:bg-sky-50 xl:text-sky-700'
                  }`}>
                    <Store className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
                  </div>
                  <span className={`text-xs sm:text-sm font-bold block truncate max-w-full ${role === 'SHOPKEEPER' ? 'text-[#063D2E] xl:text-emerald-950 font-extrabold' : 'text-[#172B25] xl:text-slate-800'}`}>
                    <span className="sm:hidden">{t('common.dealer', 'Dealer')}</span>
                    <span className="hidden sm:inline">{t('auth.dealer', 'Dealer / Rental')}</span>
                  </span>
                  <span className="hidden sm:block text-[11px] text-[#718078] xl:text-slate-500 mt-0.5 font-medium leading-tight">
                    {t('auth.dealerSub', 'Inputs & Machinery')}
                  </span>
                </button>
              </div>
            </div>

            {/* Registration Form with Sectioned Grouping */}
            <form onSubmit={handleSubmit} noValidate className="space-y-4 xl:space-y-5 text-xs sm:text-sm">
              {error && (
                <div role="alert" className="p-3.5 bg-red-50 border border-red-200 rounded-2xl text-xs font-semibold text-red-700 flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-red-600 shrink-0" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              {/* SECTION 1: PERSONAL INFORMATION */}
              <div className="space-y-3 pb-4 xl:pb-0 border-b xl:border-b-0 border-[#E3ECE7]">
                <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#172B25] xl:text-slate-500">
                  <span className="w-5 h-5 xl:w-auto xl:h-auto rounded-md bg-[#E9F8F1] xl:bg-transparent flex items-center justify-center shrink-0">
                    <User className="w-3.5 h-3.5 text-[#079B70] xl:text-emerald-600" aria-hidden="true" />
                  </span>
                  <span>{t('auth.personalInfo', 'Personal Information')}</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-3.5">
                  <Input
                    label={t('auth.fullName', 'Full Name')}
                    icon={User}
                    value={fullName}
                    onChange={(e) => handleFieldChange('fullName', e.target.value, setFullName)}
                    onBlur={() => handleBlur('fullName', fullName)}
                    error={touched.fullName ? fieldErrors.fullName : undefined}
                    placeholder={t('auth.namePlaceholder', 'e.g. Rajesh Kumar')}
                    maxLength={100}
                    required
                  />
                  <Input
                    label={t('auth.phone', 'Phone Number')}
                    type="tel"
                    inputMode="numeric"
                    icon={Phone}
                    value={phone}
                    onChange={(e) => handlePhoneChange(e.target.value)}
                    onBlur={() => handleBlur('phone', phone)}
                    error={touched.phone ? fieldErrors.phone : undefined}
                    placeholder={t('auth.phonePlaceholder', '9876543210')}
                    maxLength={10}
                    required
                  />
                </div>
                <Input
                  label={t('auth.email', 'Email Address')}
                  type="email"
                  icon={Mail}
                  value={email}
                  onChange={(e) => handleFieldChange('email', e.target.value, setEmail)}
                  onBlur={() => handleBlur('email', email)}
                  error={touched.email ? fieldErrors.email : undefined}
                  placeholder={t('auth.emailPlaceholder', 'user@agrivision.com')}
                  required
                />
              </div>

              {/* SECTION 2: ACCOUNT SECURITY */}
              <div className="space-y-3 pt-1 pb-4 xl:pb-0 border-b xl:border-b-0 border-[#E3ECE7]">
                <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#172B25] xl:text-slate-500">
                  <span className="w-5 h-5 xl:w-auto xl:h-auto rounded-md bg-[#E9F8F1] xl:bg-transparent flex items-center justify-center shrink-0">
                    <Key className="w-3.5 h-3.5 text-[#079B70] xl:text-emerald-600" aria-hidden="true" />
                  </span>
                  <span>{t('auth.accountSecurity', 'Account Security')}</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-3.5">
                  <Input
                    label={t('auth.createPassword', 'Create Password')}
                    type={showPassword ? 'text' : 'password'}
                    icon={Key}
                    value={password}
                    onChange={(e) => handleFieldChange('password', e.target.value, setPassword)}
                    onBlur={() => handleBlur('password', password)}
                    error={touched.password ? fieldErrors.password : undefined}
                    rightElement={
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="text-slate-500 hover:text-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 p-1 rounded-lg transition-colors cursor-pointer"
                        aria-pressed={showPassword}
                        aria-label={showPassword ? t('auth.hidePassword', 'Hide password') : t('auth.showPassword', 'Show password')}
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
                      </button>
                    }
                    placeholder="••••••••"
                    required
                  />
                  <Input
                    label={t('auth.confirmPassword', 'Confirm Password')}
                    type={showConfirmPassword ? 'text' : 'password'}
                    icon={Key}
                    value={confirmPassword}
                    onChange={(e) => handleFieldChange('confirmPassword', e.target.value, setConfirmPassword)}
                    onBlur={() => handleBlur('confirmPassword', confirmPassword)}
                    error={touched.confirmPassword ? fieldErrors.confirmPassword : undefined}
                    rightElement={
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        className="text-slate-500 hover:text-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 p-1 rounded-lg transition-colors cursor-pointer"
                        aria-pressed={showConfirmPassword}
                        aria-label={showConfirmPassword ? t('auth.hideConfirmPassword', 'Hide confirm password') : t('auth.showConfirmPassword', 'Show confirm password')}
                      >
                        {showConfirmPassword ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
                      </button>
                    }
                    placeholder="••••••••"
                    required
                  />
                </div>
              </div>

              {/* SECTION 3: LOCATION & FARM DETAILS */}
              <div className="space-y-3 pt-1">
                <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#172B25] xl:text-slate-500">
                  <span className="w-5 h-5 xl:w-auto xl:h-auto rounded-md bg-[#E9F8F1] xl:bg-transparent flex items-center justify-center shrink-0">
                    <MapPin className="w-3.5 h-3.5 text-[#079B70] xl:text-emerald-600" aria-hidden="true" />
                  </span>
                  <span>{role === 'FARMER' ? t('auth.farmLocationDetails', 'Farm & Location Details') : t('auth.locationDetails', 'Location Details')}</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-3.5">
                  <StateSelector
                    label={t('auth.state', 'State')}
                    value={state}
                    onChange={handleStateChange}
                    onBlur={() => handleBlur('state', state)}
                    error={touched.state ? fieldErrors.state : undefined}
                    placeholder="e.g. Maharashtra"
                    required
                  />
                  <Input
                    label={t('auth.district', 'District')}
                    icon={MapPin}
                    value={district}
                    onChange={(e) => handleFieldChange('district', e.target.value, setDistrict)}
                    onBlur={() => handleBlur('district', district)}
                    error={touched.district ? fieldErrors.district : undefined}
                    placeholder={t('auth.districtPlaceholder', 'e.g. Pune')}
                    maxLength={100}
                    required
                  />
                </div>

                <div className="flex flex-col gap-3.5 xl:gap-3">
                  {/* Farmer-Specific Land and Irrigation Inputs */}
                  {role === 'FARMER' && (
                    <div className="order-1 xl:order-2 grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-3.5 p-3.5 sm:p-4 bg-[#E9F8F1]/65 xl:bg-emerald-50/60 border border-[#079B70]/20 xl:border-emerald-100/90 rounded-2xl xl:mt-1">
                      <Input
                        label={t('auth.farmLand', 'Total Farm Land (Acres)')}
                        type="number"
                        step="0.1"
                        min="0.1"
                        max="10000"
                        value={landArea}
                        onChange={(e) => handleFieldChange('landArea', e.target.value, setLandArea)}
                        onBlur={() => handleBlur('landArea', landArea)}
                        error={touched.landArea ? fieldErrors.landArea : undefined}
                        placeholder={t('auth.landPlaceholder', 'e.g. 5.0')}
                        required
                      />
                      <Input
                        label={t('auth.irrigation', 'Primary Irrigation Source')}
                        value={irrigation}
                        onChange={(e) => handleFieldChange('irrigation', e.target.value, setIrrigation)}
                        onBlur={() => handleBlur('irrigation', irrigation)}
                        error={touched.irrigation ? fieldErrors.irrigation : undefined}
                        placeholder={t('auth.irrigationPlaceholder', 'e.g. Borewell / Canal / Drip')}
                        maxLength={100}
                      />
                    </div>
                  )}

                  {/* SECTION 4: PREFERRED LANGUAGE (Section 4 below farm fields on mobile/tablet; preserved above farm box on desktop xl+) */}
                  <div className="order-2 xl:order-1 pt-3 xl:pt-0 border-t xl:border-t-0 border-[#E3ECE7] space-y-2.5">
                    <div className="xl:hidden flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#172B25]">
                      <span className="w-5 h-5 rounded-md bg-[#E9F8F1] flex items-center justify-center shrink-0">
                        <Globe className="w-3.5 h-3.5 text-[#079B70]" aria-hidden="true" />
                      </span>
                      <span>{t('auth.preferredLanguage', 'Preferred Language')}</span>
                    </div>
                    <div className="p-3 sm:p-3.5 bg-[#F6FAF8] xl:bg-slate-50/90 border border-[#E3ECE7] xl:border-slate-200/80 rounded-2xl">
                      <PreferredLanguagePicker
                        stateValue={state}
                        value={preferredLanguage}
                        onChange={(code) => setPreferredLanguage(code)}
                        label={t('auth.preferredLanguage', 'Preferred Language')}
                        hideLabelOnCompact
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Main Submit Button */}
              <button
                type="submit"
                disabled={isLoading}
                className="w-full mt-2 xl:mt-3 min-h-[48px] xl:min-h-0 font-bold py-3.5 px-6 rounded-xl text-white bg-[#079B70] hover:bg-[#067A58] xl:bg-[#15803D] xl:hover:bg-[#14532D] active:scale-[0.985] motion-reduce:transform-none disabled:opacity-70 disabled:pointer-events-none transition-all duration-200 shadow-[0_8px_20px_-6px_rgba(7,155,112,0.45)] xl:shadow-md xl:shadow-emerald-900/10 flex items-center justify-center gap-2 text-sm sm:text-base cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#079B70]/40 xl:focus:ring-emerald-600/40"
              >
                {isLoading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>{t('auth.creatingAccount', 'Creating Account...')}</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="w-5 h-5" aria-hidden="true" />
                    <span>{getSubmitButtonLabel()}</span>
                  </>
                )}
              </button>
            </form>
          </div>

          {/* Footer Area with Trust Badge and Sign-in Link */}
          <div className="pt-4 mt-4 xl:pt-6 xl:mt-6 border-t border-[#E3ECE7] xl:border-slate-100 space-y-2.5 xl:space-y-3">
            <div className="flex items-center justify-center gap-1.5 text-xs text-[#718078] xl:text-slate-500">
              <ShieldCheck className="w-4 h-4 text-[#079B70] xl:text-emerald-600 shrink-0" aria-hidden="true" />
              <span>{t('auth.secureRegistrationFooter', 'Secure registration · Your information stays protected')}</span>
            </div>

            <div className="text-center text-xs text-[#718078] xl:text-slate-500">
              {t('auth.alreadyHaveAccount', 'Already have an account?')}{' '}
              <Link to="/login" className="font-bold text-[#063D2E] hover:text-[#079B70] xl:text-emerald-700 xl:hover:text-emerald-800 hover:underline">
                {t('common.signIn', 'Sign In')}
              </Link>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
