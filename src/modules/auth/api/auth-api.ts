import { apiClient } from '@/core/api/client';
import type { LoginInput, RegisterInput, AuthResponse } from '../types/auth';

export async function loginApi(data: LoginInput): Promise<AuthResponse> {
  const response = await apiClient.post('/auth/login', {
    account: data.account || data.email || data.phone,
    email: data.email,
    phone: data.phone,
    password: data.password,
  });
  return response as unknown as AuthResponse;
}

export async function registerApi(data: RegisterInput): Promise<AuthResponse> {
  const response = await apiClient.post('/auth/register', {
    full_name: data.full_name,
    email: data.email,
    phone: data.phone,
    password: data.password,
  });
  return response as unknown as AuthResponse;
}

export async function googleLoginApi(accessToken: string): Promise<AuthResponse> {
  const response = await apiClient.post('/auth/google', {
    access_token: accessToken,
  });
  return response as unknown as AuthResponse;
}
