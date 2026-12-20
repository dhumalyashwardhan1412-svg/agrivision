/**
 * Canonical Indian States & Union Territories to language mapping.
 *
 * Enforces a strict supported-language-code allowlist shared with backend
 * validation, AI AgriGuide prompts, and browser Voice speech hooks.
 */

export const SUPPORTED_LANGUAGE_CODES = [
  'en',
  'hi',
  'mr',
  'pa',
  'gu',
  'bn',
  'ta',
  'te',
  'kn',
  'ml',
  'or',
  'as',
  'ur',
  'ne',
  'kok',
  'ks',
  'doi',
  'mni',
  'sat',
  'brx',
  'lus',
  'kha',
] as const;

export type SupportedLanguageCode = (typeof SUPPORTED_LANGUAGE_CODES)[number];

export const FULL_UI_LANGUAGE_CODES = [
  'en',
  'hi',
  'mr',
  'pa',
  'gu',
  'bn',
  'ta',
  'te',
  'kn',
  'ml',
  'or',
  'as',
  'ur',
  'ne',
] as const;

export type FullUiLanguageCode = (typeof FULL_UI_LANGUAGE_CODES)[number];

export interface LanguageMetadata {
  code: SupportedLanguageCode;
  name: string;
  native: string;
  speechLocale: string;
  /** Whether Chromium/Android TTS commonly provides native or Indic fallback voices */
  voiceAvailability: 'common' | 'regional' | 'limited';
  /** Whether a complete UI locale dictionary exists vs AI/Voice advisory only */
  uiSupport: 'full' | 'ai_only';
  /** Complete UI language used when a user's regional preference is AI/Voice-only */
  uiFallbackCode: FullUiLanguageCode;
}

export interface StateLanguageRule {
  state: string;
  kind: 'STATE' | 'UT';
  primaryLanguage: SupportedLanguageCode;
  additionalLanguages: SupportedLanguageCode[];
}

export interface StateLanguageOption extends LanguageMetadata {
  isRecommended: boolean;
  isPrimaryRegional: boolean;
}

export const LANGUAGE_METADATA: Record<SupportedLanguageCode, LanguageMetadata> = {
  en: { code: 'en', name: 'English', native: 'English', speechLocale: 'en-IN', voiceAvailability: 'common', uiSupport: 'full', uiFallbackCode: 'en' },
  hi: { code: 'hi', name: 'Hindi', native: 'हिन्दी', speechLocale: 'hi-IN', voiceAvailability: 'common', uiSupport: 'full', uiFallbackCode: 'hi' },
  mr: { code: 'mr', name: 'Marathi', native: 'मराठी', speechLocale: 'mr-IN', voiceAvailability: 'regional', uiSupport: 'full', uiFallbackCode: 'mr' },
  pa: { code: 'pa', name: 'Punjabi', native: 'ਪੰਜਾਬੀ', speechLocale: 'pa-IN', voiceAvailability: 'regional', uiSupport: 'full', uiFallbackCode: 'pa' },
  gu: { code: 'gu', name: 'Gujarati', native: 'ગુજરાતી', speechLocale: 'gu-IN', voiceAvailability: 'regional', uiSupport: 'full', uiFallbackCode: 'gu' },
  bn: { code: 'bn', name: 'Bengali', native: 'বাংলা', speechLocale: 'bn-IN', voiceAvailability: 'regional', uiSupport: 'full', uiFallbackCode: 'bn' },
  ta: { code: 'ta', name: 'Tamil', native: 'தமிழ்', speechLocale: 'ta-IN', voiceAvailability: 'regional', uiSupport: 'full', uiFallbackCode: 'ta' },
  te: { code: 'te', name: 'Telugu', native: 'తెలుగు', speechLocale: 'te-IN', voiceAvailability: 'regional', uiSupport: 'full', uiFallbackCode: 'te' },
  kn: { code: 'kn', name: 'Kannada', native: 'ಕನ್ನಡ', speechLocale: 'kn-IN', voiceAvailability: 'regional', uiSupport: 'full', uiFallbackCode: 'kn' },
  ml: { code: 'ml', name: 'Malayalam', native: 'മലയാളം', speechLocale: 'ml-IN', voiceAvailability: 'regional', uiSupport: 'full', uiFallbackCode: 'ml' },
  or: { code: 'or', name: 'Odia', native: 'ଓଡ଼ିଆ', speechLocale: 'or-IN', voiceAvailability: 'limited', uiSupport: 'full', uiFallbackCode: 'or' },
  as: { code: 'as', name: 'Assamese', native: 'অসমীয়া', speechLocale: 'as-IN', voiceAvailability: 'limited', uiSupport: 'full', uiFallbackCode: 'as' },
  ur: { code: 'ur', name: 'Urdu', native: 'اردو', speechLocale: 'ur-IN', voiceAvailability: 'regional', uiSupport: 'full', uiFallbackCode: 'ur' },
  ne: { code: 'ne', name: 'Nepali', native: 'नेपाली', speechLocale: 'ne-NP', voiceAvailability: 'limited', uiSupport: 'full', uiFallbackCode: 'ne' },
  kok: { code: 'kok', name: 'Konkani', native: 'कोंकणी', speechLocale: 'kok-IN', voiceAvailability: 'limited', uiSupport: 'ai_only', uiFallbackCode: 'mr' },
  ks: { code: 'ks', name: 'Kashmiri', native: 'کٲشُر', speechLocale: 'ks-IN', voiceAvailability: 'limited', uiSupport: 'ai_only', uiFallbackCode: 'ur' },
  doi: { code: 'doi', name: 'Dogri', native: 'डोगरी', speechLocale: 'doi-IN', voiceAvailability: 'limited', uiSupport: 'ai_only', uiFallbackCode: 'hi' },
  mni: { code: 'mni', name: 'Manipuri', native: 'ꯃꯩꯇꯩꯂꯣꯟ', speechLocale: 'mni-IN', voiceAvailability: 'limited', uiSupport: 'ai_only', uiFallbackCode: 'en' },
  sat: { code: 'sat', name: 'Santali', native: 'ᱥᱟᱱᱛᱟᱲᱤ', speechLocale: 'sat-IN', voiceAvailability: 'limited', uiSupport: 'ai_only', uiFallbackCode: 'hi' },
  brx: { code: 'brx', name: 'Bodo', native: 'बड़ो', speechLocale: 'brx-IN', voiceAvailability: 'limited', uiSupport: 'ai_only', uiFallbackCode: 'as' },
  lus: { code: 'lus', name: 'Mizo', native: 'Mizo ṭawng', speechLocale: 'lus-IN', voiceAvailability: 'limited', uiSupport: 'ai_only', uiFallbackCode: 'en' },
  kha: { code: 'kha', name: 'Khasi', native: 'Ka Ktien Khasi', speechLocale: 'kha-IN', voiceAvailability: 'limited', uiSupport: 'ai_only', uiFallbackCode: 'en' },
};

// All 28 Indian States + 8 Union Territories
export const STATE_LANGUAGE_RULES: StateLanguageRule[] = [
  // 28 States
  { state: 'Andhra Pradesh', kind: 'STATE', primaryLanguage: 'te', additionalLanguages: ['ur'] },
  { state: 'Arunachal Pradesh', kind: 'STATE', primaryLanguage: 'en', additionalLanguages: ['as'] },
  { state: 'Assam', kind: 'STATE', primaryLanguage: 'as', additionalLanguages: ['bn', 'brx'] },
  { state: 'Bihar', kind: 'STATE', primaryLanguage: 'hi', additionalLanguages: ['ur'] },
  { state: 'Chhattisgarh', kind: 'STATE', primaryLanguage: 'hi', additionalLanguages: [] },
  { state: 'Goa', kind: 'STATE', primaryLanguage: 'kok', additionalLanguages: ['mr'] },
  { state: 'Gujarat', kind: 'STATE', primaryLanguage: 'gu', additionalLanguages: [] },
  { state: 'Haryana', kind: 'STATE', primaryLanguage: 'hi', additionalLanguages: ['pa'] },
  { state: 'Himachal Pradesh', kind: 'STATE', primaryLanguage: 'hi', additionalLanguages: ['pa'] },
  { state: 'Jharkhand', kind: 'STATE', primaryLanguage: 'hi', additionalLanguages: ['sat', 'bn', 'ur'] },
  { state: 'Karnataka', kind: 'STATE', primaryLanguage: 'kn', additionalLanguages: ['ur', 'mr'] },
  { state: 'Kerala', kind: 'STATE', primaryLanguage: 'ml', additionalLanguages: ['ta'] },
  { state: 'Madhya Pradesh', kind: 'STATE', primaryLanguage: 'hi', additionalLanguages: ['mr', 'ur'] },
  { state: 'Maharashtra', kind: 'STATE', primaryLanguage: 'mr', additionalLanguages: [] },
  { state: 'Manipur', kind: 'STATE', primaryLanguage: 'mni', additionalLanguages: [] },
  { state: 'Meghalaya', kind: 'STATE', primaryLanguage: 'kha', additionalLanguages: ['bn'] },
  { state: 'Mizoram', kind: 'STATE', primaryLanguage: 'lus', additionalLanguages: [] },
  { state: 'Nagaland', kind: 'STATE', primaryLanguage: 'en', additionalLanguages: ['as'] },
  { state: 'Odisha', kind: 'STATE', primaryLanguage: 'or', additionalLanguages: [] },
  { state: 'Punjab', kind: 'STATE', primaryLanguage: 'pa', additionalLanguages: [] },
  { state: 'Rajasthan', kind: 'STATE', primaryLanguage: 'hi', additionalLanguages: ['gu', 'pa'] },
  { state: 'Sikkim', kind: 'STATE', primaryLanguage: 'ne', additionalLanguages: [] },
  { state: 'Tamil Nadu', kind: 'STATE', primaryLanguage: 'ta', additionalLanguages: [] },
  { state: 'Telangana', kind: 'STATE', primaryLanguage: 'te', additionalLanguages: ['ur', 'mr'] },
  { state: 'Tripura', kind: 'STATE', primaryLanguage: 'bn', additionalLanguages: ['kok'] },
  { state: 'Uttar Pradesh', kind: 'STATE', primaryLanguage: 'hi', additionalLanguages: ['ur'] },
  { state: 'Uttarakhand', kind: 'STATE', primaryLanguage: 'hi', additionalLanguages: ['ur', 'pa'] },
  { state: 'West Bengal', kind: 'STATE', primaryLanguage: 'bn', additionalLanguages: ['ne', 'sat'] },
  // 8 Union Territories
  { state: 'Andaman and Nicobar Islands', kind: 'UT', primaryLanguage: 'bn', additionalLanguages: ['ta', 'te'] },
  { state: 'Chandigarh', kind: 'UT', primaryLanguage: 'pa', additionalLanguages: [] },
  { state: 'Dadra and Nagar Haveli and Daman and Diu', kind: 'UT', primaryLanguage: 'gu', additionalLanguages: ['mr', 'kok'] },
  { state: 'Delhi', kind: 'UT', primaryLanguage: 'hi', additionalLanguages: ['pa', 'ur'] },
  { state: 'Jammu and Kashmir', kind: 'UT', primaryLanguage: 'ks', additionalLanguages: ['doi', 'ur', 'pa'] },
  { state: 'Ladakh', kind: 'UT', primaryLanguage: 'hi', additionalLanguages: ['ur', 'ks'] },
  { state: 'Lakshadweep', kind: 'UT', primaryLanguage: 'ml', additionalLanguages: [] },
  { state: 'Puducherry', kind: 'UT', primaryLanguage: 'ta', additionalLanguages: ['te', 'ml'] },
];

export const ALL_INDIAN_STATES_AND_UTS: string[] = STATE_LANGUAGE_RULES.map((r) => r.state);

const STATE_ALIASES: Record<string, string> = {
  'nct of delhi': 'delhi',
  'new delhi': 'delhi',
  orissa: 'odisha',
  pondicherry: 'puducherry',
  uttaranchal: 'uttarakhand',
  'jammu & kashmir': 'jammu and kashmir',
  'j&k': 'jammu and kashmir',
  'andaman & nicobar': 'andaman and nicobar islands',
  'andaman & nicobar islands': 'andaman and nicobar islands',
  'dadra and nagar haveli': 'dadra and nagar haveli and daman and diu',
  'daman and diu': 'dadra and nagar haveli and daman and diu',
  'dadra & nagar haveli and daman & diu': 'dadra and nagar haveli and daman and diu',
};

const STATE_LOOKUP: Record<string, StateLanguageRule> = Object.fromEntries(
  STATE_LANGUAGE_RULES.map((rule) => [rule.state.toLowerCase(), rule])
);

const SUPPORTED_SET = new Set<string>(SUPPORTED_LANGUAGE_CODES);
const FULL_UI_SET = new Set<string>(FULL_UI_LANGUAGE_CODES);

/**
 * Checks whether a code has a complete interface translation dictionary.
 */
export function isFullUiLanguageCode(code?: string | null): code is FullUiLanguageCode {
  if (!code) return false;
  return FULL_UI_SET.has(code.trim().toLowerCase().split('-')[0]);
}

/**
 * Resolves any supported language code to the active UI dictionary code
 * without altering the user's saved AI/Voice preference.
 */
export function resolveUiLanguageCode(code?: string | null): FullUiLanguageCode {
  const normalized = normalizeLanguageCode(code, 'en');
  return LANGUAGE_METADATA[normalized].uiFallbackCode;
}

/**
 * Checks whether a code belongs to the strict supported language allowlist.
 */
export function isSupportedLanguageCode(code?: string | null): code is SupportedLanguageCode {
  if (!code) return false;
  return SUPPORTED_SET.has(code.trim().toLowerCase());
}

/**
 * Normalizes a user-saved or URL language code to a strict allowlisted code.
 */
export function normalizeLanguageCode(
  code?: string | null,
  fallback: SupportedLanguageCode = 'en'
): SupportedLanguageCode {
  if (!code) return fallback;
  const normalized = code.trim().toLowerCase().split('-')[0];
  return SUPPORTED_SET.has(normalized) ? (normalized as SupportedLanguageCode) : fallback;
}

/**
 * Resolves an entered or selected Indian State / Union Territory name.
 */
export function resolveStateRule(stateName?: string | null): StateLanguageRule | null {
  if (!stateName) return null;
  const cleaned = stateName.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!cleaned) return null;
  const canonical = STATE_ALIASES[cleaned] || cleaned;
  return STATE_LOOKUP[canonical] || null;
}

/**
 * Returns the primary recommended language code for a state (defaults to 'en' if unknown).
 */
export function getPrimaryLanguageForState(stateName?: string | null): SupportedLanguageCode {
  const rule = resolveStateRule(stateName);
  return rule ? rule.primaryLanguage : 'en';
}

/**
 * Returns ordered language options for a state:
 * 1. State's recommended primary regional language (first / default)
 * 2. Hindi ('hi')
 * 3. English ('en')
 * 4. Relevant additional co-spoken regional languages for that state
 */
export function getLanguageOptionsForState(stateName?: string | null): StateLanguageOption[] {
  const rule = resolveStateRule(stateName);
  const orderedCodes: SupportedLanguageCode[] = [];

  if (rule) {
    orderedCodes.push(rule.primaryLanguage);
    for (const base of ['hi', 'en'] as SupportedLanguageCode[]) {
      if (!orderedCodes.includes(base)) {
        orderedCodes.push(base);
      }
    }
    for (const extra of rule.additionalLanguages) {
      if (!orderedCodes.includes(extra)) {
        orderedCodes.push(extra);
      }
    }
  } else {
    orderedCodes.push('en', 'hi', 'mr');
  }

  return orderedCodes.map((code, idx) => ({
    ...LANGUAGE_METADATA[code],
    isRecommended: Boolean(rule && idx === 0),
    isPrimaryRegional: Boolean(rule && code === rule.primaryLanguage),
  }));
}

/**
 * Returns metadata for a strict supported language code.
 */
export function getLanguageMetadata(code?: string | null): LanguageMetadata {
  return LANGUAGE_METADATA[normalizeLanguageCode(code, 'en')];
}

/**
 * Resolves a BCP-47 speech locale for STT/TTS from any strict language code.
 */
export function getSpeechLocaleForLanguage(code?: string | null): string {
  return getLanguageMetadata(code).speechLocale;
}
