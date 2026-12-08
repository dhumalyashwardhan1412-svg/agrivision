import { UserRole } from '../types';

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
export function getRoleDisplayLabel(role?: UserRole | string | null): string {
  const normalized = (role || '').toString().toUpperCase();
  switch (normalized) {
    case 'FARMER':
      return 'Farmer Dashboard';
    case 'CUSTOMER':
      return 'Buyer Dashboard';
    case 'SHOPKEEPER':
      return 'Dealer Dashboard';
    case 'ADMIN':
      return 'Admin Dashboard';
    default:
      return 'Dashboard';
  }
}
