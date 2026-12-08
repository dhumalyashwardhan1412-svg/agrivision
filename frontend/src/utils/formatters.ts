export const formatINR = (amount: number): string => {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
};

export const formatNumber = (num: number, decimals: number = 0): string => {
  return new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: decimals,
    minimumFractionDigits: decimals,
  }).format(num);
};

export const formatDate = (dateString: string): string => {
  try {
    const date = new Date(dateString);
    return new Intl.DateTimeFormat('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(date);
  } catch {
    return dateString;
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
