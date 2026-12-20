const INTL_LOCALE_BY_CODE: Record<string, string> = {
  en: 'en-IN',
  hi: 'hi-IN-u-nu-latn',
  mr: 'mr-IN-u-nu-latn',
  pa: 'pa-IN-u-nu-latn',
  gu: 'gu-IN-u-nu-latn',
  bn: 'bn-IN-u-nu-latn',
  ta: 'ta-IN-u-nu-latn',
  te: 'te-IN-u-nu-latn',
  kn: 'kn-IN-u-nu-latn',
  ml: 'ml-IN-u-nu-latn',
  or: 'or-IN-u-nu-latn',
  as: 'as-IN-u-nu-latn',
  ur: 'ur-IN-u-nu-latn',
  ne: 'ne-IN-u-nu-latn',
};

export const getIntlLocale = (language: string = 'en'): string => {
  const code = (language || 'en').trim().toLowerCase().split('-')[0];
  return INTL_LOCALE_BY_CODE[code] || 'en-IN';
};

export const formatINR = (amount: number): string => {
  const safe = Number.isFinite(Number(amount)) ? Number(amount) : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(safe);
};

export const formatNumber = (num: number, decimals: number = 0): string => {
  const safe = Number.isFinite(Number(num)) ? Number(num) : 0;
  return new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: decimals,
    minimumFractionDigits: decimals,
  }).format(safe);
};

export const formatDate = (dateString: string, language: string = 'en'): string => {
  try {
    const date = new Date(dateString);
    if (Number.isNaN(date.getTime())) return dateString;
    return new Intl.DateTimeFormat(getIntlLocale(language), {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(date);
  } catch {
    return dateString;
  }
};

export const formatDateTime = (dateString: string, language: string = 'en'): string => {
  try {
    const date = new Date(dateString);
    if (Number.isNaN(date.getTime())) return dateString;
    return new Intl.DateTimeFormat(getIntlLocale(language), {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  } catch {
    return dateString;
  }
};

export const formatTimeOnly = (date: Date | string, language: string = 'en'): string => {
  try {
    const d = date instanceof Date ? date : new Date(date);
    if (Number.isNaN(d.getTime())) return String(date);
    return new Intl.DateTimeFormat(getIntlLocale(language), {
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  } catch {
    return String(date);
  }
};

export const resolveMediaUrl = (url?: string | null): string | undefined => {
  if (!url) return undefined;
  const clean = url.trim();
  if (!clean) return undefined;
  if (/^(https?:|data:image\/)/i.test(clean)) return clean;
  const base = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
  if (!base) return clean;
  return `${base}${clean.startsWith('/') ? '' : '/'}${clean}`;
};
