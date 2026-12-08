import React, { useMemo } from 'react';
import { CheckCircle2, Globe, Sparkles } from 'lucide-react';
import {
  getLanguageMetadata,
  getLanguageOptionsForState,
  normalizeLanguageCode,
  resolveStateRule,
  StateLanguageOption,
} from '../../utils/indianLanguages';

interface PreferredLanguagePickerProps {
  stateValue?: string;
  value: string;
  onChange: (code: string) => void;
  label?: string;
  helperText?: string;
}

export const PreferredLanguagePicker: React.FC<PreferredLanguagePickerProps> = ({
  stateValue,
  value,
  onChange,
  label = 'Preferred Language',
  helperText,
}) => {
  const stateRule = useMemo(() => resolveStateRule(stateValue), [stateValue]);
  const selectedCode = normalizeLanguageCode(value, stateRule?.primaryLanguage || 'en');

  const options = useMemo(() => {
    const baseOptions: (StateLanguageOption & { isSavedOther?: boolean })[] =
      getLanguageOptionsForState(stateValue);
    if (!baseOptions.some((o) => o.code === selectedCode)) {
      const savedMeta = getLanguageMetadata(selectedCode);
      baseOptions.push({
        ...savedMeta,
        isRecommended: false,
        isPrimaryRegional: false,
        isSavedOther: true,
      });
    }
    return baseOptions;
  }, [stateValue, selectedCode]);

  const selectedMeta = getLanguageMetadata(selectedCode);

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 tracking-wide">
          <Globe className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
          <span>{label}</span>
        </span>
        {stateRule ? (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
            <Sparkles className="w-3 h-3 text-emerald-600" aria-hidden="true" />
            <span>Recommended for {stateRule.state}</span>
          </span>
        ) : (
          <span className="text-[11px] text-slate-500">
            Select a state to see regional languages
          </span>
        )}
      </div>

      <div
        role="radiogroup"
        aria-label={label}
        className="grid grid-cols-1 sm:grid-cols-3 gap-2.5"
      >
        {options.map((opt) => {
          const isSelected = opt.code === selectedCode;
          return (
            <button
              key={opt.code}
              type="button"
              role="radio"
              aria-checked={isSelected}
              onClick={() => onChange(opt.code)}
              className={`relative p-3 rounded-xl border text-left transition-all duration-150 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                isSelected
                  ? 'border-emerald-600 bg-emerald-50/85 ring-2 ring-emerald-600/15 shadow-sm'
                  : 'border-slate-200 bg-white hover:border-emerald-300 hover:bg-slate-50/70'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span
                    className={`block text-sm font-bold truncate ${
                      isSelected ? 'text-emerald-950' : 'text-slate-900'
                    }`}
                  >
                    {opt.native}
                  </span>
                  <span className="block text-[11px] text-slate-500 font-medium truncate">
                    {opt.name}
                  </span>
                </div>
                {isSelected && (
                  <CheckCircle2
                    className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                )}
              </div>

              {(opt.isRecommended || opt.isSavedOther) && (
                <span className="inline-block mt-1.5 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                  {opt.isSavedOther ? 'Saved' : 'Recommended'}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <p className="text-[11px] text-slate-500 leading-relaxed">
        {helperText ||
          `AI AgriGuide will respond in ${selectedMeta.name} (${selectedMeta.native}). Hindi and English are always available and you can update this anytime in Profile Settings.`}
      </p>
    </div>
  );
};
