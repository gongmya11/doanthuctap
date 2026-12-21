export type OrderStatus = 'pending' | 'paid' | 'shipping' | 'completed' | 'cancelled';
export type BookingStatus = 'pending' | 'confirmed' | 'cancelled';
export type PaymentStatus = 'unpaid' | 'paid';
export type ProductCategory = 'paddles' | 'balls' | 'shoes_bags' | 'bags' | 'accessories';

export interface AdminCustomerInsight {
  id: number;
  full_name: string;
  email: string;
  phone?: string | null;
  preferred_district?: string | null;
  skill_level: 'newbie' | 'intermediate' | 'advanced';
  membership_tier: 'bronze' | 'silver' | 'gold' | 'platinum';
  loyalty_points: number;
  valid_orders: number;
  cancelled_orders: number;
  valid_bookings: number;
  orders_spent: number;
  bookings_spent: number;
  total_spent: number;
  avg_order_value: number;
  recency_days: number | null;
  potential_score: number;
  potential_segment: 'new' | 'standard' | 'high_potential' | 'vip_at_risk';
  created_at: string;
}

export interface AdminOverviewResponse {
  revenue: {
    total: number;
    orders: number;
    bookings: number;
  };
  orders: {
    total: number;
    pending: number;
    processing: number;
    completed: number;
    cancelled: number;
  };
  bookings: {
    total: number;
    pending: number;
    confirmed: number;
    cancelled: number;
  };
  catalog: {
    total_products: number;
    active_products: number;
    total_courts: number;
    active_courts: number;
    total_customers: number;
    high_potential_customers: number;
  };
  customers: AdminCustomerInsight[];
}

export interface AdminOrderItem {
  id: number;
  order_id: number;
  product_id: number | null;
  product_name: string;
  quantity: number;
  price: number;
  total_price: number;
  image_url?: string | null;
}

export interface AdminOrder {
  id: number;
  order_code: string;
  user_id: number | null;
  customer_name: string;
  customer_phone: string;
  customer_email?: string | null;
  shipping_address: string;
  note?: string | null;
  payment_method: 'vietqr' | 'cod' | 'vnpay';
  subtotal: number;
  shipping_fee: number;
  total_amount: number;
  status: OrderStatus;
  created_at: string;
  items: AdminOrderItem[];
}

export interface AdminBooking {
  id: number;
  booking_code?: string | null;
  user_id: number;
  court_id: number;
  booking_date: string;
  start_time: string;
  end_time: string;
  total_price: number;
  note?: string | null;
  payment_method?: 'pay_at_court' | 'vietqr' | 'vnpay';
  payment_status?: PaymentStatus;
  status: BookingStatus;
  created_at: string;
  court_name?: string;
  court_type?: string;
  court_district?: string | null;
  user_name?: string;
  user_email?: string;
  user_phone?: string | null;
}

export interface AdminProduct {
  id: number;
  name: string;
  brand: string;
  category: ProductCategory;
  price: number;
  original_price?: number | null;
  stock: number;
  description?: string | null;
  specs?: string | null;
  image_url?: string | null;
  status: 'active' | 'out_of_stock';
}

export interface AdminCourt {
  id: number;
  name: string;
  type: string;
  price_per_hour: number;
  status: 'active' | 'maintenance';
  address?: string | null;
  district?: string | null;
}
