import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AnimatePresence,
  motion,
  useAnimation,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'framer-motion';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Loader2,
  Mail,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Sprout,
  UserPlus,
} from 'lucide-react';
import farmlandBg from '../../assets/login-farmland-bg.jpg';
import {
  authApi,
  RegistrationInitResponse,
  VerificationStatusResponse,
} from '../../services/authApi';
import { useLanguage } from '../../context/LanguageContext';

interface OTPInputGridProps {
  idPrefix: string;
  label: string;
  value: string;
  onChange: (nextVal: string) => void;
  disabled?: boolean;
  hasError?: boolean;
  shakeKey?: number;
  reducedMotion?: boolean;
  digitAriaLabel?: (index: number) => string;
}

const SUCCESS_SPARKLES = [
  { x: -56, y: -32, size: 'w-2 h-2', color: 'bg-emerald-300', delay: 0.14 },
  { x: 58, y: -28, size: 'w-1.5 h-1.5', color: 'bg-[#a3e635]', delay: 0.18 },
  { x: -62, y: 20, size: 'w-1.5 h-1.5', color: 'bg-green-300', delay: 0.22 },
  { x: 64, y: 22, size: 'w-2 h-2', color: 'bg-emerald-400', delay: 0.16 },
  { x: -22, y: -62, size: 'w-1.5 h-1.5', color: 'bg-[#C7FF00]', delay: 0.2 },
  { x: 24, y: -58, size: 'w-1.5 h-1.5', color: 'bg-emerald-200', delay: 0.24 },
  { x: 0, y: 60, size: 'w-1.5 h-1.5', color: 'bg-[#a3e635]', delay: 0.26 },
];

const FLOATING_LEAVES = [
  { top: '26%', left: '13%', rotate: -24, scale: 1.0, duration: 9.5, delay: 0.2 },
  { top: '22%', right: '14%', rotate: 32, scale: 0.85, duration: 11, delay: 1.4 },
  { bottom: '24%', left: '19%', rotate: 18, scale: 0.9, duration: 10.5, delay: 0.9 },
];

const AMBIENT_FIREFLIES = [
  { top: '24%', left: '22%', size: 'w-2 h-2', color: 'bg-[#a3e635]/65', duration: 7.5, delay: 0, desktopOnly: false },
  { top: '68%', right: '20%', size: 'w-2 h-2', color: 'bg-emerald-300/60', duration: 9, delay: 1.2, desktopOnly: false },
  { top: '38%', right: '12%', size: 'w-1.5 h-1.5', color: 'bg-[#C7FF00]/55', duration: 8.2, delay: 0.6, desktopOnly: true },
  { bottom: '22%', left: '28%', size: 'w-2.5 h-2.5', color: 'bg-emerald-400/45', duration: 10, delay: 1.9, desktopOnly: true },
];

interface VerificationMedallionProps {
  mode: 'idle' | 'verifying' | 'success' | 'error';
  reducedMotion: boolean;
}

const VerificationMedallion: React.FC<VerificationMedallionProps> = ({
  mode,
  reducedMotion,
}) => {
  const isSuccess = mode === 'success';
  const isVerifying = mode === 'verifying';
  const isError = mode === 'error';

  return (
    <motion.div
      initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.86 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: reducedMotion ? 0.15 : 0.55, delay: reducedMotion ? 0 : 0.18, ease: [0.22, 1, 0.36, 1] }}
      className="relative mx-auto w-24 h-24 sm:w-28 sm:h-28 flex items-center justify-center select-none"
    >
      {/* Expanding Success Halos & Sparkles */}
      {isSuccess && !reducedMotion && (
        <>
          {[0, 1, 2].map((ring) => (
            <motion.div
              key={`success-ring-${ring}`}
              aria-hidden="true"
              initial={{ scale: 0.65, opacity: 0.7 }}
              animate={{ scale: 1.75 + ring * 0.25, opacity: 0 }}
              transition={{ duration: 1.15, delay: ring * 0.14, ease: 'easeOut' }}
              className="pointer-events-none absolute inset-1 rounded-full border border-emerald-300/60 bg-emerald-400/10"
            />
          ))}
          {SUCCESS_SPARKLES.map((p, idx) => (
            <motion.span
              key={`medallion-spark-${idx}`}
              aria-hidden="true"
              initial={{ x: 0, y: 0, scale: 0.3, opacity: 0 }}
              animate={{
                x: p.x,
                y: p.y,
                scale: [0.4, 1.2, 0.4],
                opacity: [0, 1, 0],
              }}
              transition={{ duration: 0.95, delay: p.delay, ease: [0.16, 1, 0.3, 1] }}
              className={`pointer-events-none absolute rounded-full ${p.size} ${p.color}`}
            />
          ))}
        </>
      )}

      {/* Soft Emerald Radial Halo */}
      <motion.div
        aria-hidden="true"
        animate={
          reducedMotion
            ? { opacity: 0.45, scale: 1 }
            : isVerifying
            ? { opacity: [0.45, 0.85, 0.45], scale: [0.95, 1.18, 0.95] }
            : { opacity: [0.32, 0.58, 0.32], scale: [0.96, 1.08, 0.96] }
        }
        transition={{ duration: isVerifying ? 1.5 : 4.2, repeat: Infinity, ease: 'easeInOut' }}
        className={`pointer-events-none absolute inset-1 rounded-full blur-xl ${
          isError ? 'bg-rose-500/35' : 'bg-emerald-400/35'
        }`}
      />

      {/* Tilted Elliptical Orbital Ring 1 */}
      {!reducedMotion && (
        <motion.div
          aria-hidden="true"
          animate={{ rotate: 360 }}
          transition={{ duration: isVerifying ? 2.4 : 11, repeat: Infinity, ease: 'linear' }}
          className="pointer-events-none absolute -inset-2 sm:-inset-3 rounded-full"
          style={{ transform: 'rotateX(64deg) rotateY(-18deg)' }}
        >
          <div
            className={`w-full h-full rounded-full border ${
              isError
                ? 'border-rose-400/45 border-t-rose-200'
                : 'border-emerald-300/35 border-t-[#a3e635] border-r-emerald-200/80'
            }`}
          />
          <span
            className={`absolute -top-1 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full shadow-[0_0_10px_rgba(163,230,53,0.9)] ${
              isError ? 'bg-rose-300' : 'bg-[#a3e635]'
            }`}
          />
        </motion.div>
      )}

      {/* Counter-Rotating Outer Thin Orbital Ring 2 (Desktop & Tablet) */}
      {!reducedMotion && (
        <motion.div
          aria-hidden="true"
          animate={{ rotate: -360 }}
          transition={{ duration: isVerifying ? 3.2 : 16, repeat: Infinity, ease: 'linear' }}
          className="pointer-events-none hidden sm:block absolute -inset-4 rounded-full border border-dashed border-emerald-300/20"
        >
          <span className="absolute bottom-1 right-4 w-1.5 h-1.5 rounded-full bg-emerald-200/80 shadow-[0_0_8px_rgba(110,231,183,0.9)]" />
        </motion.div>
      )}

      {/* Translucent Glass Medallion Sphere */}
      <motion.div
        animate={
          reducedMotion || isVerifying || isSuccess
            ? { y: 0 }
            : { y: [0, -4, 0] }
        }
        transition={{ duration: 3.8, repeat: Infinity, ease: 'easeInOut' }}
        className={`relative w-20 h-20 sm:w-[88px] sm:h-[88px] rounded-full p-[1.5px] backdrop-blur-xl shadow-[0_14px_42px_-8px_rgba(16,185,129,0.65)] ${
          isError
            ? 'bg-gradient-to-b from-rose-300/60 via-rose-500/30 to-rose-950/70'
            : 'bg-gradient-to-b from-emerald-200/65 via-emerald-400/35 to-[#052e16]/85'
        }`}
      >
        <div className="relative w-full h-full rounded-full bg-gradient-to-b from-[#0b4227]/85 via-[#052917]/92 to-[#03190e]/96 flex items-center justify-center overflow-hidden">
          {/* Specular Top Sphere Reflection */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1 inset-x-3 h-5 rounded-full bg-gradient-to-b from-white/25 to-transparent"
          />

          <AnimatePresence mode="wait">
            {isSuccess ? (
              <motion.div
                key="medallion-success"
                initial={reducedMotion ? false : { opacity: 0, scale: 0.7 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.7 }}
                transition={{ type: 'spring', stiffness: 320, damping: 20 }}
                className="relative flex items-center justify-center"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="w-10 h-10 text-[#a3e635] drop-shadow-[0_0_12px_rgba(163,230,53,0.75)]"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <motion.path
                    d="M5 13l4 4L19 7"
                    initial={reducedMotion ? { pathLength: 1 } : { pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{
                      duration: reducedMotion ? 0.1 : 0.48,
                      delay: reducedMotion ? 0 : 0.12,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                  />
                </svg>
              </motion.div>
            ) : isVerifying ? (
              <motion.div
                key="medallion-verifying"
                initial={{ opacity: 0, scale: 0.75 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.75 }}
                transition={{ duration: 0.22 }}
                className="relative flex items-center justify-center"
              >
                <ShieldCheck className="w-9 h-9 text-[#a3e635] drop-shadow-[0_0_14px_rgba(163,230,53,0.7)]" />
              </motion.div>
            ) : (
              <motion.div
                key="medallion-mail"
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                transition={{ duration: 0.22 }}
                className="relative flex items-center justify-center"
              >
                <Mail className="w-8 h-8 sm:w-9 sm:h-9 text-emerald-100 drop-shadow-[0_0_14px_rgba(110,231,183,0.55)]" />
                <Sprout
                  aria-hidden="true"
                  className="absolute -top-2 -left-2 w-3.5 h-3.5 text-[#a3e635]/85"
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Shield Badge Overlay at Bottom-Right */}
        {!isSuccess && (
          <motion.span
            aria-hidden="true"
            animate={
              reducedMotion
                ? { scale: 1 }
                : isVerifying
                ? { scale: [1, 1.15, 1] }
                : { scale: 1 }
            }
            transition={{ duration: 1.2, repeat: Infinity, ease: 'easeInOut' }}
            className={`absolute -bottom-0.5 -right-0.5 w-7 h-7 rounded-full border flex items-center justify-center shadow-lg ${
              isError
                ? 'bg-rose-950 border-rose-300/60 text-rose-200'
                : 'bg-[#052917] border-emerald-300/60 text-[#a3e635] shadow-[0_0_14px_rgba(74,222,128,0.5)]'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
          </motion.span>
        )}
      </motion.div>
    </motion.div>
  );
};

const OTPInputGrid: React.FC<OTPInputGridProps> = ({
  idPrefix,
  label,
  value,
  onChange,
  disabled = false,
  hasError = false,
  shakeKey = 0,
  reducedMotion = false,
  digitAriaLabel,
}) => {
  const inputsRef = useRef<Array<HTMLInputElement | null>>([]);
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);
  const [completionPulseKey, setCompletionPulseKey] = useState<number>(0);
  const wasAllFilledRef = useRef<boolean>(false);
  const shakeControls = useAnimation();

  const digits = Array.from({ length: 6 }, (_, idx) => value[idx] || '');
  const allFilled = value.length === 6;

  useEffect(() => {
    if (allFilled && !wasAllFilledRef.current && !hasError) {
      setCompletionPulseKey((prev) => prev + 1);
    }
    wasAllFilledRef.current = allFilled;
  }, [allFilled, hasError]);

  useEffect(() => {
    if (shakeKey <= 0 || reducedMotion) return;
    shakeControls.start({
      x: [0, -7, 7, -5, 5, -2, 0],
      transition: { duration: 0.42, ease: 'easeOut' },
    });
  }, [shakeKey, reducedMotion, shakeControls]);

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
    <div className="space-y-3.5">
      <motion.div
        animate={shakeControls}
        className="grid grid-cols-6 gap-2 sm:gap-3"
        role="group"
        aria-label={label}
      >
        {digits.map((digit, idx) => {
          const isFocused = focusedIndex === idx;
          const isFilled = Boolean(digit);

          return (
            <motion.div
              key={`${idPrefix}-slot-${idx}`}
              initial={reducedMotion ? false : { opacity: 0, y: 12, scale: 0.92 }}
              animate={{
                opacity: 1,
                y: 0,
                scale: reducedMotion
                  ? 1
                  : isFocused
                  ? 1.06
                  : completionPulseKey > 0 && allFilled && !hasError
                  ? [1, 1.05, 1]
                  : 1,
              }}
              transition={{
                opacity: { duration: 0.34, delay: reducedMotion ? 0 : 0.36 + idx * 0.045 },
                y: { duration: 0.38, delay: reducedMotion ? 0 : 0.36 + idx * 0.045, ease: [0.22, 1, 0.36, 1] },
                scale:
                  completionPulseKey > 0 && allFilled && !hasError && !isFocused
                    ? { duration: 0.36, delay: idx * 0.03, ease: 'easeOut' }
                    : { type: 'spring', stiffness: 420, damping: 26 },
              }}
              className="relative"
            >
              {/* Soft Animated Emerald Focus Aura */}
              {isFocused && !hasError && (
                <motion.div
                  layoutId={reducedMotion ? undefined : 'otp-focus-aura'}
                  aria-hidden="true"
                  className="pointer-events-none absolute -inset-1 rounded-2xl bg-emerald-400/25 blur-md"
                  transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                />
              )}

              <div
                className={`relative h-12 sm:h-14 rounded-xl border transition-all duration-200 overflow-hidden backdrop-blur-md ${
                  hasError
                    ? 'border-rose-400/85 bg-rose-950/35 shadow-[0_0_22px_-4px_rgba(244,63,94,0.5)]'
                    : isFocused
                    ? 'border-emerald-300 bg-emerald-950/60 ring-2 ring-emerald-300/35 shadow-[0_0_26px_-3px_rgba(74,222,128,0.6),inset_0_1px_1px_rgba(255,255,255,0.2)]'
                    : isFilled
                    ? 'border-emerald-300/55 bg-emerald-900/35 shadow-[0_0_16px_-4px_rgba(52,211,153,0.4),inset_0_2px_8px_rgba(0,0,0,0.25)]'
                    : 'border-emerald-100/20 bg-white/[0.05] hover:border-emerald-200/40 shadow-[inset_0_2px_8px_rgba(0,0,0,0.35)]'
                } ${disabled ? 'opacity-55 cursor-not-allowed' : ''}`}
              >
                {/* Thin Animated Light Edge on Active Box */}
                {isFocused && !hasError && !reducedMotion && (
                  <motion.span
                    aria-hidden="true"
                    animate={{ x: ['-100%', '200%'] }}
                    transition={{ duration: 1.8, repeat: Infinity, repeatDelay: 0.9, ease: 'easeInOut' }}
                    className="pointer-events-none absolute top-0 left-0 w-1/2 h-[1.5px] bg-gradient-to-r from-transparent via-[#a3e635] to-transparent"
                  />
                )}

                {/* Native Accessible Input */}
                <input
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
                  aria-label={digitAriaLabel ? digitAriaLabel(idx + 1) : `${label} digit ${idx + 1}`}
                  onFocus={(e) => {
                    setFocusedIndex(idx);
                    e.currentTarget.select();
                  }}
                  onBlur={() => {
                    setFocusedIndex((prev) => (prev === idx ? null : prev));
                  }}
                  onChange={(e) => handleBoxChange(idx, e.target.value)}
                  onKeyDown={(e) => handleKeyDown(idx, e)}
                  onPaste={handlePaste}
                  className="relative z-10 w-full h-full bg-transparent text-center font-mono text-xl sm:text-2xl font-extrabold text-transparent caret-emerald-300 selection:bg-emerald-400/30 focus:outline-none disabled:cursor-not-allowed"
                />

                {/* Visual Animated Digit Layer (Blur -> Sharp + Scale Pop) */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 flex items-center justify-center"
                >
                  {digit ? (
                    <motion.span
                      key={`${idx}-${digit}`}
                      initial={
                        reducedMotion
                          ? { opacity: 1 }
                          : { opacity: 0, scale: 0.65, y: 4, filter: 'blur(4px)' }
                      }
                      animate={{ opacity: 1, scale: 1, y: 0, filter: 'blur(0px)' }}
                      transition={
                        reducedMotion
                          ? { duration: 0.08 }
                          : { type: 'spring', stiffness: 440, damping: 24 }
                      }
                      className={`font-mono text-xl sm:text-2xl font-extrabold tracking-tight ${
                        hasError
                          ? 'text-rose-100'
                          : 'text-white drop-shadow-[0_0_10px_rgba(74,222,128,0.45)]'
                      }`}
                    >
                      {digit}
                    </motion.span>
                  ) : (
                    <span
                      className={`text-sm font-mono font-semibold text-emerald-100/25 transition-opacity duration-150 ${
                        isFocused ? 'opacity-0' : 'opacity-100'
                      }`}
                    >
                      &bull;
                    </span>
                  )}
                </div>

                {/* Focused Empty Bottom Pulse Indicator */}
                {isFocused && !isFilled && !hasError && (
                  <motion.span
                    aria-hidden="true"
                    initial={reducedMotion ? false : { opacity: 0, scaleX: 0.4 }}
                    animate={
                      reducedMotion
                        ? { opacity: 0.9, scaleX: 1 }
                        : { opacity: [0.45, 1, 0.45], scaleX: 1 }
                    }
                    transition={
                      reducedMotion
                        ? { duration: 0.1 }
                        : {
                            opacity: { duration: 1.4, repeat: Infinity, ease: 'easeInOut' },
                            scaleX: { duration: 0.2 },
                          }
                    }
                    className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 w-5 h-0.5 rounded-full bg-emerald-300 shadow-[0_0_8px_rgba(110,231,183,0.9)]"
                  />
                )}
              </div>
            </motion.div>
          );
        })}
      </motion.div>

      {/* Futuristic Six-Segment Progress Indicator */}
      <motion.div
        initial={reducedMotion ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.35, delay: reducedMotion ? 0 : 0.56 }}
        className="grid grid-cols-6 gap-2 sm:gap-3 px-0.5"
        aria-hidden="true"
      >
        {digits.map((digit, idx) => (
          <motion.div
            key={`${idPrefix}-seg-${idx}`}
            animate={
              completionPulseKey > 0 && allFilled && !hasError && !reducedMotion
                ? { scaleY: [1, 1.7, 1], opacity: [0.85, 1, 0.95] }
                : { scaleY: 1, opacity: 1 }
            }
            transition={{ duration: 0.38, delay: idx * 0.03 }}
            className={`h-1 rounded-full transition-all duration-300 ${
              hasError
                ? digit
                  ? 'bg-rose-400/80 shadow-[0_0_8px_rgba(244,63,94,0.45)]'
                  : 'bg-rose-500/20'
                : digit
                ? 'bg-gradient-to-r from-emerald-400 via-green-300 to-[#a3e635] shadow-[0_0_10px_rgba(74,222,128,0.65)]'
                : focusedIndex === idx
                ? 'bg-emerald-300/50'
                : 'bg-white/15'
            }`}
          />
        ))}
      </motion.div>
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
  const { t } = useLanguage();
  const prefersReducedMotion = Boolean(useReducedMotion());

  const initialState = (location.state as Partial<RegistrationInitResponse> | null) ?? null;
  const querySession = (searchParams.get('session') || '').trim();
  const stateSession = typeof initialState?.session_id === 'string' ? initialState.session_id.trim() : '';
  const sanitizeSessionId = (val: string) => (val && val !== 'undefined' && val !== 'null' ? val : '');
  const sessionId = sanitizeSessionId(querySession) || sanitizeSessionId(stateSession);

  const [loadingSession, setLoadingSession] = useState<boolean>(Boolean(sessionId));
  const [sessionUnavailableReason, setSessionUnavailableReason] = useState<string | null>(
    sessionId
      ? null
      : t('auth.sessionUnavailableDesc', 'This verification session is invalid or has expired.')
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
  const [shakeCount, setShakeCount] = useState<number>(0);

  // Subtle Desktop Mouse Parallax (disabled on touch devices & reduced-motion)
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const smoothX = useSpring(pointerX, { stiffness: 120, damping: 24 });
  const smoothY = useSpring(pointerY, { stiffness: 120, damping: 24 });
  const cardX = useTransform(smoothX, [-1, 1], [-5, 5]);
  const cardY = useTransform(smoothY, [-1, 1], [-4, 4]);
  const bgX = useTransform(smoothX, [-1, 1], [8, -8]);
  const bgY = useTransform(smoothY, [-1, 1], [6, -6]);
  const cardShakeControls = useAnimation();
  const [isFinePointer, setIsFinePointer] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(pointer: fine)');
    setIsFinePointer(mq.matches);
    const handler = (ev: MediaQueryListEvent) => setIsFinePointer(ev.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (prefersReducedMotion || !isFinePointer) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    pointerX.set(Math.max(-1, Math.min(1, nx)));
    pointerY.set(Math.max(-1, Math.min(1, ny)));
  };

  const handlePointerLeave = () => {
    pointerX.set(0);
    pointerY.set(0);
  };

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
            t('auth.alreadyVerifiedDesc', 'Your email has already been verified and your account is active.')
          );
        } else if ((res.email_expires_in_seconds ?? 0) <= 0) {
          setEmailError(t('auth.codeExpired', 'Code expired. Request a new verification OTP.'));
        }
      } catch (err: any) {
        if (!active) return;
        const msg = err.response?.data?.detail;
        setSessionUnavailableReason(
          typeof msg === 'string'
            ? msg
            : t('auth.sessionUnavailableDesc', 'This verification session is invalid or has expired.')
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
    window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
  }, [prefersReducedMotion, justVerifiedSuccess]);

  useEffect(() => {
    if (!justVerifiedSuccess) return;
    const redirectTimer = setTimeout(() => {
      navigate('/login', {
        replace: true,
        state: {
          registrationVerified: true,
          message: t('auth.emailVerifiedSuccess', 'Email Verified Successfully'),
        },
      });
    }, 1800);
    return () => clearTimeout(redirectTimer);
  }, [justVerifiedSuccess, navigate]);

  const triggerErrorFeedback = () => {
    setShakeCount((prev) => prev + 1);
    if (!prefersReducedMotion) {
      cardShakeControls.start({
        x: [0, -4, 4, -2.5, 2.5, 0],
        transition: { duration: 0.36, ease: 'easeOut' },
      });
    }
  };

  const handleVerifyEmail = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!sessionId || verifyingEmail || resendingEmail) return;
    if (isExpired) {
      setEmailError(t('auth.codeExpired', 'Code expired. Request a new verification OTP.'));
      triggerErrorFeedback();
      return;
    }
    if (!/^\d{6}$/.test(emailOtp)) {
      setEmailError(t('auth.otpIncompleteError', 'Please enter the complete 6-digit email verification code.'));
      triggerErrorFeedback();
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
        setEmailInfo(t('auth.emailVerifiedSuccess', 'Email Verified Successfully'));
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
            : t('auth.sessionUnavailableDesc', 'This verification session is invalid or has expired.')
        );
      } else {
        setEmailError(typeof msg === 'string' ? msg : t('auth.otpIncompleteError', 'Please enter the complete 6-digit email verification code.'));
        triggerErrorFeedback();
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
            : t('auth.sessionUnavailableDesc', 'This verification session is invalid or has expired.')
        );
      } else {
        setEmailError(typeof msg === 'string' ? msg : t('common.somethingWentWrong', 'Something went wrong'));
        triggerErrorFeedback();
      }
    } finally {
      setResendingEmail(false);
    }
  };

  const isBusy = verifyingEmail || resendingEmail;
  const isExpired = !loadingSession && !emailVerified && emailExpires <= 0;
  const canSubmit = !isBusy && !isExpired && emailOtp.length === 6;
  const isExpiringSoon = emailExpires > 0 && emailExpires <= 60;

  return (
    <div
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="relative w-full min-h-[calc(100vh-4rem)] overflow-hidden bg-[#021409] text-white pt-16 pb-24 sm:pt-20 sm:pb-14 px-4 sm:px-6 flex items-center justify-center"
    >
      {/* LAYER 1: Vivid Lush Agricultural Farmland with Ultra-Slow Drift & Depth */}
      <motion.div
        aria-hidden="true"
        style={!prefersReducedMotion && isFinePointer ? { x: bgX, y: bgY } : undefined}
        className="pointer-events-none absolute -inset-4 will-change-transform"
      >
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, scale: 1.06 }}
          animate={
            prefersReducedMotion
              ? { opacity: 0.78, scale: 1.01 }
              : { opacity: 0.78, scale: [1.04, 1.01, 1.04] }
          }
          transition={{
            opacity: { duration: prefersReducedMotion ? 0.2 : 1.2, ease: [0.16, 1, 0.3, 1] },
            scale: { duration: 24, repeat: Infinity, ease: 'easeInOut' },
          }}
          className="w-full h-full bg-cover bg-center bg-no-repeat"
          style={{
            backgroundImage: `url(${farmlandBg})`,
            filter: 'brightness(0.72) contrast(1.08) saturate(1.18)',
          }}
        />
      </motion.div>

      {/* LAYER 2: Cinematic Deep-Emerald Twilight Sky, Tech Grid & Horizon Fog */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(2,22,11,0.92)_0%,rgba(4,40,20,0.52)_42%,rgba(3,28,14,0.45)_68%,rgba(2,18,8,0.88)_100%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_46%,rgba(34,197,94,0.18)_0%,rgba(5,46,22,0.32)_46%,rgba(1,14,7,0.88)_100%)]"
      />

      {/* Futuristic Agricultural Telemetry / Constellation Grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(74,222,128,0.07)_1px,transparent_1px),linear-gradient(to_bottom,rgba(74,222,128,0.07)_1px,transparent_1px)] bg-[size:3.5rem_3.5rem] [mask-image:radial-gradient(ellipse_75%_60%_at_50%_42%,#000_55%,transparent_100%)]"
      />

      {/* Subtle Upper Sky Constellation Nodes (Desktop) */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1200 420"
        className="pointer-events-none hidden md:block absolute top-0 inset-x-0 w-full h-[380px] opacity-30"
        preserveAspectRatio="xMidYMid slice"
      >
        <g stroke="rgba(74,222,128,0.32)" strokeWidth="0.8" fill="none">
          <path d="M120 90 L260 140 L390 85 L520 155" />
          <path d="M740 120 L890 70 L1030 145 L1140 95" />
          <path d="M890 70 L940 190 L1030 145" />
        </g>
        <g fill="rgba(163,230,53,0.75)">
          <circle cx="120" cy="90" r="2.2" />
          <circle cx="260" cy="140" r="2" />
          <circle cx="390" cy="85" r="2.5" />
          <circle cx="890" cy="70" r="2.4" />
          <circle cx="1030" cy="145" r="2" />
        </g>
      </svg>

      {/* Ambient Atmospheric Emerald Glow Behind Card */}
      <motion.div
        aria-hidden="true"
        initial={prefersReducedMotion ? false : { opacity: 0 }}
        animate={
          prefersReducedMotion
            ? { opacity: 0.35 }
            : { opacity: [0.28, 0.48, 0.28], scale: [0.96, 1.05, 0.96] }
        }
        transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[34rem] h-[34rem] max-w-[94vw] rounded-full bg-emerald-400/20 blur-3xl will-change-transform"
      />

      {/* LAYER 3: Floating Leaves & Ambient Firefly Particles */}
      {!prefersReducedMotion && (
        <>
          {FLOATING_LEAVES.map((leaf, idx) => (
            <motion.svg
              key={`leaf-${idx}`}
              aria-hidden="true"
              viewBox="0 0 24 24"
              style={{
                top: leaf.top,
                bottom: leaf.bottom,
                left: leaf.left,
                right: leaf.right,
              }}
              initial={{ opacity: 0 }}
              animate={{
                opacity: [0.22, 0.5, 0.22],
                y: [-8, 10, -8],
                x: [-4, 5, -4],
                rotate: [leaf.rotate, leaf.rotate + 10, leaf.rotate],
              }}
              transition={{
                duration: leaf.duration,
                repeat: Infinity,
                ease: 'easeInOut',
                delay: leaf.delay,
              }}
              className="pointer-events-none hidden sm:block absolute w-7 h-7 text-[#65a30d] drop-shadow-[0_4px_12px_rgba(34,197,94,0.35)] will-change-transform"
              fill="currentColor"
            >
              <path d="M17 8C8 10 5.9 16.17 3.82 21.34L5.71 22l1-2.3A4.49 4.49 0 0 0 8 20C19 20 22 3 22 3c-1 2-8 2.25-13 3.25S2 11.5 2 13.5s1.75 3.75 1.75 3.75C7 8 17 8 17 8Z" />
            </motion.svg>
          ))}

          {AMBIENT_FIREFLIES.map((firefly, index) => (
            <motion.div
              key={`firefly-${index}`}
              aria-hidden="true"
              animate={{ y: [-7, 9, -7], opacity: [0.25, 0.72, 0.25] }}
              transition={{
                duration: firefly.duration,
                repeat: Infinity,
                ease: 'easeInOut',
                delay: firefly.delay,
              }}
              style={{
                top: firefly.top,
                bottom: firefly.bottom,
                left: firefly.left,
                right: firefly.right,
              }}
              className={`pointer-events-none absolute rounded-full ${firefly.size} ${firefly.color} shadow-[0_0_12px_rgba(163,230,53,0.75)] will-change-transform ${
                firefly.desktopOnly ? 'hidden sm:block' : ''
              }`}
            />
          ))}
        </>
      )}

      {/* LAYER 4: Floating Translucent Glass Stage with Gentle Desktop Mouse Parallax */}
      <motion.div
        style={!prefersReducedMotion && isFinePointer ? { x: cardX, y: cardY } : undefined}
        className="relative z-10 w-full max-w-[490px] mt-6 sm:mt-8 space-y-5 will-change-transform"
      >
        <AnimatePresence mode="wait">
          {loadingSession ? (
            <motion.div
              key="otp-loading"
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.96, filter: 'blur(6px)' }}
              animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
              exit={{ opacity: 0, scale: 0.98 }}
              transition={{ duration: 0.35 }}
              className="relative rounded-[30px] bg-gradient-to-b from-[#07331d]/65 via-[#042313]/72 to-[#03190e]/80 backdrop-blur-2xl border border-emerald-200/25 p-10 sm:p-12 shadow-[0_32px_90px_-18px_rgba(0,0,0,0.8),0_0_54px_-12px_rgba(34,197,94,0.28)] flex flex-col items-center justify-center gap-4 text-center"
            >
              <div className="w-16 h-16 rounded-full bg-emerald-400/15 border border-emerald-300/35 flex items-center justify-center shadow-[0_0_24px_rgba(52,211,153,0.35)]">
                <Loader2 className="w-7 h-7 animate-spin text-[#a3e635]" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-bold text-white">{t('auth.preparingVerification', 'Preparing Secure Verification')}</p>
                <p className="text-xs text-emerald-100/70">{t('auth.loadingSession', 'Loading verification session...')}</p>
              </div>
            </motion.div>
          ) : sessionUnavailableReason ? (
            <motion.div
              key="otp-unavailable"
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.96, filter: 'blur(6px)' }}
              animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
              className="relative rounded-[30px] bg-gradient-to-b from-[#07331d]/65 via-[#042313]/75 to-[#03190e]/82 backdrop-blur-2xl border border-rose-300/30 p-7 sm:p-9 text-center space-y-5 shadow-[0_32px_90px_-18px_rgba(0,0,0,0.82)]"
            >
              <div className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-rose-300/50 to-transparent" />
              <div className="w-16 h-16 rounded-full bg-rose-500/15 border border-rose-400/35 text-rose-300 flex items-center justify-center mx-auto shadow-[0_0_28px_-4px_rgba(244,63,94,0.45)]">
                <AlertCircle className="w-8 h-8" />
              </div>
              <div className="space-y-2">
                <h2 className="text-xl font-extrabold text-white tracking-tight">
                  {t('auth.sessionUnavailable', 'Verification Session Unavailable')}
                </h2>
                <p className="text-xs sm:text-sm text-emerald-100/75 leading-relaxed max-w-sm mx-auto">
                  {sessionUnavailableReason}
                </p>
              </div>
              <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
                <Link
                  to="/login"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-gradient-to-r from-emerald-500 via-green-400 to-[#84cc16] text-[#032011] text-xs font-extrabold hover:brightness-105 transition-all shadow-[0_12px_30px_-8px_rgba(34,197,94,0.55)]"
                >
                  <span>{t('auth.goToLogin', 'Go to Login')}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/register"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-white/[0.06] border border-emerald-200/25 text-emerald-100 text-xs font-bold hover:bg-emerald-950/60 transition-colors"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>{t('auth.createNewAccount', 'Create New Account')}</span>
                </Link>
              </div>
            </motion.div>
          ) : sessionCompletedNotice && !justVerifiedSuccess ? (
            <motion.div
              key="otp-completed"
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.96, filter: 'blur(6px)' }}
              animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
              className="relative rounded-[30px] bg-gradient-to-b from-[#07331d]/65 via-[#042313]/75 to-[#03190e]/82 backdrop-blur-2xl border border-emerald-300/35 p-7 sm:p-9 text-center space-y-5 shadow-[0_32px_90px_-18px_rgba(0,0,0,0.82),0_0_54px_-12px_rgba(34,197,94,0.3)]"
            >
              <div className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-emerald-300/55 to-transparent" />
              <div className="w-16 h-16 rounded-full bg-emerald-500/15 border border-emerald-300/40 text-[#a3e635] flex items-center justify-center mx-auto shadow-[0_0_28px_-4px_rgba(34,197,94,0.5)]">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div className="space-y-2">
                <h2 className="text-xl font-extrabold text-white tracking-tight">
                  {t('auth.alreadyVerified', 'Verification Already Completed')}
                </h2>
                <p className="text-xs sm:text-sm text-emerald-100/75 leading-relaxed max-w-sm mx-auto">
                  {sessionCompletedNotice}
                </p>
              </div>
              <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
                <Link
                  to="/login"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-gradient-to-r from-emerald-500 via-green-400 to-[#84cc16] text-[#032011] text-xs font-extrabold hover:brightness-105 transition-all shadow-[0_12px_30px_-8px_rgba(34,197,94,0.55)]"
                >
                  <span>{t('auth.goToLogin', 'Go to Login')}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/register"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-white/[0.06] border border-emerald-200/25 text-emerald-100 text-xs font-bold hover:bg-emerald-950/60 transition-colors"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>{t('auth.createNewAccount', 'Create New Account')}</span>
                </Link>
              </div>
            </motion.div>
          ) : justVerifiedSuccess ? (
            /* CINEMATIC SUCCESS TRANSITION */
            <motion.div
              key="otp-success"
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              className="relative rounded-[30px] bg-gradient-to-b from-[#073a21]/72 via-[#042816]/80 to-[#031c0f]/86 backdrop-blur-2xl border border-emerald-300/40 px-6 pb-8 pt-4 sm:px-9 sm:pb-10 text-center space-y-5 shadow-[0_32px_95px_-16px_rgba(0,0,0,0.85),0_0_72px_-12px_rgba(34,197,94,0.48)]"
            >
              <div className="pointer-events-none absolute inset-x-10 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-[#a3e635]/75 to-transparent" />

              {/* Overlapping Verified Medallion */}
              <div className="-mt-14 sm:-mt-16">
                <VerificationMedallion mode="success" reducedMotion={prefersReducedMotion} />
              </div>

              <motion.div
                initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: prefersReducedMotion ? 0 : 0.22, duration: 0.38 }}
                className="space-y-2.5"
              >
                <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-emerald-400/15 border border-emerald-300/35 text-[11px] font-bold uppercase tracking-wider text-emerald-100">
                  <Sparkles className="w-3.5 h-3.5 text-[#a3e635]" />
                  <span>{t('auth.accountActivated', 'Account Activated')}</span>
                </div>
                <h2 className="text-2xl sm:text-[26px] font-extrabold tracking-tight text-white drop-shadow-[0_2px_14px_rgba(74,222,128,0.3)]">
                  {t('auth.emailVerifiedSuccess', 'Email Verified Successfully')}
                </h2>
                <p className="text-xs sm:text-sm text-emerald-100/80 max-w-sm mx-auto leading-relaxed">
                  {t('auth.emailVerifiedDesc', 'Your account is now active. You can sign in and access your AgriVision workspace.')}
                </p>
              </motion.div>

              <div className="space-y-4 pt-1">
                {!prefersReducedMotion && (
                  <div className="h-1 w-48 mx-auto rounded-full bg-black/40 overflow-hidden border border-emerald-300/20">
                    <motion.div
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={{ duration: 1.75, ease: 'linear' }}
                      style={{ transformOrigin: 'left' }}
                      className="h-full bg-gradient-to-r from-emerald-400 via-green-300 to-[#a3e635]"
                    />
                  </div>
                )}

                <motion.button
                  type="button"
                  whileHover={!prefersReducedMotion ? { y: -1.5 } : undefined}
                  whileTap={!prefersReducedMotion ? { scale: 0.97 } : undefined}
                  onClick={() =>
                    navigate('/login', {
                      replace: true,
                      state: {
                        registrationVerified: true,
                        message: t('auth.emailVerifiedSuccess', 'Email Verified Successfully'),
                      },
                    })
                  }
                  className="inline-flex items-center justify-center gap-2 px-7 py-3 rounded-full bg-gradient-to-r from-emerald-400 via-green-400 to-[#a3e635] text-[#032011] text-xs sm:text-[13px] font-extrabold hover:brightness-105 transition-all shadow-[0_14px_34px_-8px_rgba(74,222,128,0.7)] cursor-pointer"
                >
                  <span>{t('auth.goToLogin', 'Go to Login')}</span>
                  <ArrowRight className="w-4 h-4" />
                </motion.button>
              </div>
            </motion.div>
          ) : (
            /* PRIMARY FLOATING TRANSLUCENT GLASS OTP CARD */
            <motion.form
              key="otp-form"
              onSubmit={handleVerifyEmail}
              initial={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, y: 24, scale: 0.96, filter: 'blur(9px)' }
              }
              animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: -10 }}
              transition={{ duration: prefersReducedMotion ? 0.15 : 0.6, ease: [0.22, 1, 0.36, 1] }}
              className="relative"
            >
              <motion.div
                animate={cardShakeControls}
                className={`relative rounded-[30px] bg-gradient-to-b from-[#07361e]/60 via-[#042414]/68 to-[#03190d]/76 backdrop-blur-2xl px-5 pb-7 pt-3 sm:px-9 sm:pb-8 border transition-colors duration-300 shadow-[0_34px_95px_-18px_rgba(0,0,0,0.82),0_0_64px_-14px_rgba(34,197,94,0.3),inset_0_1px_1px_rgba(255,255,255,0.22)] space-y-5 ${
                  emailError ? 'border-rose-400/55 shadow-[0_34px_95px_-18px_rgba(0,0,0,0.82),0_0_54px_-12px_rgba(244,63,94,0.32)]' : 'border-emerald-200/28'
                }`}
              >
                {/* Internal Glass Specular & Top Edge Light Reflection */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-10 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-emerald-200/65 to-transparent"
                />
                {!prefersReducedMotion && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 h-6 overflow-hidden rounded-t-[30px]"
                  >
                    <motion.div
                      animate={{ x: ['-40%', '140%'] }}
                      transition={{ duration: 3.4, repeat: Infinity, repeatDelay: 4.5, ease: 'easeInOut' }}
                      className="w-1/3 h-[1.5px] bg-gradient-to-r from-transparent via-[#a3e635]/85 to-transparent blur-[0.5px]"
                    />
                  </div>
                )}

                {/* Overlapping Floating Verification Medallion */}
                <div className="-mt-14 sm:-mt-16">
                  <VerificationMedallion
                    mode={verifyingEmail ? 'verifying' : emailError ? 'error' : 'idle'}
                    reducedMotion={prefersReducedMotion}
                  />
                </div>

                {/* Staggered Heading, Subtitle & Masked Email */}
                <div className="text-center space-y-2">
                  <motion.h1
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, delay: prefersReducedMotion ? 0 : 0.24 }}
                    className="text-2xl sm:text-[28px] font-extrabold tracking-tight text-white drop-shadow-[0_2px_16px_rgba(74,222,128,0.25)]"
                  >
                    {t('auth.verifyEmailTitle', 'Verify Your Email')}
                  </motion.h1>

                  <motion.p
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.38, delay: prefersReducedMotion ? 0 : 0.29 }}
                    className="text-xs sm:text-sm text-emerald-100/80 max-w-xs mx-auto leading-relaxed"
                  >
                    {t('auth.verifyEmailSubtitle', 'Enter the 6-digit verification code sent to {email}.', { email: emailMasked || t('auth.email', 'Email Address') })}
                  </motion.p>

                  <motion.div
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.36, delay: prefersReducedMotion ? 0 : 0.33 }}
                    className="pt-0.5"
                  >
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/25 border border-emerald-300/20 font-mono text-xs sm:text-[13px] font-bold text-white shadow-inner">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#a3e635]" aria-hidden="true" />
                      <span>{emailMasked || 'your registered email'}</span>
                    </span>
                  </motion.div>
                </div>

                {/* 6-Digit Glass OTP Boxes + Futuristic Progress Indicator */}
                <div className="pt-1">
                  <OTPInputGrid
                    idPrefix="otp-email"
                    label={t('auth.otpAriaGroup', 'Email Verification Code')}
                    digitAriaLabel={(index) => t('auth.otpDigitAria', 'Email Verification Code digit {index}', { index })}
                    value={emailOtp}
                    onChange={(val) => {
                      setEmailOtp(val);
                      if (emailError) setEmailError(null);
                    }}
                    disabled={isBusy}
                    hasError={Boolean(emailError)}
                    shakeKey={shakeCount}
                    reducedMotion={prefersReducedMotion}
                  />
                </div>

                {/* Centered Elegant Expiry Timer */}
                <motion.div
                  initial={prefersReducedMotion ? false : { opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.36, delay: prefersReducedMotion ? 0 : 0.58 }}
                  className="flex justify-center"
                >
                  {emailExpires > 0 ? (
                    <div
                      className={`inline-flex items-center gap-1.5 text-xs font-medium transition-colors duration-300 ${
                        isExpiringSoon ? 'text-amber-200' : 'text-emerald-100/80'
                      }`}
                    >
                      <Clock
                        className={`w-3.5 h-3.5 ${
                          isExpiringSoon ? 'text-amber-300' : 'text-emerald-300'
                        }`}
                      />
                      <span>
                        {t('auth.otpExpiresIn', 'OTP expires in {time}', { time: formatCountdown(emailExpires) })}
                      </span>
                    </div>
                  ) : (
                    <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-200 bg-rose-500/15 px-3 py-1 rounded-full border border-rose-400/35">
                      <Clock className="w-3.5 h-3.5 text-rose-300" />
                      <span>{t('auth.codeExpired', 'Code expired. Request a new verification OTP.')}</span>
                    </div>
                  )}
                </motion.div>

                {/* Error & Info Banners */}
                <AnimatePresence>
                  {emailError && (
                    <motion.div
                      initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0, y: -4 }}
                      animate={{ opacity: 1, height: 'auto', y: 0 }}
                      exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                      transition={{ duration: 0.24 }}
                      className="overflow-hidden"
                    >
                      <div
                        role="alert"
                        className="p-3 rounded-2xl bg-rose-500/18 border border-rose-400/40 text-xs font-medium text-rose-100 flex items-start gap-2.5 backdrop-blur-md"
                      >
                        <AlertCircle className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
                        <span>{emailError}</span>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                <AnimatePresence>
                  {emailInfo && (
                    <motion.div
                      initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0, y: -4 }}
                      animate={{ opacity: 1, height: 'auto', y: 0 }}
                      exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                      transition={{ duration: 0.24 }}
                      className="overflow-hidden"
                    >
                      <div className="p-3 rounded-2xl bg-emerald-500/18 border border-emerald-300/40 text-xs font-medium text-emerald-100 flex items-start gap-2.5 backdrop-blur-md">
                        <CheckCircle2 className="w-4 h-4 text-[#a3e635] shrink-0 mt-0.5" />
                        <span>{emailInfo}</span>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Pill Action Controls (Verify Appears Last) */}
                <motion.div
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.42, delay: prefersReducedMotion ? 0 : 0.64 }}
                  className="pt-1 flex flex-col items-center gap-3.5"
                >
                  <motion.button
                    type="submit"
                    disabled={!canSubmit}
                    whileHover={canSubmit && !prefersReducedMotion ? { y: -2 } : undefined}
                    whileTap={canSubmit && !prefersReducedMotion ? { scale: 0.97 } : undefined}
                    className={`group relative overflow-hidden w-full max-w-[330px] h-12 px-6 rounded-full text-xs sm:text-sm font-extrabold tracking-wide transition-all flex items-center justify-center gap-2 ${
                      canSubmit
                        ? 'bg-gradient-to-r from-emerald-500 via-green-400 to-[#84cc16] text-[#02200e] border border-emerald-200/50 shadow-[0_0_32px_rgba(74,222,128,0.55),inset_0_1px_1px_rgba(255,255,255,0.6)] hover:shadow-[0_0_42px_rgba(163,230,53,0.75)] cursor-pointer'
                        : 'bg-emerald-950/65 border border-emerald-300/20 text-emerald-100/45 cursor-not-allowed'
                    }`}
                  >
                    {/* Moving Light Reflection on Hover */}
                    {canSubmit && !prefersReducedMotion && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-y-0 -left-1/3 w-1/3 bg-gradient-to-r from-transparent via-white/55 to-transparent skew-x-[-22deg] group-hover:translate-x-[420%] transition-transform duration-700 ease-out"
                      />
                    )}

                    <AnimatePresence mode="wait" initial={false}>
                      {verifyingEmail ? (
                        <motion.span
                          key="btn-verifying"
                          initial={{ opacity: 0, y: 4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -4 }}
                          transition={{ duration: 0.16 }}
                          className="relative z-10 inline-flex items-center gap-2"
                        >
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>{t('auth.verifyingBtn', 'Verifying...')}</span>
                        </motion.span>
                      ) : (
                        <motion.span
                          key="btn-verify"
                          initial={{ opacity: 0, y: 4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -4 }}
                          transition={{ duration: 0.16 }}
                          className="relative z-10 inline-flex items-center gap-2"
                        >
                          <ShieldCheck className="w-4 h-4" />
                          <span>{t('auth.verifyEmailBtn', 'Verify Email')}</span>
                          <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                        </motion.span>
                      )}
                    </AnimatePresence>
                  </motion.button>

                  <button
                    type="button"
                    onClick={handleResendEmail}
                    disabled={isBusy || emailCooldown > 0}
                    className="group inline-flex items-center justify-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold transition-all disabled:opacity-55 disabled:cursor-not-allowed text-emerald-100/85 hover:text-white hover:bg-emerald-400/10 hover:shadow-[0_0_20px_rgba(52,211,153,0.28)] cursor-pointer"
                  >
                    {resendingEmail ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#a3e635]" />
                        <span>{t('auth.sendingOtp', 'Sending...')}</span>
                      </>
                    ) : emailCooldown > 0 ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 text-emerald-300/60" />
                        <span className="font-mono text-[11px] text-emerald-100/75">
                          {t('auth.resendIn', 'Resend in {seconds}s', { seconds: emailCooldown })}
                        </span>
                      </>
                    ) : (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 text-[#a3e635] transition-transform duration-300 group-hover:rotate-180" />
                        <span>{t('auth.resendOtp', 'Resend OTP')}</span>
                      </>
                    )}
                  </button>
                </motion.div>
              </motion.div>
            </motion.form>
          )}
        </AnimatePresence>

        {/* Subtle Footer Links (shown only on active OTP form to prevent duplicate links on recovery states) */}
        {!loadingSession &&
          !sessionUnavailableReason &&
          !(sessionCompletedNotice && !justVerifiedSuccess) &&
          !justVerifiedSuccess && (
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.4, delay: prefersReducedMotion ? 0 : 0.7 }}
              className="text-center text-xs text-emerald-100/75 flex flex-wrap items-center justify-center gap-3 drop-shadow"
            >
              <span>
                {t('auth.alreadyVerifiedPrompt', 'Already verified your email?')}{' '}
                <Link to="/login" className="font-bold text-emerald-300 hover:text-[#a3e635] transition-colors">
                  {t('auth.goToLogin', 'Go to Login')}
                </Link>
              </span>
              <span className="text-emerald-400/40">&bull;</span>
              <Link to="/register" className="font-semibold text-emerald-100/85 hover:text-white transition-colors">
                {t('auth.createNewAccount', 'Create New Account')}
              </Link>
            </motion.div>
          )}
      </motion.div>
    </div>
  );
};

export default VerifyOTP;
