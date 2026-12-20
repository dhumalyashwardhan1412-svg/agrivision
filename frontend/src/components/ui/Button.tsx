import React from 'react';
import clsx from 'clsx';
import { LucideIcon } from 'lucide-react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'amber' | 'white' | 'glass';
  size?: 'sm' | 'md' | 'lg';
  icon?: LucideIcon;
  iconPosition?: 'left' | 'right';
  isLoading?: boolean;
  fullWidth?: boolean;
}

const stripOverriddenVariantColors = (variantStr: string, customClassName?: string): string => {
  if (!customClassName) return variantStr;
  const customTokens = customClassName.split(/\s+/);
  const overridesBg = customTokens.some((tok) => /^(?:hover:|focus:|active:)?bg-/.test(tok));
  const overridesTextColor = customTokens.some((tok) =>
    /^(?:hover:|focus:|active:)?text-(?!xs$|sm$|base$|lg$|xl$|2xl$|left$|center$|right$)/.test(tok)
  );
  return variantStr
    .split(/\s+/)
    .filter((tok) => {
      if (overridesBg && /^(?:hover:|focus:|active:)?bg-/.test(tok)) return false;
      if (overridesTextColor && /^(?:hover:|focus:|active:)?text-/.test(tok)) return false;
      return true;
    })
    .join(' ');
};

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'primary',
  size = 'md',
  icon: Icon,
  iconPosition = 'left',
  isLoading = false,
  fullWidth = false,
  type = 'button',
  className,
  disabled,
  ...props
}) => {
  const baseStyles =
    'inline-flex items-center justify-center font-semibold rounded-xl transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100';

  const variants = {
    primary: 'bg-agri-700 hover:bg-agri-800 text-white shadow-sm hover:shadow focus-visible:ring-agri-600',
    secondary: 'bg-agri-100 text-agri-800 hover:bg-agri-200 focus-visible:ring-agri-400',
    outline: 'border border-slate-300 text-slate-700 bg-white hover:bg-slate-50 hover:border-slate-400 focus-visible:ring-agri-500',
    ghost: 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 focus-visible:ring-slate-400',
    danger: 'bg-red-600 hover:bg-red-700 text-white shadow-sm focus-visible:ring-red-500',
    amber: 'bg-amber-600 hover:bg-amber-700 text-white shadow-sm focus-visible:ring-amber-500',
    white: 'bg-white text-agri-900 hover:bg-emerald-50 border border-white/80 shadow-sm hover:shadow focus-visible:ring-white',
    glass: 'bg-white/10 text-white border border-white/25 hover:bg-white/20 backdrop-blur-sm focus-visible:ring-white/60',
  };

  const resolvedVariant = stripOverriddenVariantColors(variants[variant], className);

  const sizes = {
    sm: 'text-xs px-3 py-1.5 min-h-[36px] gap-1.5',
    md: 'text-sm px-4 py-2.5 min-h-[42px] gap-2',
    lg: 'text-base px-5 py-3 min-h-[48px] gap-2.5',
  };

  const iconSize = size === 'sm' ? 'w-3.5 h-3.5 shrink-0' : size === 'lg' ? 'w-5 h-5 shrink-0' : 'w-4 h-4 shrink-0';

  return (
    <button
      type={type}
      aria-busy={isLoading || undefined}
      className={clsx(baseStyles, resolvedVariant, sizes[size], fullWidth && 'w-full', className)}
      disabled={disabled || isLoading}
      {...props}
    >
      {isLoading ? (
        <svg
          aria-hidden="true"
          className="animate-spin motion-reduce:animate-none -ml-0.5 mr-1 h-4 w-4 text-current shrink-0"
          fill="none"
          viewBox="0 0 24 24"
        >
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path
            className="opacity-75"
            fill="currentColor"
            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
          />
        </svg>
      ) : Icon && iconPosition === 'left' ? (
        <Icon aria-hidden="true" className={iconSize} />
      ) : null}

      {children}

      {!isLoading && Icon && iconPosition === 'right' ? (
        <Icon aria-hidden="true" className={iconSize} />
      ) : null}
    </button>
  );
};
