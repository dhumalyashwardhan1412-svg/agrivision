import { UserRole } from '../types';

type TranslateFn = (key: string, defaultText?: string) => string;

/**
 * Returns the canonical dashboard home path for a given user role.
 */
export function getDashboardRouteForRole(role?: UserRole | string | null): string {
  const normalized = (role || '').toString().toUpperCase();
  switch (normalized) {
    case 'FARMER':
      return '/farmer';
    case 'CUSTOMER':
      return '/customer';
    case 'SHOPKEEPER':
      return '/shopkeeper';
    case 'ADMIN':
      return '/admin';
    default:
      return '/home';
  }
}

/**
 * Returns a human-readable dashboard label for a given user role.
 */
export function getRoleDisplayLabel(
  role?: UserRole | string | null,
  t?: TranslateFn
): string {
  const normalized = (role || '').toString().toUpperCase();
  const tr = (k: string, def: string) => (t ? t(k, def) : def);
  switch (normalized) {
    case 'FARMER':
      return tr('roles.farmerDashboard', 'Farmer Dashboard');
    case 'CUSTOMER':
      return tr('roles.buyerDashboard', 'Buyer Dashboard');
    case 'SHOPKEEPER':
      return tr('roles.dealerDashboard', 'Dealer Dashboard');
    case 'ADMIN':
      return tr('roles.adminDashboard', 'Admin Dashboard');
    default:
      return tr('roles.dashboard', 'Dashboard');
  }
}
