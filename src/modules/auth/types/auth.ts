import { z } from 'zod';

export const loginSchema = z.object({
  account: z.string().min(1, 'Vui lòng nhập Email hoặc Số điện thoại'),
  password: z.string().min(6, 'Mật khẩu phải có ít nhất 6 ký tự'),
  rememberMe: z.boolean().optional(),
});

export type LoginInput = {
  email?: string;
  phone?: string;
  account?: string;
  password: string;
  rememberMe?: boolean;
};

export const registerSchema = z.object({
  full_name: z.string().min(2, 'Họ và tên phải có ít nhất 2 ký tự'),
  phone: z.string().min(9, 'Số điện thoại không hợp lệ'),
  email: z.string().min(1, 'Vui lòng nhập email').email('Địa chỉ email không hợp lệ'),
  password: z.string().min(6, 'Mật khẩu phải có ít nhất 6 ký tự'),
  confirmPassword: z.string().min(6, 'Vui lòng xác nhận mật khẩu'),
}).refine((data) => data.password === data.confirmPassword, {
  message: 'Mật khẩu xác nhận không khớp',
  path: ['confirmPassword'],
});

export type RegisterInput = z.infer<typeof registerSchema>;

export interface User {
  id: number;
  full_name: string;
  email: string;
  phone?: string | null;
  role: 'customer' | 'owner' | 'admin';
  default_address?: string | null;
  preferred_district?: string | null;
  skill_level?: 'newbie' | 'intermediate' | 'advanced';
  play_frequency?: string | null;
  loyalty_points?: number;
  membership_tier?: 'bronze' | 'silver' | 'gold' | 'platinum';
  potential_score?: number;
  potential_segment?: 'new' | 'standard' | 'high_potential' | 'vip_at_risk';
  created_at?: string;
}

export interface AuthResponse {
  message: string;
  user: User;
  token: string;
}
