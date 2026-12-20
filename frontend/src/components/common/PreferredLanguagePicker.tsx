import React, { useMemo } from 'react';
import { CheckCircle2, Globe, Sparkles } from 'lucide-react';
import {
  getLanguageMetadata,
  getLanguageOptionsForState,
  normalizeLanguageCode,
  resolveStateRule,
  StateLanguageOption,
} from '../../utils/indianLanguages';
import { useLanguage } from '../../context/LanguageContext';
import { translateStateName } from '../../utils/i18nDomain';

interface PreferredLanguagePickerProps {
  stateValue?: string;
  value: string;
  onChange: (code: string) => void;
  label?: string;
  helperText?: string;
  hideLabelOnCompact?: boolean;
}

export const PreferredLanguagePicker: React.FC<PreferredLanguagePickerProps> = ({
  stateValue,
  value,
  onChange,
  label,
  helperText,
  hideLabelOnCompact = false,
}) => {
  const { t } = useLanguage();
  const resolvedLabel = label || t('auth.preferredLanguage', 'Preferred Language');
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
        <span
          className={`${
            hideLabelOnCompact ? 'hidden xl:inline-flex' : 'inline-flex'
          } items-center gap-1.5 text-xs font-semibold text-[#172B25] xl:text-slate-700 tracking-wide`}
        >
          <Globe className="w-3.5 h-3.5 text-[#079B70] xl:text-emerald-600" aria-hidden="true" />
          <span>{resolvedLabel}</span>
        </span>
        {stateRule ? (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#063D2E] xl:text-emerald-800 bg-[#E9F8F1] xl:bg-emerald-50 border border-[#079B70]/25 xl:border-emerald-200 px-2.5 py-0.5 rounded-full">
            <Sparkles className="w-3 h-3 text-[#079B70] xl:text-emerald-600" aria-hidden="true" />
            <span>{t('ui.recommendedForState', 'Recommended for {state}', { state: translateStateName(stateRule.state, t) })}</span>
          </span>
        ) : (
          <span className="text-[11px] text-[#718078] xl:text-slate-500">
            {t('ui.selectStatePrompt', 'Select a state to see regional languages')}
          </span>
        )}
      </div>

      <div
        role="radiogroup"
        aria-label={resolvedLabel}
        className={`grid gap-2 sm:gap-2.5 ${options.length === 3 ? 'grid-cols-3' : 'grid-cols-2'} sm:grid-cols-3`}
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
              className={`relative p-2.5 sm:p-3 rounded-xl border text-left transition-all duration-150 cursor-pointer active:scale-[0.98] xl:active:scale-100 motion-reduce:transform-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#079B70] xl:focus-visible:ring-emerald-600 min-w-0 ${
                isSelected
                  ? 'border-[#079B70] bg-[#E9F8F1] ring-1 ring-[#079B70]/25 shadow-sm xl:border-emerald-600 xl:bg-emerald-50/85 xl:ring-2 xl:ring-emerald-600/15'
                  : 'border-[#E3ECE7] bg-white hover:border-[#079B70]/45 hover:bg-[#F6FAF8] xl:border-slate-200 xl:hover:border-emerald-300 xl:hover:bg-slate-50/70'
              }`}
            >
              <div className="flex items-start justify-between gap-1 sm:gap-2">
                <div className="min-w-0">
                  <span
                    className={`block text-xs sm:text-sm font-bold truncate ${
                      isSelected ? 'text-[#063D2E] xl:text-emerald-950' : 'text-[#172B25] xl:text-slate-900'
                    }`}
                  >
                    {opt.native}
                  </span>
                  <span className="block text-[10px] sm:text-[11px] text-[#718078] xl:text-slate-500 font-medium truncate">
                    {opt.name}
                  </span>
                </div>
                {isSelected && (
                  <CheckCircle2
                    className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#079B70] xl:text-emerald-600 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                )}
              </div>

              <div className="mt-1 sm:mt-1.5 flex flex-wrap gap-1">
                {(opt.isRecommended || opt.isSavedOther) && (
                  <span className="inline-block text-[9px] sm:text-[10px] font-bold uppercase tracking-wider px-1.5 sm:px-2 py-0.5 rounded-full bg-[#079B70]/15 text-[#063D2E] xl:bg-emerald-100 xl:text-emerald-800 max-w-full truncate">
                    {opt.isSavedOther ? t('ui.savedBadge', 'Saved') : t('ui.recommendedBadge', 'Recommended')}
                  </span>
                )}
                {opt.uiSupport === 'ai_only' && (
                  <span className="inline-block text-[9px] sm:text-[10px] font-bold uppercase tracking-wider px-1.5 sm:px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 max-w-full truncate">
                    {t('ui.aiVoiceOnlyBadge', 'AI & Voice')}
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      <p className="text-[11px] text-[#718078] xl:text-slate-500 leading-relaxed">
        {helperText ||
          (selectedMeta.uiSupport === 'ai_only'
            ? t(
                'ui.aiVoiceOnlyHelper',
                'AI AgriGuide & Voice support {name}. Interface menus remain in {uiName} until full translation is available.',
                {
                  name: `${selectedMeta.name} (${selectedMeta.native})`,
                  uiName: getLanguageMetadata(selectedMeta.uiFallbackCode).native,
                }
              )
            : t('ui.pickerDefaultHelper', 'AI AgriGuide will respond in {name} ({native}). Hindi and English are always available and you can update this anytime in Profile Settings.', { name: selectedMeta.name, native: selectedMeta.native }))}
      </p>
    </div>
  );
};
