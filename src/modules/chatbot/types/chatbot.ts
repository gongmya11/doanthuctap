import type { Product } from '@/modules/store/types/product';

export interface ChatProductCard extends Product {
  match_score?: number;
  reason?: string;
}

export interface ChatOrderSuccessData {
  order_code: string;
  total_amount: number;
  payment_method: 'cod' | 'vietqr' | 'vnpay';
  vietqr_url?: string | null;
  vnpay_url?: string | null;
  product_name: string;
  quantity: number;
  customer_name: string;
  customer_phone: string;
  shipping_address: string;
}

export interface ChatCourtWeather {
  temp: number;
  rain_prob: number;
  weather_code: number;
  icon: string;
  label: string;
  is_rainy: boolean;
}

export interface ChatCourtCard {
  id: number;
  name: string;
  type: string;
  price_per_hour: number;
  address?: string | null;
  district?: string | null;
  amenities?: string | null;
  image_url?: string | null;
  date: string;
  time_slot: string;
  is_available: boolean;
  weather?: ChatCourtWeather | null;
}

export interface ChatOrderCard {
  found: boolean;
  order_code: string;
  customer_name?: string;
  payment_method?: string;
  subtotal?: number;
  shipping_fee?: number;
  total_amount?: number;
  status?: 'pending' | 'paid' | 'shipping' | 'completed' | 'cancelled';
  created_at?: string;
  items?: {
    product_name: string;
    quantity: number;
    price: number;
    total_price: number;
  }[];
}

export interface ChatHistoryItem {
  role: 'user' | 'assistant';
  content: string;
}

export interface ChatApiResponse {
  message_id: string;
  content: string;
  provider_used: string;
  guardrail_status: 'pass' | 'blocked';
  cache_status: 'hit' | 'miss' | 'fast_path' | 'bypass';
  tools_called: string[];
  product_cards: ChatProductCard[];
  court_cards: ChatCourtCard[];
  indoor_suggestion?: ChatCourtCard | null;
  order_card: ChatOrderCard | null;
  suggested_prompts: string[];
  latency_ms: number;
}

export interface ChatMessage extends ChatApiResponse {
  role: 'user' | 'assistant';
  timestamp: number;
  order_form_product?: ChatProductCard | null;
  order_success?: ChatOrderSuccessData | null;
}
