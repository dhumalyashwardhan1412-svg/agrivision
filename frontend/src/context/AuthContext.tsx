import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { User, UserRole } from '../types';
import { authApi, LoginPayload, RegisterPayload, RegistrationInitResponse } from '../services/authApi';

interface AuthContextType {
  user: User | null;
  token: string | null;
  role: UserRole | null;
  isLoading: boolean;
  login: (payload: LoginPayload) => Promise<any>;
  loginWithGoogle: (credential: string) => Promise<any>;
  register: (payload: RegisterPayload) => Promise<RegistrationInitResponse>;
  logout: () => void;
  quickDemoLogin: (role: UserRole) => Promise<void>;
  refreshUser: () => Promise<void>;
  syncUserPreferredLanguage: (lang: string) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(() => {
    const cached = localStorage.getItem('agrivision_user');
    if (!cached) return null;
    try {
      return JSON.parse(cached) as User;
    } catch {
      localStorage.removeItem('agrivision_user');
      return null;
    }
  });
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('agrivision_token'));
  const [role, setRole] = useState<UserRole | null>(() => {
    const cached = localStorage.getItem('agrivision_role');
    return cached ? (cached as UserRole) : null;
  });
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const fetchCurrentUser = async () => {
    const storedToken = localStorage.getItem('agrivision_token');
    if (!storedToken) {
      setUser(null);
      setRole(null);
      setIsLoading(false);
      return;
    }
    try {
      const userData = await authApi.getMe();
      setUser(userData);
      setRole(userData.role);
      localStorage.setItem('agrivision_user', JSON.stringify(userData));
      localStorage.setItem('agrivision_role', userData.role);
    } catch (err) {
      console.error('Failed to load user profile', err);
      localStorage.removeItem('agrivision_token');
      localStorage.removeItem('agrivision_user');
      localStorage.removeItem('agrivision_role');
      setUser(null);
      setToken(null);
      setRole(null);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchCurrentUser();
  }, []);

  const login = async (payload: LoginPayload) => {
    setIsLoading(true);
    try {
      const res = await authApi.login(payload);
      localStorage.setItem('agrivision_token', res.access_token);
      localStorage.setItem('agrivision_role', res.role);
      setToken(res.access_token);
      setRole(res.role);
      await fetchCurrentUser();
      return res;
    } finally {
      setIsLoading(false);
    }
  };

  const loginWithGoogle = async (credential: string) => {
    setIsLoading(true);
    try {
      const res = await authApi.googleLogin(credential);
      localStorage.setItem('agrivision_token', res.access_token);
      localStorage.setItem('agrivision_role', res.role);
      setToken(res.access_token);
      setRole(res.role);
      await fetchCurrentUser();
      return res;
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (payload: RegisterPayload): Promise<RegistrationInitResponse> => {
    setIsLoading(true);
    try {
      return await authApi.register(payload);
    } finally {
      setIsLoading(false);
    }
  };

  /* Previous single-step register preserved for reference:
    setIsLoading(true);
    try {
      const res = await authApi.register(payload);
      localStorage.setItem('agrivision_token', res.access_token);
      localStorage.setItem('agrivision_role', res.role);
      setToken(res.access_token);
      setRole(res.role);
      await fetchCurrentUser();
    } finally {
      setIsLoading(false);
    }
  };

  */
  const logout = () => {
    localStorage.removeItem('agrivision_token');
    localStorage.removeItem('agrivision_user');
    localStorage.removeItem('agrivision_role');
    setUser(null);
    setToken(null);
    setRole(null);
  };

  const quickDemoLogin = async (demoRole: UserRole) => {
    const creds: Record<UserRole, { email: string; pass: string }> = {
      FARMER: { email: 'farmer@agrivision.com', pass: 'Farmer@123' },
      CUSTOMER: { email: 'customer@agrivision.com', pass: 'Customer@123' },
      SHOPKEEPER: { email: 'shopkeeper@agrivision.com', pass: 'Shop@123' },
      ADMIN: { email: 'admin@agrivision.com', pass: 'Admin@123' },
    };
    const { email, pass } = creds[demoRole];
    await login({ email, password: pass });
  };

  const refreshUser = async () => {
    await fetchCurrentUser();
  };

  const syncUserPreferredLanguage = (lang: string) => {
    setUser((prev) => {
      if (!prev || prev.preferred_language === lang) return prev;
      const updated = { ...prev, preferred_language: lang };
      localStorage.setItem('agrivision_user', JSON.stringify(updated));
      return updated;
    });
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        role,
        isLoading,
        login,
        loginWithGoogle,
        register,
        logout,
        quickDemoLogin,
        refreshUser,
        syncUserPreferredLanguage,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
