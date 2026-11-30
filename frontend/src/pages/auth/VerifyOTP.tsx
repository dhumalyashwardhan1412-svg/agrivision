import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Loader2,
  Mail,
  RefreshCw,
  ShieldCheck,
  Sprout,
  UserPlus,
} from 'lucide-react';
import {
  authApi,
  RegistrationInitResponse,
  VerificationStatusResponse,
} from '../../services/authApi';

interface OTPInputGridProps {
  idPrefix: string;
  label: string;
  value: string;
  onChange: (nextVal: string) => void;
  disabled?: boolean;
  hasError?: boolean;
}

const OTPInputGrid: React.FC<OTPInputGridProps> = ({
  idPrefix,
  label,
  value,
  onChange,
  disabled = false,
  hasError = false,
}) => {
  const inputsRef = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length: 6 }, (_, idx) => value[idx] || '');

  const focusBox = (index: number) => {
    const clamped = Math.max(0, Math.min(5, index));
    inputsRef.current[clamped]?.focus();
    inputsRef.current[clamped]?.select();
  };

  const handleBoxChange = (index: number, raw: string) => {
    const clean = raw.replace(/\D/g, '');
    if (!clean) {
      const nextDigits = [...digits];
      nextDigits[index] = '';
      onChange(nextDigits.join(''));
      return;
    }

    if (clean.length > 1) {
      const nextDigits = [...digits];
      let cursor = index;
      for (const ch of clean.slice(0, 6 - index)) {
        nextDigits[cursor] = ch;
        cursor += 1;
      }
      onChange(nextDigits.join('').slice(0, 6));
      focusBox(Math.min(5, cursor));
      return;
    }

    const nextDigits = [...digits];
    nextDigits[index] = clean[0];
    onChange(nextDigits.join(''));
    if (index < 5) {
      focusBox(index + 1);
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (digits[index]) {
        const nextDigits = [...digits];
        nextDigits[index] = '';
        onChange(nextDigits.join(''));
      } else if (index > 0) {
        const nextDigits = [...digits];
        nextDigits[index - 1] = '';
        onChange(nextDigits.join(''));
        focusBox(index - 1);
      }
      e.preventDefault();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      focusBox(index - 1);
      e.preventDefault();
    } else if (e.key === 'ArrowRight' && index < 5) {
      focusBox(index + 1);
      e.preventDefault();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    onChange(pasted);
    focusBox(Math.min(5, pasted.length - 1));
  };

  return (
    <div className="flex items-center justify-between gap-1.5 sm:gap-2.5" role="group" aria-label={label}>
      {digits.map((digit, idx) => (
        <input
          key={`${idPrefix}-${idx}`}
          id={`${idPrefix}-${idx}`}
          ref={(el) => {
            inputsRef.current[idx] = el;
          }}
          type="text"
          inputMode="numeric"
          autoComplete={idx === 0 ? 'one-time-code' : 'off'}
          maxLength={6}
          value={digit}
          disabled={disabled}
          aria-label={`${label} digit ${idx + 1}`}
          onChange={(e) => handleBoxChange(idx, e.target.value)}
          onKeyDown={(e) => handleKeyDown(idx, e)}
          onPaste={handlePaste}
          className={`w-10 h-12 sm:w-12 sm:h-14 text-center font-mono text-lg sm:text-xl font-extrabold rounded-xl border bg-white text-slate-900 shadow-2xs transition-all focus:outline-none focus:ring-2 disabled:bg-slate-50 disabled:text-slate-400 disabled:cursor-not-allowed ${
            hasError
              ? 'border-red-400 focus:ring-red-500/20 focus:border-red-500'
              : digit
              ? 'border-emerald-600 focus:ring-emerald-600/25 focus:border-emerald-700 bg-emerald-50/20'
              : 'border-slate-300 focus:ring-emerald-600/25 focus:border-emerald-700'
          }`}
        />
      ))}
    </div>
  );
};

const formatCountdown = (seconds: number) => {
  const safe = Math.max(0, seconds);
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
};

export const VerifyOTP: React.FC = () => {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();

  const initialState = (location.state as Partial<RegistrationInitResponse> | null) ?? null;
  const querySession = (searchParams.get('session') || '').trim();
  const stateSession = typeof initialState?.session_id === 'string' ? initialState.session_id.trim() : '';
  const sanitizeSessionId = (val: string) => (val && val !== 'undefined' && val !== 'null' ? val : '');
  const sessionId = sanitizeSessionId(querySession) || sanitizeSessionId(stateSession);

  const [loadingSession, setLoadingSession] = useState<boolean>(Boolean(sessionId));
  const [sessionUnavailableReason, setSessionUnavailableReason] = useState<string | null>(
    sessionId
      ? null
      : 'Missing or invalid email verification session ID. Please register or sign in.'
  );
  const [sessionCompletedNotice, setSessionCompletedNotice] = useState<string | null>(null);

  const [emailMasked, setEmailMasked] = useState<string>(initialState?.email_masked || '');
  const [emailVerified, setEmailVerified] = useState<boolean>(Boolean(initialState?.email_verified));
  const [justVerifiedSuccess, setJustVerifiedSuccess] = useState<boolean>(false);

  const [emailOtp, setEmailOtp] = useState<string>('');

  const [emailCooldown, setEmailCooldown] = useState<number>(initialState?.email_cooldown_seconds ?? 60);
  const [emailExpires, setEmailExpires] = useState<number>(initialState?.expires_in_seconds ?? 300);

  const [verifyingEmail, setVerifyingEmail] = useState<boolean>(false);
  const [resendingEmail, setResendingEmail] = useState<boolean>(false);

  const [emailError, setEmailError] = useState<string | null>(null);
  const [emailInfo, setEmailInfo] = useState<string | null>(null);

  const applyStatusSnapshot = (statusData: VerificationStatusResponse) => {
    if (statusData.email_masked) setEmailMasked(statusData.email_masked);
    setEmailVerified(Boolean(statusData.email_verified));
    setEmailCooldown(statusData.email_cooldown_seconds ?? 0);
    setEmailExpires(statusData.email_expires_in_seconds ?? 0);
  };

  useEffect(() => {
    if (!sessionId) return;
    let active = true;

    const loadStatus = async () => {
      try {
        const res = await authApi.getVerificationStatus(sessionId);
        if (!active) return;
        applyStatusSnapshot(res);

        if (res.email_verified && res.account_activated) {
          setSessionCompletedNotice(
            'This email verification session is already completed and your account is active.'
          );
        } else if ((res.email_expires_in_seconds ?? 0) <= 0) {
          setEmailError('Your verification OTP has expired. Request a new code below or register again.');
        }
      } catch (err: any) {
        if (!active) return;
        const msg = err.response?.data?.detail;
        setSessionUnavailableReason(
          typeof msg === 'string'
            ? msg
            : 'Verification session not found or has expired. Please register again.'
        );
      } finally {
        if (active) setLoadingSession(false);
      }
    };

    loadStatus();
    return () => {
      active = false;
    };
  }, [sessionId]);

  useEffect(() => {
    const timer = setInterval(() => {
      setEmailCooldown((prev) => (prev > 0 ? prev - 1 : 0));
      setEmailExpires((prev) => {
        if (prev <= 0 || emailVerified) return 0;
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [emailVerified]);

  useEffect(() => {
    if (!justVerifiedSuccess) return;
    const redirectTimer = setTimeout(() => {
      navigate('/login', {
        replace: true,
        state: {
          registrationVerified: true,
          message: 'Email verified successfully. You can now sign in.',
        },
      });
    }, 1800);
    return () => clearTimeout(redirectTimer);
  }, [justVerifiedSuccess, navigate]);

  const handleVerifyEmail = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!sessionId || verifyingEmail || resendingEmail) return;
    if (!/^\d{6}$/.test(emailOtp)) {
      setEmailError('Please enter the 6-digit verification code sent to your email.');
      return;
    }

    setEmailError(null);
    setEmailInfo(null);
    setVerifyingEmail(true);
    try {
      const res = await authApi.verifyEmailOTP(sessionId, emailOtp);
      applyStatusSnapshot(res);
      if (res.account_activated && res.email_verified) {
        setJustVerifiedSuccess(true);
        setEmailInfo('Email Verified Successfully');
      } else {
        setEmailInfo(res.message);
      }
    } catch (err: any) {
      const status = err.response?.status;
      const msg = err.response?.data?.detail;
      if (status === 404 || status === 403) {
        setSessionUnavailableReason(
          typeof msg === 'string'
            ? msg
            : 'This verification session is no longer available. Please sign in or create a new account.'
        );
      } else {
        setEmailError(typeof msg === 'string' ? msg : 'Invalid email OTP. Please try again.');
      }
    } finally {
      setVerifyingEmail(false);
    }
  };

  const handleResendEmail = async () => {
    if (!sessionId || verifyingEmail || resendingEmail || emailCooldown > 0) return;
    setEmailError(null);
    setEmailInfo(null);
    setResendingEmail(true);
    try {
      const res = await authApi.resendEmailOTP(sessionId);
      setEmailOtp('');
      setEmailCooldown(res.cooldown_seconds || 60);
      setEmailExpires(res.expires_in_seconds || 300);
      setEmailInfo(res.message);
    } catch (err: any) {
      const status = err.response?.status;
      const msg = err.response?.data?.detail;
      if (status === 404 || status === 403) {
        setSessionUnavailableReason(
          typeof msg === 'string'
            ? msg
            : 'Verification session unavailable. Please sign in or create a new account.'
        );
      } else {
        setEmailError(typeof msg === 'string' ? msg : 'Failed to resend Email OTP.');
      }
    } finally {
      setResendingEmail(false);
    }
  };

  const isBusy = verifyingEmail || resendingEmail;

  return (
    <div className="w-full min-h-[calc(100vh-4rem)] bg-[#F7FAF7] py-8 sm:py-12 px-4 sm:px-6 lg:px-8 flex items-center justify-center">
      <div className="w-full max-w-2xl space-y-6">
        {/* Top AgriVision Header & Status Banner */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white rounded-3xl border border-slate-200/80 shadow-xl shadow-slate-900/5 overflow-hidden"
        >
          <div className="bg-gradient-to-r from-[#0b3b2a] via-[#14532d] to-[#166534] px-6 sm:px-8 py-6 text-white flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center shrink-0">
                <Sprout className="w-6 h-6 text-[#a3e635]" />
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-widest text-emerald-200">
                  AgriVision Account Security
                </div>
                <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                  Verify Your Email
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2 bg-black/20 border border-white/15 rounded-2xl px-4 py-2 text-xs font-bold shrink-0 self-start sm:self-auto">
              <ShieldCheck className="w-4 h-4 text-[#a3e635]" />
              <span>{emailVerified ? 'Email Verified' : 'Verification Pending'}</span>
            </div>
          </div>

          <div className="px-6 sm:px-8 py-4 bg-emerald-50/40 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
            <p className="text-slate-600">
              We&apos;ve sent a 6-digit verification code to your email address.
            </p>
            <div className="flex items-center gap-2 font-semibold">
              <span className={emailVerified ? 'text-emerald-700' : 'text-amber-700'}>
                Email: {emailVerified ? 'Verified' : 'Pending'}
              </span>
            </div>
          </div>
        </motion.div>

        {/* Loading, Unavailable, Completed, or Active Verification Card */}
        {loadingSession ? (
          <div className="bg-white rounded-3xl border border-slate-200 p-12 flex flex-col items-center justify-center gap-3 text-slate-600 text-sm shadow-sm">
            <Loader2 className="w-7 h-7 animate-spin text-[#166534]" />
            <span>Loading verification session...</span>
          </div>
        ) : sessionUnavailableReason ? (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white rounded-3xl border border-red-200 p-8 text-center space-y-4 shadow-sm"
          >
            <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mx-auto">
              <AlertCircle className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-bold text-slate-900">Verification Session Unavailable</h2>
            <p className="text-sm text-slate-600 max-w-md mx-auto">{sessionUnavailableReason}</p>
            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link
                to="/login"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#166534] text-white text-xs font-bold hover:bg-emerald-800 transition-colors"
              >
                <span>Go to Login</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/register"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-700 text-xs font-bold hover:bg-slate-100 transition-colors"
              >
                <UserPlus className="w-4 h-4" />
                <span>Create New Account</span>
              </Link>
            </div>
          </motion.div>
        ) : sessionCompletedNotice && !justVerifiedSuccess ? (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white rounded-3xl border border-emerald-200 p-8 text-center space-y-4 shadow-sm"
          >
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-bold text-slate-900">Verification Already Completed</h2>
            <p className="text-sm text-slate-600 max-w-md mx-auto">{sessionCompletedNotice}</p>
            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link
                to="/login"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#166534] text-white text-xs font-bold hover:bg-emerald-800 transition-colors"
              >
                <span>Go to Login</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/register"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-700 text-xs font-bold hover:bg-slate-100 transition-colors"
              >
                <UserPlus className="w-4 h-4" />
                <span>Create New Account</span>
              </Link>
            </div>
          </motion.div>
        ) : (
          <>
            {/* Email Verified Success Banner */}
            <AnimatePresence>
              {justVerifiedSuccess && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="rounded-3xl bg-gradient-to-r from-emerald-700 to-green-600 text-white p-6 sm:p-7 shadow-lg shadow-emerald-900/15 flex flex-col sm:flex-row items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
                      <CheckCircle2 className="w-7 h-7 text-[#bbf7d0]" />
                    </div>
                    <div>
                      <h2 className="text-lg font-extrabold tracking-tight">
                        Email Verified Successfully
                      </h2>
                      <p className="text-xs sm:text-sm text-emerald-100 mt-0.5">
                        Your AgriVision account is now active. Redirecting you to sign in...
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      navigate('/login', {
                        replace: true,
                        state: {
                          registrationVerified: true,
                          message: 'Email verified successfully. You can now sign in.',
                        },
                      })
                    }
                    className="px-5 py-2.5 rounded-xl bg-white text-[#0b3b2a] text-xs font-extrabold hover:bg-emerald-50 transition-colors flex items-center gap-2 shrink-0 cursor-pointer"
                  >
                    <span>Go to Login</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Main Email OTP Card */}
            {!justVerifiedSuccess && (
              <motion.form
                onSubmit={handleVerifyEmail}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35 }}
                className="rounded-3xl border bg-white border-slate-200/90 p-6 sm:p-7 flex flex-col justify-between gap-5 shadow-sm shadow-slate-900/5"
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 bg-[#166534]/10 text-[#166534] border border-emerald-200">
                        <Mail className="w-5 h-5" />
                      </div>
                      <div>
                        <h2 className="text-base font-extrabold text-slate-900 tracking-tight">
                          Email Verification
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Enter the 6-digit code from your email inbox
                        </p>
                      </div>
                    </div>

                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 bg-amber-50 text-amber-800 border border-amber-200">
                      <Clock className="w-3.5 h-3.5 text-amber-600" />
                      <span>Pending</span>
                    </span>
                  </div>

                  {/* Masked Email & Expiry Timer */}
                  <div className="rounded-2xl bg-slate-50 border border-slate-200/80 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs text-slate-600">
                      Sent to{' '}
                      <span className="font-bold text-slate-900 font-mono">
                        {emailMasked || 'your registered email'}
                      </span>
                    </div>
                    {emailExpires > 0 ? (
                      <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 bg-amber-100/70 px-2 py-0.5 rounded-md border border-amber-200">
                        <Clock className="w-3 h-3" />
                        <span>Expires {formatCountdown(emailExpires)}</span>
                      </div>
                    ) : (
                      <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-700 bg-red-50 px-2 py-0.5 rounded-md border border-red-200">
                        <Clock className="w-3 h-3" />
                        <span>Code expired</span>
                      </div>
                    )}
                  </div>

                  {/* 6-Digit Email OTP Input Grid */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
                      <span>Enter 6-digit Email OTP</span>
                      <span className="text-slate-400">Paste supported</span>
                    </div>
                    <OTPInputGrid
                      idPrefix="otp-email"
                      label="Email Verification Code"
                      value={emailOtp}
                      onChange={(val) => {
                        setEmailOtp(val);
                        if (emailError) setEmailError(null);
                      }}
                      disabled={isBusy}
                      hasError={Boolean(emailError)}
                    />
                  </div>

                  <AnimatePresence>
                    {emailError && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="overflow-hidden"
                      >
                        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700 flex items-start gap-2">
                          <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                          <span>{emailError}</span>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <AnimatePresence>
                    {emailInfo && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="overflow-hidden"
                      >
                        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-800 flex items-start gap-2">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{emailInfo}</span>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Action Buttons */}
                <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
                  <button
                    type="submit"
                    disabled={isBusy || emailOtp.length !== 6}
                    className="w-full sm:w-auto sm:flex-1 h-11 px-5 rounded-xl bg-[#166534] hover:bg-emerald-800 active:bg-emerald-950 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {verifyingEmail ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Verifying...</span>
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="w-4 h-4" />
                        <span>Verify Email</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleResendEmail}
                    disabled={isBusy || emailCooldown > 0}
                    className="h-11 px-4 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-300 disabled:opacity-50 disabled:cursor-not-allowed text-slate-700 text-xs font-semibold transition-all flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    {resendingEmail ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Sending...</span>
                      </>
                    ) : emailCooldown > 0 ? (
                      <span className="font-mono text-[11px] text-slate-600">
                        Resend in {emailCooldown}s
                      </span>
                    ) : (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 text-emerald-700" />
                        <span>Resend OTP</span>
                      </>
                    )}
                  </button>
                </div>
              </motion.form>
            )}

            <div className="text-center text-xs text-slate-500 flex flex-wrap items-center justify-center gap-3">
              <span>
                Already verified your email?{' '}
                <Link to="/login" className="font-bold text-[#166534] hover:underline">
                  Go to Login
                </Link>
              </span>
              <span className="text-slate-300">&bull;</span>
              <Link to="/register" className="font-semibold text-slate-600 hover:underline">
                Create New Account
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default VerifyOTP;
