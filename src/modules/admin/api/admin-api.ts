import { apiClient } from '@/core/api/client';
import type {
  AdminBooking,
  AdminCourt,
  AdminOrder,
  AdminOverviewResponse,
  AdminProduct,
  BookingStatus,
  OrderStatus,
  PaymentStatus,
  ProductCategory,
} from '../types/admin';

export async function getAdminOverviewApi(): Promise<AdminOverviewResponse> {
  const res = await apiClient.get('/admin/overview');
  return res as unknown as AdminOverviewResponse;
}

export async function getAdminOrdersApi(params?: {
  status?: string;
  search?: string;
}): Promise<AdminOrder[]> {
  const res = await apiClient.get('/admin/orders', { params });
  return res as unknown as AdminOrder[];
}

export async function updateAdminOrderStatusApi(
  orderId: number,
  status: OrderStatus
): Promise<{ message: string; id: number; status: OrderStatus }> {
  const res = await apiClient.patch(`/admin/orders/${orderId}/status`, { status });
  return res as unknown as { message: string; id: number; status: OrderStatus };
}

export async function getAdminBookingsApi(params?: {
  status?: string;
  date?: string;
}): Promise<AdminBooking[]> {
  const res = await apiClient.get('/admin/bookings', { params });
  return res as unknown as AdminBooking[];
}

export async function updateAdminBookingStatusApi(
  bookingId: number,
  payload: { status?: BookingStatus; payment_status?: PaymentStatus }
): Promise<{ message: string; id: number; status: BookingStatus; payment_status: PaymentStatus }> {
  const res = await apiClient.patch(`/admin/bookings/${bookingId}/status`, payload);
  return res as unknown as {
    message: string;
    id: number;
    status: BookingStatus;
    payment_status: PaymentStatus;
  };
}

export async function getAdminProductsApi(): Promise<AdminProduct[]> {
  const res = await apiClient.get('/admin/products');
  return res as unknown as AdminProduct[];
}

export async function createAdminProductApi(payload: {
  name: string;
  brand: string;
  category: ProductCategory;
  price: number;
  original_price?: number | null;
  stock: number;
  specs?: string;
  description?: string;
  image_url?: string;
  status?: 'active' | 'out_of_stock';
}): Promise<{ message: string; id: number }> {
  const res = await apiClient.post('/admin/products', payload);
  return res as unknown as { message: string; id: number };
}

export async function updateAdminProductApi(
  productId: number,
  payload: Partial<{
    name: string;
    brand: string;
    category: ProductCategory;
    price: number;
    original_price: number | null;
    stock: number;
    image_url: string | null;
    status: 'active' | 'out_of_stock';
  }>
): Promise<{ message: string; id: number }> {
  const res = await apiClient.put(`/admin/products/${productId}`, payload);
  return res as unknown as { message: string; id: number };
}

export async function getAdminCourtsApi(): Promise<AdminCourt[]> {
  const res = await apiClient.get('/courts');
  return res as unknown as AdminCourt[];
}

export async function updateAdminCourtApi(
  courtId: number,
  payload: {
    name: string;
    type: string;
    price_per_hour: number;
    status: 'active' | 'maintenance';
  }
): Promise<{ message: string; id: string | number }> {
  const res = await apiClient.put(`/courts/${courtId}`, payload);
  return res as unknown as { message: string; id: string | number };
}
