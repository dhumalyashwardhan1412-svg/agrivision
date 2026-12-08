import api from './api';
import {
  FarmerProfileSettings,
  FarmerProfileSettingsUpdate,
  FarmerUploadResponse,
} from '../types';

export const farmerProfileApi = {
  getProfile: async (): Promise<FarmerProfileSettings> => {
    const res = await api.get<FarmerProfileSettings>('/farmer/profile');
    return res.data;
  },

  updateProfile: async (payload: FarmerProfileSettingsUpdate): Promise<FarmerProfileSettings> => {
    const res = await api.put<FarmerProfileSettings>('/farmer/profile', payload);
    return res.data;
  },

  uploadProfilePhoto: async (file: File): Promise<FarmerUploadResponse> => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await api.post<FarmerUploadResponse>('/farmer/profile/photo', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
  },

  deleteProfilePhoto: async (): Promise<FarmerUploadResponse> => {
    const res = await api.delete<FarmerUploadResponse>('/farmer/profile/photo');
    return res.data;
  },

  uploadUpiQr: async (file: File): Promise<FarmerUploadResponse> => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await api.post<FarmerUploadResponse>('/farmer/profile/upi-qr', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
  },

  deleteUpiQr: async (): Promise<FarmerUploadResponse> => {
    const res = await api.delete<FarmerUploadResponse>('/farmer/profile/upi-qr');
    return res.data;
  },
};
