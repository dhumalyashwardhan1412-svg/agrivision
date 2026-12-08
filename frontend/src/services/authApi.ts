import api from './api';
import { User, UserRole } from '../types';

export interface LoginPayload {
  identifier?: string;
  email?: string;
  password: string;
  role?: UserRole;
}

export interface RoleOption {
  role: UserRole;
  label: string;
}

export interface LoginAccountLookupResponse {
  multiple_accounts: boolean;
  prompt: string;
  roles: RoleOption[];
}

export interface RegisterPayload {
  email: string;
  password: string;
  full_name: string;
  phone_number?: string;
  phone_verification_token?: string;
  role: UserRole;
  preferred_language?: string;
  state?: string;
  district?: string;
  address?: string;
  latitude?: number;
  longitude?: number;
  total_land_area?: number;
  irrigation_source?: string;
  primary_crops?: string;
}

export interface SendOTPResponse {
  request_id: string;
  message: string;
  cooldown_seconds: number;
  expires_in_seconds: number;
  success: boolean;
}

export interface VerifyOTPResponse {
  message: string;
  verification_token: string;
  success: boolean;
}


export interface AuthResponse {
  access_token: string;
  token_type: string;
  role: UserRole;
  user_id: number;
  full_name: string;
  email: string;
}

export interface RegistrationInitResponse {
  success: boolean;
  requires_verification: boolean;
  session_id: string;
  email_masked?: string;
  phone_masked: string;
  email_verified?: boolean;
  phone_verified: boolean;
  account_activated: boolean;
  expires_in_seconds: number;
  email_cooldown_seconds?: number;
  sms_cooldown_seconds: number;
  message: string;
}

export interface VerificationStatusResponse {
  success: boolean;
  session_id: string;
  email_masked?: string;
  phone_masked: string;
  email_verified?: boolean;
  phone_verified: boolean;
  account_activated: boolean;
  email_cooldown_seconds?: number;
  email_expires_in_seconds?: number;
  sms_cooldown_seconds: number;
  sms_expires_in_seconds: number;
  message: string;
}

export interface ChannelResendResponse {
  success: boolean;
  channel: string;
  cooldown_seconds: number;
  expires_in_seconds: number;
  message: string;
}

const requireValidSessionId = (sessionId: string): string => {
  const clean = (sessionId ?? '').trim();
  if (!clean || clean === 'undefined' || clean === 'null') {
    throw new Error('Missing or invalid verification session ID.');
  }
  return clean;
};

export const authApi = {
  lookupLoginAccounts: async (identifier: string): Promise<LoginAccountLookupResponse> => {
    const res = await api.post<LoginAccountLookupResponse>('/auth/login/accounts', { identifier });
    return res.data;
  },

  login: async (payload: LoginPayload): Promise<AuthResponse> => {
    const res = await api.post<AuthResponse>('/auth/login', payload);
    return res.data;
  },

  register: async (payload: RegisterPayload): Promise<RegistrationInitResponse> => {
    const res = await api.post<RegistrationInitResponse>('/auth/register', payload);
    return res.data;
  },

  getVerificationStatus: async (sessionId: string): Promise<VerificationStatusResponse> => {
    const cleanId = requireValidSessionId(sessionId);
    const res = await api.get<VerificationStatusResponse>(`/auth/register/status/${encodeURIComponent(cleanId)}`);
    return res.data;
  },

  verifyEmailOTP: async (sessionId: string, otp: string): Promise<VerificationStatusResponse> => {
    const cleanId = requireValidSessionId(sessionId);
    const res = await api.post<VerificationStatusResponse>('/auth/register/verify-email', {
      session_id: cleanId,
      otp,
    });
    return res.data;
  },

  resendEmailOTP: async (sessionId: string): Promise<ChannelResendResponse> => {
    const cleanId = requireValidSessionId(sessionId);
    const res = await api.post<ChannelResendResponse>('/auth/register/resend-email-otp', {
      session_id: cleanId,
    });
    return res.data;
  },

  verifyMobileOTP: async (sessionId: string, otp: string): Promise<VerificationStatusResponse> => {
    const cleanId = requireValidSessionId(sessionId);
    const res = await api.post<VerificationStatusResponse>('/auth/register/verify-mobile', {
      session_id: cleanId,
      otp,
    });
    return res.data;
  },

  resendMobileOTP: async (sessionId: string): Promise<ChannelResendResponse> => {
    const cleanId = requireValidSessionId(sessionId);
    const res = await api.post<ChannelResendResponse>('/auth/register/resend-mobile-otp', {
      session_id: cleanId,
    });
    return res.data;
  },

  getMe: async (): Promise<User> => {
    const res = await api.get<User>('/auth/me');
    return res.data;
  },

  updateProfile: async (payload: Partial<User>): Promise<User> => {
    const res = await api.put<User>('/auth/profile', payload);
    return res.data;
  },

  forgotPassword: async (email: string): Promise<{ message: string; success: boolean }> => {
    const res = await api.post<{ message: string; success: boolean }>('/auth/forgot-password', { email });
    return res.data;
  },

  resetPassword: async (payload: { token: string; new_password: string; confirm_password?: string }): Promise<{ message: string; success: boolean }> => {
    const res = await api.post<{ message: string; success: boolean }>('/auth/reset-password', payload);
    return res.data;
  },

  googleLogin: async (credential: string): Promise<AuthResponse> => {
    const res = await api.post<AuthResponse>('/auth/google', { credential });
    return res.data;
  },

  sendOTP: async (phoneNumber: string): Promise<SendOTPResponse> => {
    const res = await api.post<SendOTPResponse>('/auth/otp/send', { phone_number: phoneNumber });
    return res.data;
  },

  verifyOTP: async (phoneNumber: string, requestId: string, otp: string): Promise<VerifyOTPResponse> => {
    const res = await api.post<VerifyOTPResponse>('/auth/otp/verify', {
      phone_number: phoneNumber,
      request_id: requestId,
      otp,
    });
    return res.data;
  }
};
