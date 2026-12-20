import React from 'react';
import { useReducedMotion } from 'framer-motion';
import { LucideIcon } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { SkeletonText } from '../ui/Skeleton';
import { ErrorAlert } from '../ui/ErrorAlert';
import { shouldAnimate } from '../../utils/animationConfig';
import { getIntlLocale } from '../../utils/formatters';

export const useChartAnimation = (): boolean => {
  const prefersReduced = useReducedMotion();
  return !prefersReduced && shouldAnimate();
};

const COMPACT_UNITS: Record<string, { cr: string; l: string; k: string }> = {
  en: { cr: 'Cr', l: 'L', k: 'k' },
  hi: { cr: 'करोड़', l: 'लाख', k: 'हज़ार' },
  mr: { cr: 'कोटी', l: 'लाख', k: 'हजार' },
};

export const formatCompactINR = (value: number, language: string = 'en'): string => {
  if (!Number.isFinite(value)) return '₹0';
  const units = COMPACT_UNITS[language] || COMPACT_UNITS.en;
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 10000000) {
    return `${sign}₹${(abs / 10000000).toFixed(1)}${units.cr}`;
  }
  if (abs >= 100000) {
    const l = abs / 100000;
    return `${sign}₹${l >= 10 ? l.toFixed(0) : l.toFixed(1)}${units.l}`;
  }
  if (abs >= 1000) {
    const k = abs / 1000;
    return `${sign}₹${abs % 1000 === 0 ? k.toFixed(0) : k.toFixed(1)}${units.k}`;
  }
  return `${sign}₹${Math.round(abs)}`;
};

export const formatShortDate = (raw: string, language: string = 'en'): string => {
  if (!raw) return '';
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) {
    return raw.length > 10 ? raw.slice(0, 10) : raw;
  }
  return parsed.toLocaleDateString(getIntlLocale(language), { day: '2-digit', month: 'short' });
};

export const truncateLabel = (label: string, maxLen = 14): string => {
  if (!label) return '';
  return label.length > maxLen ? `${label.slice(0, maxLen - 1)}…` : label;
};

export const CHART_TOOLTIP_STYLE: React.CSSProperties = {
  backgroundColor: '#0f172a',
  borderColor: '#334155',
  borderRadius: '12px',
  color: '#f8fafc',
  fontSize: '12px',
  padding: '10px 12px',
  boxShadow: '0 10px 25px -5px rgba(15, 23, 42, 0.35)',
};

export const CHART_TOOLTIP_LABEL_STYLE: React.CSSProperties = {
  color: '#e2e8f0',
  fontWeight: 700,
  marginBottom: '4px',
};

export const CHART_TOOLTIP_ITEM_STYLE: React.CSSProperties = {
  color: '#f8fafc',
  fontWeight: 600,
  padding: '1px 0',
};

export const CHART_GRID_STROKE = '#e2e8f0';
export const CHART_AXIS_COLOR = '#64748b';

interface ChartCardProps {
  title: string;
  subtitle?: string;
  badge?: string;
  badgeVariant?: React.ComponentProps<typeof Badge>['variant'];
  icon?: LucideIcon;
  actions?: React.ReactNode;
  isLoading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  className?: string;
  children: React.ReactNode;
}

export const ChartCard: React.FC<ChartCardProps> = ({
  title,
  subtitle,
  badge,
  badgeVariant = 'green',
  icon: Icon,
  actions,
  isLoading = false,
  error = null,
  onRetry,
  className = '',
  children,
}) => {
  return (
    <Card className={`h-full p-5 flex flex-col dashboard-card-hover ${className}`}>
      <CardHeader className="px-0 pt-0 pb-3 mb-3 flex flex-wrap items-start justify-between gap-2.5">
        <div className="min-w-0 flex-1">
          {badge && (
            <Badge variant={badgeVariant} size="sm" className="mb-1.5">
              {badge}
            </Badge>
          )}
          <CardTitle className="text-base sm:text-lg flex items-center gap-2 text-slate-900 leading-snug">
            {Icon && <Icon className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />}
            <span>{title}</span>
          </CardTitle>
          {subtitle && (
            <CardDescription className="text-xs text-slate-500 mt-0.5 leading-relaxed">
              {subtitle}
            </CardDescription>
          )}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-1.5 shrink-0">{actions}</div>}
      </CardHeader>

      {isLoading ? (
        <div className="py-6 flex-1 flex flex-col justify-center">
          <SkeletonText lines={6} />
        </div>
      ) : error ? (
        <div className="flex-1 flex flex-col justify-center">
          <ErrorAlert message={error} onRetry={onRetry} />
        </div>
      ) : (
        <div className="w-full min-w-0 flex-1 flex flex-col justify-center">{children}</div>
      )}
    </Card>
  );
};
