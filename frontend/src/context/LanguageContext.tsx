import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import enTranslations from '../i18n/locales/en.json';
import hiTranslations from '../i18n/locales/hi.json';
import mrTranslations from '../i18n/locales/mr.json';
import { useAuth } from './AuthContext';
import { authApi } from '../services/authApi';
import {
  SUPPORTED_LANGUAGE_CODES,
  SupportedLanguageCode,
  LANGUAGE_METADATA,
  getLanguageOptionsForState,
  normalizeLanguageCode,
  isSupportedLanguageCode,
} from '../utils/indianLanguages';

export type LanguageCode = SupportedLanguageCode;

export interface LanguageOption {
  code: LanguageCode;
  name: string;
  native: string;
  flag: string;
  isRecommended?: boolean;
}

const FLAG_FOR_CODE: Record<string, string> = {
  en: '🇬🇧',
};

export const SUPPORTED_LANGUAGES: LanguageOption[] = SUPPORTED_LANGUAGE_CODES.map((code) => ({
  code,
  name: LANGUAGE_METADATA[code].name,
  native: LANGUAGE_METADATA[code].native,
  flag: FLAG_FOR_CODE[code] || '🇮🇳',
}));

const translations: Record<string, any> = {
  en: enTranslations,
  hi: hiTranslations,
  mr: mrTranslations
};

interface LanguageContextType {
  language: LanguageCode;
  setLanguage: (lang: string, persistProfile?: boolean) => void;
  t: (keyPath: string, defaultText?: string) => string;
  languages: LanguageOption[];
  stateLanguages: LanguageOption[];
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export const LanguageProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  
  const [language, setLanguageState] = useState<LanguageCode>(() => {
    const saved = localStorage.getItem('agrivision_language');
    if (isSupportedLanguageCode(saved)) {
      return normalizeLanguageCode(saved, 'en');
    }
    return 'en';
  });

  // Synchronize when authenticated user logs in with saved preferred_language
  useEffect(() => {
    if (user?.preferred_language && isSupportedLanguageCode(user.preferred_language)) {
      const userLang = normalizeLanguageCode(user.preferred_language, 'en');
      if (userLang !== language) {
        setLanguageState(userLang);
        localStorage.setItem('agrivision_language', userLang);
      }
    }
  }, [user]);

  const setLanguage = (rawLang: string, persistProfile: boolean = true) => {
    const lang = normalizeLanguageCode(rawLang, 'en');
    setLanguageState(lang);
    localStorage.setItem('agrivision_language', lang);

    // Sync with backend user profile only when authenticated and requested
    if (persistProfile && user) {
      authApi.updateProfile({ preferred_language: lang } as any).catch((err) => {
        console.warn('Language preference profile sync note:', err);
      });
    }
  };

  const stateLanguages: LanguageOption[] = React.useMemo(() => {
    const options = getLanguageOptionsForState(user?.state).map((opt) => ({
      code: opt.code,
      name: opt.name,
      native: opt.native,
      flag: FLAG_FOR_CODE[opt.code] || '🇮🇳',
      isRecommended: opt.isRecommended,
    }));
    const currentNormalized = normalizeLanguageCode(language, 'en');
    if (!options.some((o) => o.code === currentNormalized)) {
      const meta = LANGUAGE_METADATA[currentNormalized];
      options.push({
        code: meta.code,
        name: meta.name,
        native: meta.native,
        flag: FLAG_FOR_CODE[meta.code] || '🇮🇳',
        isRecommended: false,
      });
    }
    return options;
  }, [user?.state, language]);

  // Nested translation helper
  const t = (keyPath: string, defaultText?: string): string => {
    const keys = keyPath.split('.');
    
    // 1. Try current language if full UI dictionary exists
    let current: any = translations[language];
    for (const k of keys) {
      if (current && typeof current === 'object' && k in current) {
        current = current[k];
      } else {
        current = undefined;
        break;
      }
    }

    if (typeof current === 'string') return current;

    // 2. Fallback to English
    let enFallback: any = translations.en;
    for (const k of keys) {
      if (enFallback && typeof enFallback === 'object' && k in enFallback) {
        enFallback = enFallback[k];
      } else {
        enFallback = undefined;
        break;
      }
    }

    if (typeof enFallback === 'string') return enFallback;

    // 3. Fallback to provided default or keyPath
    return defaultText || keyPath;
  };

  return (
    <LanguageContext.Provider
      value={{ language, setLanguage, t, languages: SUPPORTED_LANGUAGES, stateLanguages }}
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
