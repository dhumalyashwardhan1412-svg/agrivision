import React from 'react';
import clsx from 'clsx';
import { LucideIcon, TrendingUp, TrendingDown } from 'lucide-react';
import { AnimatedCounter } from '../common/MotionWrapper';

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  trend?: {
    value: number;
    isPositive: boolean;
    label?: string;
  };
  color?: 'green' | 'amber' | 'blue' | 'purple' | 'rose';
}

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  subtitle,
  icon: Icon,
  trend,
  color = 'green',
}) => {
  const colorStyles = {
    green: 'bg-emerald-50 text-emerald-700 border-emerald-100',
    amber: 'bg-amber-50 text-amber-700 border-amber-100',
    blue: 'bg-sky-50 text-sky-700 border-sky-100',
    purple: 'bg-purple-50 text-purple-700 border-purple-100',
    rose: 'bg-rose-50 text-rose-700 border-rose-100',
  };

  return (
    <div className="h-full flex flex-col justify-between bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 shadow-sm dashboard-card-hover transition-all duration-200 group">
      <div className="flex items-start justify-between gap-2.5">
        <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider leading-snug">{title}</span>
        <div className={clsx('p-2.5 rounded-xl border shrink-0 transition-transform duration-200 group-hover:scale-105', colorStyles[color])}>
          <Icon className="w-5 h-5 transition-transform duration-200 group-hover:rotate-3" />
        </div>
      </div>

      <div className="mt-3.5">
        <div className="flex items-baseline justify-between gap-2 flex-wrap">
          <span className="text-xl sm:text-2xl xl:text-[26px] font-extrabold text-slate-900 tracking-tight leading-snug break-words">
            <AnimatedCounter value={value} />
          </span>
          {trend && (
            <span
              className={clsx(
                'inline-flex items-center gap-0.5 text-xs font-bold px-2 py-0.5 rounded-md shrink-0 transition-transform duration-200 group-hover:scale-105',
                trend.isPositive ? 'text-emerald-700 bg-emerald-50' : 'text-rose-700 bg-rose-50'
              )}
            >
              {trend.isPositive ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
              {Math.abs(trend.value)}%
            </span>
          )}
        </div>

        {subtitle && <p className="mt-1.5 text-xs text-slate-500 font-medium leading-snug">{subtitle}</p>}
      </div>
    </div>
  );
};
