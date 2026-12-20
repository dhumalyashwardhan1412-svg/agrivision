import React, { useId, useRef } from 'react';
import clsx from 'clsx';
import { motion, useReducedMotion } from 'framer-motion';
import { LucideIcon } from 'lucide-react';
import { shouldAnimate } from '../../utils/animationConfig';
import { useLanguage } from '../../context/LanguageContext';

export interface TabItem {
  id: string;
  label: string;
  icon?: LucideIcon;
  badge?: string | number;
}

interface TabsProps {
  tabs: TabItem[];
  activeTab: string;
  onChange: (id: string) => void;
  className?: string;
  ariaLabel?: string;
}

export const Tabs: React.FC<TabsProps> = ({
  tabs,
  activeTab,
  onChange,
  className,
  ariaLabel,
}) => {
  const { t } = useLanguage();
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const prefersReduced = useReducedMotion();
  const animate = !prefersReduced && shouldAnimate();
  const pillId = useId();

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (tabs.length === 0) return;
    let nextIdx = index;
    if (e.key === 'ArrowRight') {
      nextIdx = (index + 1) % tabs.length;
    } else if (e.key === 'ArrowLeft') {
      nextIdx = (index - 1 + tabs.length) % tabs.length;
    } else if (e.key === 'Home') {
      nextIdx = 0;
    } else if (e.key === 'End') {
      nextIdx = tabs.length - 1;
    } else {
      return;
    }
    e.preventDefault();
    onChange(tabs[nextIdx].id);
    tabRefs.current[nextIdx]?.focus();
  };

  return (
    <div
      role="tablist"
      aria-label={ariaLabel || t('ui.sectionTabsAria', 'Section tabs')}
      className={clsx('flex items-center space-x-1.5 p-1.5 bg-slate-100/90 border border-slate-200/70 rounded-2xl overflow-x-auto', className)}
    >
      {tabs.map((tab, index) => {
        const Icon = tab.icon;
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            ref={(el) => {
              tabRefs.current[index] = el;
            }}
            type="button"
            role="tab"
            aria-selected={isActive}
            tabIndex={isActive ? 0 : -1}
            onClick={() => onChange(tab.id)}
            onKeyDown={(e) => handleKeyDown(index, e)}
            className={clsx(
              'relative flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold rounded-xl whitespace-nowrap transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-agri-500 active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100',
              isActive
                ? 'text-agri-900'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
            )}
          >
            {isActive && (
              animate ? (
                <motion.span
                  layoutId={`tab-pill-${pillId}`}
                  transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                  className="absolute inset-0 bg-white rounded-xl shadow-sm border border-slate-200/60"
                  aria-hidden="true"
                />
              ) : (
                <span
                  className="absolute inset-0 bg-white rounded-xl shadow-sm border border-slate-200/60"
                  aria-hidden="true"
                />
              )
            )}
            <span className="relative z-10 flex items-center gap-2">
              {Icon && (
                <Icon
                  aria-hidden="true"
                  className={clsx('w-4 h-4 shrink-0 transition-colors', isActive ? 'text-agri-700' : 'text-slate-400')}
                />
              )}
              <span>{tab.label}</span>
              {tab.badge !== undefined && (
                <span
                  className={clsx(
                    'px-1.5 py-0.5 text-[10px] rounded-full font-bold',
                    isActive ? 'bg-agri-100 text-agri-800' : 'bg-slate-200 text-slate-700'
                  )}
                >
                  {tab.badge}
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
};
