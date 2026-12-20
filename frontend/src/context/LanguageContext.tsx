import React, { createContext, useContext, useState, useEffect, useRef, useCallback, ReactNode } from 'react';
import { useAuth } from './AuthContext';
import { authApi } from '../services/authApi';
import {
  SUPPORTED_LANGUAGE_CODES,
  FULL_UI_LANGUAGE_CODES,
  SupportedLanguageCode,
  FullUiLanguageCode,
  LANGUAGE_METADATA,
  getLanguageOptionsForState,
  normalizeLanguageCode,
  isSupportedLanguageCode,
  isFullUiLanguageCode,
  resolveUiLanguageCode,
} from '../utils/indianLanguages';
import {
  ensureLocaleLoaded,
  getCachedLocale,
  getEnglishBaseline,
  isLocaleLoaded,
} from '../i18n/loadLocale';

export type LanguageCode = FullUiLanguageCode;
export type TranslationVars = Record<string, string | number>;

export interface LanguageOption {
  code: LanguageCode;
  name: string;
  native: string;
  flag: string;
  isRecommended?: boolean;
  uiSupport: 'full';
}

export interface AiOnlyLanguageNotice {
  code: SupportedLanguageCode;
  name: string;
  native: string;
  uiFallbackCode: FullUiLanguageCode;
}

const FLAG_FOR_CODE: Record<string, string> = {
  en: '🇬🇧',
};

export const SUPPORTED_LANGUAGES: LanguageOption[] = FULL_UI_LANGUAGE_CODES.map((code) => ({
  code,
  name: LANGUAGE_METADATA[code].name,
  native: LANGUAGE_METADATA[code].native,
  flag: FLAG_FOR_CODE[code] || '🇮🇳',
  uiSupport: 'full',
}));

interface LanguageContextType {
  language: LanguageCode;
  preferredLanguage: SupportedLanguageCode;
  setLanguage: (lang: string, persistProfile?: boolean) => Promise<void>;
  t: (
    keyPath: string,
    defaultTextOrVars?: string | TranslationVars,
    vars?: TranslationVars
  ) => string;
  languages: LanguageOption[];
  stateLanguages: LanguageOption[];
  aiOnlyStateLanguages: AiOnlyLanguageNotice[];
}

export const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

const resolveNestedKey = (dict: any, keys: string[]): string | undefined => {
  let current = dict;
  for (const k of keys) {
    if (current && typeof current === 'object' && k in current) {
      current = current[k];
    } else {
      return undefined;
    }
  }
  return typeof current === 'string' ? current : undefined;
};

const interpolate = (template: string, vars?: TranslationVars): string => {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (_, key) =>
    key in vars && vars[key] !== undefined ? String(vars[key]) : `{${key}}`
  );
};

export const LanguageProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { user, syncUserPreferredLanguage } = useAuth();
  const lastSyncedUserPrefRef = useRef<string | null>(null);

  const [preferredLanguage, setPreferredLanguageState] = useState<SupportedLanguageCode>(() => {
    const saved = localStorage.getItem('agrivision_language');
    if (isSupportedLanguageCode(saved)) {
      return normalizeLanguageCode(saved, 'en');
    }
    return 'en';
  });

  const [language, setLanguageState] = useState<LanguageCode>(() => {
    const saved = localStorage.getItem('agrivision_language');
    return resolveUiLanguageCode(saved);
  });

  // Reflect active language on <html> element for screen readers and CSS
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = language;
    }
  }, [language]);

  // Synchronize only when authenticated user logs in or their profile preferred_language changes externally
  useEffect(() => {
    if (!user) {
      lastSyncedUserPrefRef.current = null;
      return;
    }
    if (user.preferred_language && isSupportedLanguageCode(user.preferred_language)) {
      const userPref = normalizeLanguageCode(user.preferred_language, 'en');
      const targetUi = resolveUiLanguageCode(userPref);
      const prefSignature = `${user.id}:${userPref}`;
      if (lastSyncedUserPrefRef.current !== prefSignature) {
        lastSyncedUserPrefRef.current = prefSignature;
        setPreferredLanguageState(userPref);
        localStorage.setItem('agrivision_language', userPref);
        if (isLocaleLoaded(targetUi)) {
          setLanguageState(targetUi);
        } else {
          ensureLocaleLoaded(targetUi).then(() => {
            if (lastSyncedUserPrefRef.current === prefSignature) {
              setLanguageState(targetUi);
            }
          });
        }
      }
    }
  }, [user]);

  // Ensure initial UI locale is loaded even if mount beat preload
  useEffect(() => {
    if (!isLocaleLoaded(language)) {
      ensureLocaleLoaded(language).then(() => {
        setLanguageState((prev) => prev);
      });
    }
  }, [language]);

  const setLanguage = useCallback(
    async (rawLang: string, persistProfile: boolean = true) => {
      const prefLang = normalizeLanguageCode(rawLang, 'en');
      const targetUi = resolveUiLanguageCode(prefLang);

      if (!isLocaleLoaded(targetUi)) {
        await ensureLocaleLoaded(targetUi);
      }

      setPreferredLanguageState(prefLang);
      setLanguageState(targetUi);
      localStorage.setItem('agrivision_language', prefLang);

      // Sync with backend user profile & AuthContext cache without reverting UI state
      if (persistProfile && user) {
        lastSyncedUserPrefRef.current = `${user.id}:${prefLang}`;
        syncUserPreferredLanguage(prefLang);
        authApi.updateProfile({ preferred_language: prefLang } as any).catch((err) => {
          console.warn('Language preference profile sync note:', err);
        });
      }
    },
    [user, syncUserPreferredLanguage]
  );

  // Only expose languages with complete UI translations as clickable items in LanguageSelector.
  // Keep state-recommended regional languages first, followed by primary interface options (en, hi, mr).
  const stateLanguages: LanguageOption[] = React.useMemo(() => {
    const rawOptions = getLanguageOptionsForState(user?.state);
    const options: LanguageOption[] = [];
    for (const opt of rawOptions) {
      if (isFullUiLanguageCode(opt.code)) {
        options.push({
          code: opt.code,
          name: opt.name,
          native: opt.native,
          flag: FLAG_FOR_CODE[opt.code] || '🇮🇳',
          isRecommended: opt.isRecommended,
          uiSupport: 'full',
        });
      }
    }

    const currentUi = resolveUiLanguageCode(language);
    const primaryInterfaceCodes: LanguageCode[] = ['en', 'hi', 'mr'];
    for (const requiredCode of [...primaryInterfaceCodes, currentUi]) {
      if (!options.some((o) => o.code === requiredCode)) {
        const meta = LANGUAGE_METADATA[requiredCode];
        options.push({
          code: requiredCode,
          name: meta.name,
          native: meta.native,
          flag: FLAG_FOR_CODE[requiredCode] || '🇮🇳',
          isRecommended: false,
          uiSupport: 'full',
        });
      }
    }
    return options;
  }, [user?.state, language]);

  // Regional codes mapped to the user's state that are supported in AI/Voice but have no full UI pack yet
  const aiOnlyStateLanguages: AiOnlyLanguageNotice[] = React.useMemo(() => {
    const seen = new Set<string>();
    const notices: AiOnlyLanguageNotice[] = [];
    for (const opt of getLanguageOptionsForState(user?.state)) {
      if (opt.uiSupport === 'ai_only' && !seen.has(opt.code)) {
        seen.add(opt.code);
        notices.push({
          code: opt.code,
          name: opt.name,
          native: opt.native,
          uiFallbackCode: opt.uiFallbackCode,
        });
      }
    }
    if (
      isSupportedLanguageCode(preferredLanguage) &&
      LANGUAGE_METADATA[preferredLanguage].uiSupport === 'ai_only' &&
      !seen.has(preferredLanguage)
    ) {
      const meta = LANGUAGE_METADATA[preferredLanguage];
      notices.push({
        code: meta.code,
        name: meta.name,
        native: meta.native,
        uiFallbackCode: meta.uiFallbackCode,
      });
    }
    return notices;
  }, [user?.state, preferredLanguage]);

  // Nested translation helper with fallback + lightweight variable interpolation
  const t = useCallback(
    (
      keyPath: string,
      defaultTextOrVars?: string | TranslationVars,
      vars?: TranslationVars
    ): string => {
      const defaultText =
        typeof defaultTextOrVars === 'string' ? defaultTextOrVars : undefined;
      const resolvedVars =
        typeof defaultTextOrVars === 'object' && defaultTextOrVars !== null
          ? defaultTextOrVars
          : vars;

      const keys = keyPath.split('.');
      const activeDict = getCachedLocale(language);
      const localized = activeDict ? resolveNestedKey(activeDict, keys) : undefined;
      if (localized !== undefined) {
        return interpolate(localized, resolvedVars);
      }

      const enFallback = resolveNestedKey(getEnglishBaseline(), keys);
      if (enFallback !== undefined) {
        return interpolate(enFallback, resolvedVars);
      }

      return interpolate(defaultText || keyPath, resolvedVars);
    },
    [language]
  );

  return (
    <LanguageContext.Provider
      value={{
        language,
        preferredLanguage,
        setLanguage,
        t,
        languages: SUPPORTED_LANGUAGES,
        stateLanguages,
        aiOnlyStateLanguages,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = (): LanguageContextType => {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
};
