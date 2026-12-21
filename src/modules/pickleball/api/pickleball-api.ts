import { apiClient } from '@/core/api/client';
import type { Court, BookingInput } from '../types/court';

export interface BookingRecord {
  id: number;
  booking_code?: string;
  user_id: number;
  court_id: number;
  booking_date: string;
  start_time: string;
  end_time: string;
  total_price: number;
  note?: string | null;
  payment_method?: 'pay_at_court' | 'vietqr' | 'vnpay';
  payment_status?: 'unpaid' | 'paid';
  status: 'pending' | 'confirmed' | 'cancelled';
  court_name?: string;
  user_name?: string;
  user_email?: string;
  created_at: string;
}

export interface CreateBookingResponse {
  message: string;
  booking_id: number;
  booking_code?: string;
  total_amount?: number;
  booking: BookingRecord;
  bookings?: BookingRecord[];
  vietqr_url?: string | null;
  bank_account?: {
    bank: string;
    accountNo: string;
    accountName: string;
  } | null;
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
export async function createBooking(input: BookingInput): Promise<CreateBookingResponse> {
  const response = await apiClient.post('/bookings', input);
  return response as unknown as CreateBookingResponse;
}

export interface HourlyWeatherItem {
  temp: number;
  rain_prob: number;
  weather_code: number;
  icon: string;
  label: string;
  is_rainy: boolean;
}

export interface WeatherForecastResponse {
  date: string;
  district: string;
  source: string;
  by_hour: Record<string, HourlyWeatherItem>;
}

// Lấy dự báo thời tiết theo từng giờ cho khu vực sân
export async function getWeatherForecast(
  date: string,
  district?: string | null
): Promise<WeatherForecastResponse> {
  const params: Record<string, string> = { date };
  if (district) params.district = district;
  const response = await apiClient.get('/weather', { params });
  return response as unknown as WeatherForecastResponse;
}
