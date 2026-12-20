import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ChevronDown, MapPin } from 'lucide-react';
import { LANGUAGE_METADATA, STATE_LANGUAGE_RULES } from '../../utils/indianLanguages';
import { useLanguage } from '../../context/LanguageContext';
import { translateStateName } from '../../utils/i18nDomain';

interface StateSelectorProps {
  label?: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  error?: string;
  placeholder?: string;
  required?: boolean;
  helperText?: string;
}

export const StateSelector: React.FC<StateSelectorProps> = ({
  label,
  value,
  onChange,
  onBlur,
  error,
  placeholder,
  required = false,
  helperText,
}) => {
  const { t } = useLanguage();
  const resolvedLabel = label ?? t('ui.stateLabel', 'State / Union Territory');
  const resolvedPlaceholder = placeholder ?? t('ui.statePlaceholder', 'e.g. Maharashtra');
  const inputId = useId();
  const listboxId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);

  const filteredStates = useMemo(() => {
    const q = value.trim().toLowerCase();
    if (!q) return STATE_LANGUAGE_RULES;
    const exactMatch = STATE_LANGUAGE_RULES.some((r) => r.state.toLowerCase() === q);
    if (exactMatch) return STATE_LANGUAGE_RULES;
    return STATE_LANGUAGE_RULES.filter((r) => r.state.toLowerCase().includes(q));
  }, [value]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [isOpen]);

  return (
    <div className="space-y-1.5 w-full relative" ref={containerRef}>
      {resolvedLabel && (
        <label htmlFor={inputId} className="block text-xs font-semibold text-slate-700 tracking-wide">
          {resolvedLabel}
          {required && <span className="text-red-500 ml-1" aria-hidden="true">*</span>}
        </label>
      )}

      <div className="relative">
        <MapPin
          aria-hidden="true"
          className="w-4 h-4 text-slate-400 pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2"
        />
        <input
          id={inputId}
          type="text"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={isOpen}
          aria-controls={listboxId}
          aria-invalid={error ? 'true' : undefined}
          autoComplete="address-level1"
          value={value}
          onFocus={() => setIsOpen(true)}
          onChange={(e) => {
            onChange(e.target.value);
            if (!isOpen) setIsOpen(true);
          }}
          onBlur={() => {
            // Delay slightly so clicking a dropdown option settles before blur validation
            window.setTimeout(() => {
              if (
                containerRef.current &&
                !containerRef.current.contains(document.activeElement)
              ) {
                setIsOpen(false);
                onBlur?.();
              }
            }, 120);
          }}
          placeholder={resolvedPlaceholder}
          maxLength={100}
          required={required}
          className={`w-full rounded-xl border bg-white pl-10 pr-10 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 transition-all duration-200 ${
            error
              ? 'border-red-300 focus:border-red-500 focus:ring-red-500/20'
              : 'border-slate-300 focus:border-agri-600 focus:ring-agri-600/20'
          }`}
        />

        <button
          type="button"
          aria-label="Toggle Indian states and union territories list"
          aria-expanded={isOpen}
          onClick={() => setIsOpen((prev) => !prev)}
          className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 transition cursor-pointer"
        >
          <ChevronDown
            aria-hidden="true"
            className={`w-4 h-4 transition-transform duration-150 ${isOpen ? 'rotate-180' : ''}`}
          />
        </button>

        {isOpen && (
          <ul
            id={listboxId}
            role="listbox"
            aria-label={t('ui.stateLabel', 'State / Union Territory')}
            className="absolute left-0 right-0 mt-1.5 max-h-60 overflow-y-auto rounded-2xl bg-white border border-slate-200 shadow-xl z-40 py-1 text-xs sm:text-sm"
          >
            {filteredStates.length === 0 ? (
              <li className="px-3.5 py-2.5 text-slate-500 text-xs">
                {t('ui.noStateMatch', 'No matching Indian state or UT found.')}
              </li>
            ) : (
              filteredStates.map((rule) => {
                const isSelected = rule.state.toLowerCase() === value.trim().toLowerCase();
                const primaryMeta = LANGUAGE_METADATA[rule.primaryLanguage];
                return (
                  <li key={rule.state} role="option" aria-selected={isSelected}>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        onChange(rule.state);
                        setIsOpen(false);
                      }}
                      className={`w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-2 transition cursor-pointer ${
                        isSelected
                          ? 'bg-emerald-50 text-emerald-900 font-bold'
                          : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span className="truncate">{translateStateName(rule.state, t)}</span>
                      <span className="text-[11px] font-medium text-emerald-700 bg-emerald-50/90 border border-emerald-200/70 px-2 py-0.5 rounded-full shrink-0">
                        {primaryMeta.native}
                      </span>
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        )}
      </div>

      {helperText && !error && <p className="text-[11px] text-slate-500">{helperText}</p>}
      {error && (
        <p role="alert" className="text-xs font-medium text-red-600">
          {error}
        </p>
      )}
    </div>
  );
};
