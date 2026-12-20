import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X, LucideIcon } from 'lucide-react';
import clsx from 'clsx';
import { shouldAnimate } from '../../utils/animationConfig';
import { useLanguage } from '../../context/LanguageContext';

export type ToastVariant = 'success' | 'error' | 'warning' | 'info';

export interface ToastItem {
  id: string;
  variant: ToastVariant;
  title?: string;
  message: string;
  durationMs?: number;
}

interface ToastContextValue {
  showToast: (item: Omit<ToastItem, 'id'>) => string;
  success: (message: string, title?: string) => string;
  error: (message: string, title?: string) => string;
  warning: (message: string, title?: string) => string;
  info: (message: string, title?: string) => string;
  dismiss: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

const VARIANT_STYLES: Record<
  ToastVariant,
  { container: string; iconBg: string; iconColor: string; titleColor: string; Icon: LucideIcon }
> = {
  success: {
    container: 'bg-white border-emerald-200 shadow-lg shadow-emerald-950/10',
    iconBg: 'bg-emerald-50 border-emerald-200',
    iconColor: 'text-emerald-600',
    titleColor: 'text-emerald-950',
    Icon: CheckCircle2,
  },
  error: {
    container: 'bg-white border-rose-200 shadow-lg shadow-rose-950/10',
    iconBg: 'bg-rose-50 border-rose-200',
    iconColor: 'text-rose-600',
    titleColor: 'text-rose-950',
    Icon: AlertCircle,
  },
  warning: {
    container: 'bg-white border-amber-200 shadow-lg shadow-amber-950/10',
    iconBg: 'bg-amber-50 border-amber-200',
    iconColor: 'text-amber-600',
    titleColor: 'text-amber-950',
    Icon: AlertTriangle,
  },
  info: {
    container: 'bg-white border-sky-200 shadow-lg shadow-sky-950/10',
    iconBg: 'bg-sky-50 border-sky-200',
    iconColor: 'text-sky-600',
    titleColor: 'text-slate-900',
    Icon: Info,
  },
};

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { t } = useLanguage();
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timersRef = useRef<Record<string, number>>({});
  const animate = shouldAnimate();

  const dismiss = useCallback((id: string) => {
    if (timersRef.current[id]) {
      window.clearTimeout(timersRef.current[id]);
      delete timersRef.current[id];
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    ({ variant, title, message, durationMs = 4500 }: Omit<ToastItem, 'id'>) => {
      const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      setToasts((prev) => [...prev.slice(-4), { id, variant, title, message, durationMs }]);
      if (durationMs > 0 && typeof window !== 'undefined') {
        timersRef.current[id] = window.setTimeout(() => dismiss(id), durationMs);
      }
      return id;
    },
    [dismiss]
  );

  const api = useMemo<ToastContextValue>(
    () => ({
      showToast,
      dismiss,
      success: (message, title) => showToast({ variant: 'success', title: title || t('ui.toastTitles.success', 'Success'), message }),
      error: (message, title) => showToast({ variant: 'error', title: title || t('ui.toastTitles.error', 'Action Failed'), message, durationMs: 6000 }),
      warning: (message, title) => showToast({ variant: 'warning', title: title || t('ui.toastTitles.warning', 'Attention'), message }),
      info: (message, title) => showToast({ variant: 'info', title: title || t('ui.toastTitles.info', 'Notice'), message }),
    }),
    [dismiss, showToast, t]
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="fixed top-4 right-4 z-[9999] w-[calc(100vw-2rem)] max-w-sm space-y-2.5 pointer-events-none"
      >
        <AnimatePresence initial={false}>
          {toasts.map((toast) => {
            const style = VARIANT_STYLES[toast.variant];
            const Icon = style.Icon;
            return (
              <motion.div
                key={toast.id}
                role={toast.variant === 'error' ? 'alert' : 'status'}
                initial={animate ? { opacity: 0, y: -12, scale: 0.96 } : { opacity: 0 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={animate ? { opacity: 0, x: 20, scale: 0.96 } : { opacity: 0 }}
                transition={{ duration: animate ? 0.22 : 0.05 }}
                className={clsx(
                  'pointer-events-auto rounded-2xl border p-3.5 flex items-start gap-3',
                  style.container
                )}
              >
                <div className={clsx('w-8 h-8 rounded-xl border flex items-center justify-center shrink-0', style.iconBg)}>
                  <Icon aria-hidden="true" className={clsx('w-4 h-4', style.iconColor)} />
                </div>
                <div className="flex-1 min-w-0">
                  {toast.title && <p className={clsx('text-xs font-bold', style.titleColor)}>{toast.title}</p>}
                  <p className="text-xs text-slate-600 mt-0.5 leading-relaxed break-words">{toast.message}</p>
                </div>
                <button
                  type="button"
                  aria-label={t('ui.dismissNotificationAria', 'Dismiss notification')}
                  onClick={() => dismiss(toast.id)}
                  className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-agri-500"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = (): ToastContextValue => {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return ctx;
};
