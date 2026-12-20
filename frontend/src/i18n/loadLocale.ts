import enTranslations from './locales/en.json';
import {
  FullUiLanguageCode,
  resolveUiLanguageCode,
} from '../utils/indianLanguages';

type TranslationDict = Record<string, any>;

const localeCache: Partial<Record<FullUiLanguageCode, TranslationDict>> = {
  en: enTranslations,
};

const pendingLoads: Partial<Record<FullUiLanguageCode, Promise<TranslationDict>>> = {};

const LOCALE_LOADERS: Record<
  Exclude<FullUiLanguageCode, 'en'>,
  () => Promise<{ default: TranslationDict }>
> = {
  hi: () => import('./locales/hi.json'),
  mr: () => import('./locales/mr.json'),
  pa: () => import('./locales/pa.json'),
  gu: () => import('./locales/gu.json'),
  bn: () => import('./locales/bn.json'),
  ta: () => import('./locales/ta.json'),
  te: () => import('./locales/te.json'),
  kn: () => import('./locales/kn.json'),
  ml: () => import('./locales/ml.json'),
  or: () => import('./locales/or.json'),
  as: () => import('./locales/as.json'),
  ur: () => import('./locales/ur.json'),
  ne: () => import('./locales/ne.json'),
};

export function getCachedLocale(code?: string | null): TranslationDict {
  const resolved = resolveUiLanguageCode(code);
  return localeCache[resolved] || enTranslations;
}

export function getEnglishBaseline(): TranslationDict {
  return enTranslations;
}

export function isLocaleLoaded(code?: string | null): boolean {
  const resolved = resolveUiLanguageCode(code);
  return Boolean(localeCache[resolved]);
}

export async function ensureLocaleLoaded(code?: string | null): Promise<TranslationDict> {
  const resolved = resolveUiLanguageCode(code);
  if (localeCache[resolved]) {
    return localeCache[resolved]!;
  }
  if (pendingLoads[resolved]) {
    return pendingLoads[resolved]!;
  }

  const loader = LOCALE_LOADERS[resolved as Exclude<FullUiLanguageCode, 'en'>];
  if (!loader) {
    return enTranslations;
  }

  const promise = loader()
    .then((mod) => {
      const dict = (mod && 'default' in mod ? mod.default : mod) as TranslationDict;
      localeCache[resolved] = dict;
      return dict;
    })
    .catch((err) => {
      console.warn(`Unable to load locale '${resolved}', using English baseline:`, err);
      return enTranslations;
    })
    .finally(() => {
      delete pendingLoads[resolved];
    });

  pendingLoads[resolved] = promise;
  return promise;
}

export async function preloadInitialLocale(): Promise<void> {
  if (typeof window === 'undefined') return;
  const saved = window.localStorage.getItem('agrivision_language');
  if (saved) {
    await ensureLocaleLoaded(saved);
  }
}
