import React from 'react';
import clsx from 'clsx';
import { LucideIcon } from 'lucide-react';

export type PageHeaderVariant = 'farmer' | 'buyer' | 'dealer' | 'admin';

interface PageHeaderProps {
  variant?: PageHeaderVariant;
  badge?: string;
  badgeIcon?: LucideIcon;
  meta?: React.ReactNode;
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  className?: string;
}

const VARIANT_BG: Record<PageHeaderVariant, string> = {
  farmer: 'from-agri-900 via-[#0f3f26] to-slate-900',
  buyer: 'from-emerald-950 via-slate-900 to-agri-950',
  dealer: 'from-slate-900 via-sky-950 to-slate-900',
  admin: 'from-purple-950 via-slate-900 to-slate-900',
};

const VARIANT_BADGE: Record<PageHeaderVariant, string> = {
  farmer: 'bg-emerald-400/15 text-emerald-200 border-emerald-400/30',
  buyer: 'bg-emerald-400/15 text-emerald-200 border-emerald-400/30',
  dealer: 'bg-sky-400/15 text-sky-200 border-sky-400/30',
  admin: 'bg-purple-400/15 text-purple-200 border-purple-400/30',
};

export const PageHeader: React.FC<PageHeaderProps> = ({
  variant = 'farmer',
  badge,
  badgeIcon: BadgeIcon,
  meta,
  title,
  subtitle,
  actions,
  className,
}) => {
  return (
    <div
      className={clsx(
        'bg-gradient-to-r text-white rounded-3xl px-5 py-5 sm:px-7 sm:py-6 shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4',
        VARIANT_BG[variant],
        className
      )}
    >
      <div className="min-w-0">
        {(badge || meta) && (
          <div className="flex items-center gap-2 flex-wrap">
            {badge && (
              <span
                className={clsx(
                  'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[10px] font-bold uppercase tracking-wider',
                  VARIANT_BADGE[variant]
                )}
              >
                {BadgeIcon && <BadgeIcon className="w-3 h-3 shrink-0" aria-hidden="true" />}
                <span>{badge}</span>
              </span>
            )}
            {meta}
          </div>
        )}
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-2">{title}</h1>
        {subtitle && (
          <p className="text-xs sm:text-sm text-slate-200/85 mt-1 max-w-2xl leading-relaxed">
            {subtitle}
          </p>
        )}
      </div>

      {actions && (
        <div className="flex flex-wrap items-center gap-2.5 shrink-0 self-start md:self-auto">
          {actions}
        </div>
      )}
    </div>
  );
};
