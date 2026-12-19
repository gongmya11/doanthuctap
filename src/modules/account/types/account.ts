import type { User } from '@/modules/auth/types/auth';

export type MembershipTierKey = 'bronze' | 'silver' | 'gold' | 'platinum';

export interface MembershipTierInfo {
  key: MembershipTierKey;
  label: string;
  title: string;
  min_spent: number;
  discount_percent: number;
  benefits: string[];
}

export interface MembershipSummary {
  current_tier: MembershipTierKey;
  tier_label: string;
  tier_title: string;
  discount_percent: number;
  loyalty_points: number;
  total_spent: number;
  orders_spent: number;
  bookings_spent: number;
  next_tier: {
    key: MembershipTierKey;
    label: string;
    title: string;
    min_spent: number;
  } | null;
  amount_to_next_tier: number;
  progress_percent: number;
  benefits: string[];
  all_tiers: MembershipTierInfo[];
}

export interface AccountStats {
  total_orders: number;
  valid_orders: number;
  cancelled_orders: number;
  active_orders: number;
  total_bookings: number;
  total_spent: number;
}

export interface AiCustomerProfile {
  model_status: string;
  potential_score: number;
  potential_segment: 'new' | 'standard' | 'high_potential' | 'vip_at_risk';
  rfm_features: {
    recency_days: number | null;
    order_frequency: number;
    booking_frequency: number;
    monetary_total: number;
    avg_order_value: number;
    cancel_rate: number;
    favorite_category: string | null;
    favorite_court_type: string | null;
  };
}

export interface AccountOverviewResponse {
  user: User;
  membership: MembershipSummary;
  stats: AccountStats;
  ai_profile: AiCustomerProfile;
}

export interface OrderItemDetail {
  id: number;
  order_id: number;
  product_id: number | null;
  product_name: string;
  quantity: number;
  price: number;
  total_price: number;
  image_url?: string | null;
}

export interface CustomerOrder {
  id: number;
  order_code: string;
  customer_name: string;
  customer_phone: string;
  customer_email?: string | null;
  shipping_address: string;
  note?: string | null;
  payment_method: 'vietqr' | 'cod' | 'vnpay';
  subtotal: number;
  shipping_fee: number;
  total_amount: number;
  status: 'pending' | 'paid' | 'shipping' | 'completed' | 'cancelled';
  created_at: string;
  items: OrderItemDetail[];
}

export interface CustomerBooking {
  id: number;
  booking_code?: string | null;
  court_id: number;
  booking_date: string;
  start_time: string;
  end_time: string;
  total_price: number;
  note?: string | null;
  payment_method?: 'pay_at_court' | 'vietqr' | 'vnpay';
  payment_status?: 'unpaid' | 'paid';
  status: 'pending' | 'confirmed' | 'cancelled';
  created_at: string;
  court_name?: string;
  court_type?: string;
  court_address?: string | null;
  court_district?: string | null;
}

export interface UpdateProfilePayload {
  full_name: string;
  phone?: string | null;
  default_address?: string | null;
  preferred_district?: string | null;
  skill_level?: 'newbie' | 'intermediate' | 'advanced';
  play_frequency?: string | null;
}
