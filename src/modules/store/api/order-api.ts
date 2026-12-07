import { apiClient } from '@/core/api/client';

export interface CreateOrderPayload {
  customer_name: string;
  customer_phone: string;
  customer_email?: string;
  shipping_address: string;
  note?: string;
  payment_method: 'vietqr' | 'cod' | 'vnpay';
  items: {
    product_id: number;
    product_name: string;
    quantity: number;
    price: number;
    image_url?: string | null;
  }[];
  shipping_fee?: number;
  discount_amount?: number;
}

export interface OrderResponse {
  message: string;
  order_id: number;
  order_code: string;
  subtotal: number;
  shipping_fee: number;
  total_amount: number;
  payment_method: 'vietqr' | 'cod' | 'vnpay';
  status?: string;
  vietqr_url?: string | null;
  vnpay_url?: string | null;
  bank_account?: {
    bank: string;
    accountNo: string;
    accountName: string;
  } | null;
}

export async function createOrderApi(payload: CreateOrderPayload): Promise<OrderResponse> {
  const response = await apiClient.post('/orders', payload);
  return response as unknown as OrderResponse;
}

export async function getOrderByCodeApi(code: string) {
  const response = await apiClient.get(`/orders/${code}`);
  return response as unknown as any;
}

