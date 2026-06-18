import { create } from 'zustand';
import { apiClient } from '../utils/apiClient';
import { User, LoginRequest, LoginResponse } from '../../shared/types';

interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (credentials: LoginRequest) => Promise<{ success: boolean; error?: string }>;
  logout: () => void;
  setUser: (user: User) => void;
  checkAuth: () => Promise<boolean>;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: localStorage.getItem('token'),
  isAuthenticated: !!localStorage.getItem('token'),
  isLoading: false,

  login: async (credentials: LoginRequest) => {
    set({ isLoading: true });
    
    try {
      const response = await apiClient.post<LoginResponse>('/auth/login', credentials, { requireAuth: false });
      
      if (!response.success || !response.data) {
        set({ isLoading: false });
        return { success: false, error: response.error || '登录失败' };
      }

      const { token, user } = response.data;
      
      localStorage.setItem('token', token);
      
      set({
        user,
        token,
        isAuthenticated: true,
        isLoading: false,
      });

      return { success: true };
    } catch (error) {
      set({ isLoading: false });
      return { success: false, error: '网络错误' };
    }
  },

  logout: () => {
    localStorage.removeItem('token');
    set({
      user: null,
      token: null,
      isAuthenticated: false,
    });
  },

  setUser: (user: User) => {
    set({ user });
  },

  checkAuth: async () => {
    const token = localStorage.getItem('token');
    if (!token) {
      set({ isAuthenticated: false, user: null });
      return false;
    }
    
    try {
      const response = await apiClient.get<{ user: User }>('/auth/me');
      if (response.success && response.data) {
        set({ user: response.data.user, isAuthenticated: true });
        return true;
      }
    } catch (e) {
      // Token invalid
    }
    
    localStorage.removeItem('token');
    set({ isAuthenticated: false, user: null, token: null });
    return false;
  },
}));
