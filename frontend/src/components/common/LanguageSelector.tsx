import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Check } from 'lucide-react';
import { useLanguage, LanguageCode } from '../../context/LanguageContext';

interface LanguageSelectorProps {
  variant?: 'light' | 'dark' | 'compact';
  className?: string;
}

export const LanguageSelector: React.FC<LanguageSelectorProps> = ({
  variant = 'light',
  className = ''
}) => {
  const { language, setLanguage, stateLanguages, aiOnlyStateLanguages, t } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  // Close dropdown on click outside or Escape
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && isOpen) {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const currentLang = stateLanguages.find((l) => l.code === language) || stateLanguages[0];

  const handleSelect = (code: LanguageCode) => {
    void setLanguage(code);
    setIsOpen(false);
  };

  const isDark = variant === 'dark';
  const isCompact = variant === 'compact';

  return (
    <div className={`relative inline-block text-left ${className}`} ref={dropdownRef}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={`flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-bold transition-all duration-200 border focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 motion-reduce:transition-none ${
          isDark
            ? 'bg-slate-800/90 text-white border-slate-700 hover:bg-slate-700'
            : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-50 shadow-sm'
        }`}
        aria-label={t('ui.selectLangAria', 'Select language: {name}', { name: currentLang.name })}
        aria-expanded={isOpen}
        aria-haspopup="true"
      >
        <span className="text-sm" aria-hidden="true">{currentLang.flag}</span>
        <span className="sm:hidden uppercase">{currentLang.code}</span>
        <span className="hidden sm:inline truncate">
          {isCompact ? currentLang.code.toUpperCase() : currentLang.native}
        </span>
        <ChevronDown
          aria-hidden="true"
          className={`w-3.5 h-3.5 transition-transform duration-200 motion-reduce:transition-none ${isOpen ? 'rotate-180' : ''} opacity-60`}
        />
      </button>

      {isOpen && (
        <div
          role="menu"
          aria-label={t('ui.langOptionsAria', 'Language options')}
          className={`absolute right-0 mt-1.5 w-52 max-h-[75vh] overflow-y-auto rounded-2xl shadow-xl border p-1.5 z-50 animate-in fade-in zoom-in-95 duration-150 motion-reduce:animate-none ${
            isDark
              ? 'bg-slate-900 border-slate-800 text-white shadow-black/40'
              : 'bg-white border-slate-200 text-slate-900 shadow-slate-300/50'
          }`}
        >
          <div className="px-2.5 py-1.5 text-[10px] font-extrabold uppercase tracking-wider opacity-60">
            {t('ui.selectLanguageTitle', 'Select Language')}
          </div>
          {stateLanguages.map((lang) => {
            const isSelected = lang.code === language;
            return (
              <button
                key={lang.code}
                type="button"
                role="menuitemradio"
                aria-checked={isSelected}
                onClick={() => handleSelect(lang.code)}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                  isSelected
                    ? isDark
                      ? 'bg-emerald-600/30 text-emerald-400 font-extrabold'
                      : 'bg-emerald-50 text-emerald-800 font-extrabold'
                    : isDark
                    ? 'hover:bg-slate-800 text-slate-300'
                    : 'hover:bg-slate-100 text-slate-700'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="text-sm">{lang.flag}</span>
                  <div className="text-left min-w-0">
                    <div className="leading-none flex items-center gap-1.5">
                      <span className="truncate">{lang.native}</span>
                      {lang.isRecommended && (
                        <span className="text-[9px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-extrabold shrink-0">
                          {t('ui.regionalBadge', 'Regional')}
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] opacity-60 font-normal mt-0.5 truncate">{lang.name}</div>
                  </div>
                </div>
                {isSelected && <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />}
              </button>
            );
          })}
          {aiOnlyStateLanguages.length > 0 && (
            <div
              className={`mt-1.5 pt-1.5 border-t px-2.5 py-1.5 text-[10px] leading-snug ${
                isDark ? 'border-slate-800 text-slate-400' : 'border-slate-100 text-slate-500'
              }`}
            >
              {aiOnlyStateLanguages.map((aiLang) => (
                <div key={aiLang.code} className="truncate">
                  {t('ui.aiOnlyRegionalNote', '{name}: AI & Voice supported (full UI coming soon)', {
                    name: `${aiLang.native} (${aiLang.name})`,
                  })}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
