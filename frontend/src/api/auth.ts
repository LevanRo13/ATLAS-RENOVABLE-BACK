import { apiClient } from './client';
import type { AuthResponse, User } from '../types';

export const authApi = {
  async register(payload: { email: string; name: string; password: string }): Promise<AuthResponse> {
    const { data } = await apiClient.post<AuthResponse>('/auth/register', payload);
    return data;
  },

  async login(payload: { email: string; password: string }): Promise<AuthResponse> {
    const { data } = await apiClient.post<AuthResponse>('/auth/login', payload);
    return data;
  },

  async logout(): Promise<{ loggedOut: boolean }> {
    const { data } = await apiClient.post<{ loggedOut: boolean }>('/auth/logout');
    return data;
  },

  async me(): Promise<User> {
    const { data } = await apiClient.get<User>('/auth/me');
    return data;
  },
};
