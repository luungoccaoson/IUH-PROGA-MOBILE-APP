import { apiClient } from './api';
import { AuthResponse, User, ApiResponse } from '../types';

export const authService = {
  login: async (email: string, password: string): Promise<AuthResponse> => {
    const response = await apiClient.post<ApiResponse<AuthResponse>>('/auth/login', {
      usernameOrEmail: email,
      password,
    });
    return response.data.data;
  },

  register: async (username: string, email: string, password: string): Promise<AuthResponse> => {
    const response = await apiClient.post<ApiResponse<AuthResponse>>('/auth/register', {
      username,
      email,
      password,
    });
    return response.data.data;
  },

  verifyOtp: async (challengeId: string, otp: string): Promise<AuthResponse> => {
    const response = await apiClient.post<ApiResponse<AuthResponse>>('/auth/verify-otp', {
      challengeId,
      otp,
    });
    return response.data.data;
  },

  resendOtp: async (challengeId: string): Promise<{ data: AuthResponse; message: string }> => {
    const response = await apiClient.post<ApiResponse<AuthResponse>>('/auth/resend-otp', {
      challengeId,
    });
    return {
      data: response.data.data,
      message: response.data.message || 'Đã gửi lại mã OTP tới email của bạn.',
    };
  },

  getProfile: async (): Promise<User> => {
    const response = await apiClient.get<ApiResponse<User>>('/auth/me');
    return response.data.data;
  },

  changePassword: async (currentPassword: string, newPassword: string): Promise<string> => {
    const response = await apiClient.post<ApiResponse<void>>('/auth/change-password', {
      currentPassword,
      newPassword,
    });
    return response.data.message || 'Đổi mật khẩu thành công. Vui lòng đăng nhập lại.';
  },

  logout: async (): Promise<void> => {
    try {
      await apiClient.post('/auth/logout');
    } catch (e) {
      // Ignore logout API failures
    }
  },
};
