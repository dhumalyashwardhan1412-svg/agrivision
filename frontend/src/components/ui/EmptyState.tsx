import React from 'react';
import { Link } from 'react-router-dom';
import { LucideIcon, Inbox } from 'lucide-react';
import clsx from 'clsx';
import { Button } from './Button';

interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  actionTo?: string;
  secondaryLabel?: string;
  onSecondary?: () => void;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon: Icon = Inbox,
  title,
  description,
  actionLabel,
  onAction,
  actionTo,
  secondaryLabel,
  onSecondary,
  className,
}) => {
  return (
    <div
      className={clsx(
        'bg-white border border-slate-200/90 rounded-2xl p-6 sm:p-8 text-center flex flex-col items-center justify-center space-y-2.5 shadow-sm',
        className
      )}
    >
      <div className="w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-200/80 text-agri-700 flex items-center justify-center">
        <Icon className="w-7 h-7" aria-hidden="true" />
      </div>
      <div className="space-y-1 max-w-md">
        <h4 className="text-base font-bold text-slate-900">{title}</h4>
        {description && <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">{description}</p>}
      </div>
      {(actionLabel || secondaryLabel) && (
        <div className="pt-2 flex flex-wrap items-center justify-center gap-2.5">
          {actionLabel && actionTo ? (
            <Link to={actionTo}>
              <Button variant="primary" size="sm">
                {actionLabel}
              </Button>
            </Link>
          ) : actionLabel && onAction ? (
            <Button variant="primary" size="sm" onClick={onAction}>
              {actionLabel}
            </Button>
          ) : null}

          {secondaryLabel && onSecondary && (
            <Button variant="outline" size="sm" onClick={onSecondary}>
              {secondaryLabel}
            </Button>
          )}
        </div>
      )}
    </div>
  );
};
