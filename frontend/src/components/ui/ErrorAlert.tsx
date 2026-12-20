import React from 'react';
import { AlertCircle, RefreshCw, X } from 'lucide-react';
import clsx from 'clsx';
import { Button } from './Button';
import { useLanguage } from '../../context/LanguageContext';

interface ErrorAlertProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
  onDismiss?: () => void;
  variant?: 'inline' | 'card';
  className?: string;
}

export const ErrorAlert: React.FC<ErrorAlertProps> = ({
  title,
  message,
  onRetry,
  retryLabel,
  onDismiss,
  variant = 'inline',
  className,
}) => {
  const { t } = useLanguage();
  return (
    <div
      role="alert"
      className={clsx(
        'rounded-2xl border border-rose-200 bg-rose-50/90 text-rose-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3',
        variant === 'card' ? 'p-5 sm:p-6 shadow-sm' : 'p-3.5 sm:p-4',
        className
      )}
    >
      <div className="flex items-start gap-3 min-w-0">
        <div className="w-8 h-8 rounded-xl bg-rose-100 border border-rose-200 text-rose-600 flex items-center justify-center shrink-0">
          <AlertCircle className="w-4 h-4" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          {title && <p className="text-xs sm:text-sm font-bold text-rose-950">{title}</p>}
          <p className="text-xs sm:text-sm text-rose-800 leading-relaxed break-words">{message}</p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
        {onRetry && (
          <Button type="button" variant="outline" size="sm" icon={RefreshCw} onClick={onRetry}>
            {retryLabel || t('common.tryAgain', 'Try Again')}
          </Button>
        )}
        {onDismiss && (
          <button
            type="button"
            aria-label={t('ui.dismissErrorAria', 'Dismiss error')}
            onClick={onDismiss}
            className="p-1.5 text-rose-500 hover:text-rose-800 hover:bg-rose-100 rounded-lg transition focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
};
