import { apiClient } from '@/core/api/client';
import type {
  AccountOverviewResponse,
  CustomerBooking,
  CustomerOrder,
  UpdateProfilePayload,
} from '../types/account';
import type { User } from '@/modules/auth/types/auth';

export async function getAccountOverviewApi(): Promise<AccountOverviewResponse> {
  const response = await apiClient.get('/account/overview');
  return response as unknown as AccountOverviewResponse;
}

export async function updateProfileApi(
  payload: UpdateProfilePayload
): Promise<{ message: string; user: User }> {
  const response = await apiClient.put('/account/profile', payload);
  return response as unknown as { message: string; user: User };
}

export async function getMyOrdersApi(): Promise<CustomerOrder[]> {
  const response = await apiClient.get('/account/orders');
  return response as unknown as CustomerOrder[];
}

export async function cancelMyOrderApi(
  orderCode: string
): Promise<{ message: string; order_code: string; status: string }> {
  const response = await apiClient.patch(`/account/orders/${encodeURIComponent(orderCode)}/cancel`);
  return response as unknown as { message: string; order_code: string; status: string };
}

export async function getMyBookingsApi(): Promise<CustomerBooking[]> {
  const response = await apiClient.get('/account/bookings');
  return response as unknown as CustomerBooking[];
}

export async function cancelMyBookingApi(
  bookingId: number
): Promise<{ message: string; id: number; status: string }> {
  const response = await apiClient.patch(`/account/bookings/${bookingId}/cancel`);
  return response as unknown as { message: string; id: number; status: string };
}

export async function lookupOrderByCodeApi(orderCode: string): Promise<CustomerOrder> {
  const response = await apiClient.get(`/orders/${encodeURIComponent(orderCode.trim())}`);
  return response as unknown as CustomerOrder;
}
