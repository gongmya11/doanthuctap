import { apiClient } from '@/core/api/client';
import type { Court, BookingInput } from '../types/court';

export interface BookingRecord {
  id: number;
  user_id: number;
  court_id: number;
  booking_date: string;
  start_time: string;
  end_time: string;
  total_price: number;
  status: 'pending' | 'confirmed' | 'cancelled';
  court_name?: string;
  user_name?: string;
  user_email?: string;
  created_at: string;
}

// Lấy danh sách toàn bộ sân Pickleball
export async function listCourts(): Promise<Court[]> {
  const response = await apiClient.get('/courts');
  return response as unknown as Court[];
}

// Lấy chi tiết 1 sân
export async function getCourtById(id: number): Promise<Court> {
  const response = await apiClient.get(`/courts/${id}`);
  return response as unknown as Court;
}

// Lấy danh sách đơn đặt theo sân và ngày
export async function listBookings(courtId?: number, bookingDate?: string): Promise<BookingRecord[]> {
  const params: Record<string, string | number> = {};
  if (courtId) params.court_id = courtId;
  if (bookingDate) params.booking_date = bookingDate;

  const response = await apiClient.get('/bookings', { params });
  return response as unknown as BookingRecord[];
}

// Gửi request tạo lịch đặt sân mới lên server
export async function createBooking(input: BookingInput): Promise<{ message: string; booking_id: number; booking: BookingRecord }> {
  const response = await apiClient.post('/bookings', input);
  return response as unknown as { message: string; booking_id: number; booking: BookingRecord };
}
