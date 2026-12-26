import React, { useState } from 'react';
import { apiClient } from '@/core/api/client';
import { useAuthStore } from '@/modules/auth/store/useAuthStore';
import type { ChatOrderSuccessData, ChatProductCard } from '../types/chatbot';
import { CheckCircle2, Loader2, ShoppingBag } from 'lucide-react';

interface ChatOrderFormProps {
  product: ChatProductCard;
  onSuccess: (data: ChatOrderSuccessData) => void;
}

const formatCurrency = (val: number) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(val || 0);

/**
 * Embedded quick-order form rendered directly inside the chatbot stream.
 */
export const ChatOrderForm: React.FC<ChatOrderFormProps> = ({ product, onSuccess }) => {
  const user = useAuthStore((state) => state.user);
  const maxStock = Math.max(1, product.stock || 1);

  const [quantity, setQuantity] = useState(1);
  const [customerName, setCustomerName] = useState(user?.full_name || '');
  const [customerPhone, setCustomerPhone] = useState(user?.phone || '');
  const [shippingAddress, setShippingAddress] = useState(user?.default_address || '');
  const [paymentMethod, setPaymentMethod] = useState<'cod' | 'vietqr'>('cod');
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const totalAmount = product.price * quantity;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading || isSubmitted) return;

    const cleanName = customerName.trim();
    const cleanPhone = customerPhone.replace(/\s+/g, '').trim();
    const cleanAddress = shippingAddress.trim();

    if (!cleanName || !cleanPhone || !cleanAddress) {
      setError('Vui lòng nhập đầy đủ Họ tên, SĐT và Địa chỉ nhận hàng.');
      return;
    }
    if (!/^0\d{9}$/.test(cleanPhone)) {
      setError('Số điện thoại phải gồm đúng 10 chữ số (bắt đầu bằng 0).');
      return;
    }

    setError(null);
    setIsLoading(true);
    try {
      const res: any = await apiClient.post('/orders', {
        customer_name: cleanName,
        customer_phone: cleanPhone,
        customer_email: user?.email || undefined,
        shipping_address: cleanAddress,
        payment_method: paymentMethod,
        note: 'Đặt nhanh qua Steel AI Chatbot',
        items: [
          {
            product_id: product.id,
            product_name: product.name,
            quantity,
            price: product.price,
            image_url: product.image_url || null,
          },
        ],
      });

      setIsSubmitted(true);
      onSuccess({
        order_code: res.order_code,
        total_amount: Number(res.total_amount ?? totalAmount),
        payment_method: (res.payment_method || paymentMethod) as 'cod' | 'vietqr' | 'vnpay',
        vietqr_url: res.vietqr_url || null,
        vnpay_url: res.vnpay_url || null,
        product_name: product.name,
        quantity,
        customer_name: cleanName,
        customer_phone: cleanPhone,
        shipping_address: cleanAddress,
      });
    } catch (err: any) {
      setError(err?.message || 'Không thể tạo đơn hàng. Vui lòng thử lại.');
    } finally {
      setIsLoading(false);
    }
  };

  if (isSubmitted) {
    return (
      <div className="mt-2 w-full bg-emerald-50 border border-emerald-200 p-2.5 font-mono text-[11px] text-emerald-900 flex items-center gap-2">
        <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700" />
        <span>Đã gửi đơn đặt mua: {product.name} (×{quantity}).</span>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-2 w-full bg-white border border-neutral-900 p-3 space-y-2.5 text-[11px]"
    >
      <div className="flex items-center gap-2 pb-2 border-b border-neutral-200">
        {product.image_url ? (
          <img
            src={product.image_url}
            alt={product.name}
            className="w-10 h-10 object-contain border border-neutral-100 shrink-0"
          />
        ) : (
          <div className="w-10 h-10 bg-neutral-100 flex items-center justify-center shrink-0">
            <ShoppingBag className="w-4 h-4 text-neutral-400" />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="font-bold text-neutral-950 truncate">{product.name}</p>
          <p className="font-mono text-[10px] text-neutral-600">
            {formatCurrency(product.price)} · Còn {maxStock} sp
          </p>
        </div>
      </div>

      <div className="flex items-center justify-between font-mono text-[10px]">
        <span className="uppercase text-neutral-600">Số lượng</span>
        <div className="flex items-center border border-neutral-300">
          <button
            type="button"
            disabled={quantity <= 1 || isLoading}
            onClick={() => setQuantity((q) => Math.max(1, q - 1))}
            className="px-2 py-0.5 hover:bg-neutral-100 disabled:opacity-40 cursor-pointer"
          >
            -
          </button>
          <span className="px-2.5 font-bold">{quantity}</span>
          <button
            type="button"
            disabled={quantity >= maxStock || isLoading}
            onClick={() => setQuantity((q) => Math.min(maxStock, q + 1))}
            className="px-2 py-0.5 hover:bg-neutral-100 disabled:opacity-40 cursor-pointer"
          >
            +
          </button>
        </div>
      </div>

      <div className="space-y-1.5">
        <input
          type="text"
          value={customerName}
          onChange={(e) => setCustomerName(e.target.value)}
          placeholder="Họ và tên người nhận (*)"
          disabled={isLoading}
          className="w-full px-2.5 py-1.5 border border-neutral-300 focus:border-black focus:outline-none text-[11px]"
        />
        <input
          type="tel"
          value={customerPhone}
          onChange={(e) => setCustomerPhone(e.target.value)}
          placeholder="Số điện thoại 10 số (*)"
          disabled={isLoading}
          className="w-full px-2.5 py-1.5 border border-neutral-300 focus:border-black focus:outline-none text-[11px]"
        />
        <input
          type="text"
          value={shippingAddress}
          onChange={(e) => setShippingAddress(e.target.value)}
          placeholder="Địa chỉ giao hàng (*)"
          disabled={isLoading}
          className="w-full px-2.5 py-1.5 border border-neutral-300 focus:border-black focus:outline-none text-[11px]"
        />
      </div>

      <div className="grid grid-cols-2 gap-1.5 font-mono text-[10px]">
        <button
          type="button"
          onClick={() => setPaymentMethod('cod')}
          disabled={isLoading}
          className={`py-1.5 border uppercase cursor-pointer ${
            paymentMethod === 'cod'
              ? 'bg-[#111111] text-white border-[#111111]'
              : 'bg-white text-neutral-700 border-neutral-300 hover:border-black'
          }`}
        >
          COD (Tiền mặt)
        </button>
        <button
          type="button"
          onClick={() => setPaymentMethod('vietqr')}
          disabled={isLoading}
          className={`py-1.5 border uppercase cursor-pointer ${
            paymentMethod === 'vietqr'
              ? 'bg-[#111111] text-white border-[#111111]'
              : 'bg-white text-neutral-700 border-neutral-300 hover:border-black'
          }`}
        >
          VietQR
        </button>
      </div>

      {error && (
        <div className="px-2 py-1.5 bg-rose-50 border border-rose-200 text-rose-700 text-[10px]">
          {error}
        </div>
      )}

      <div className="pt-1.5 border-t border-neutral-200 flex items-center justify-between gap-2">
        <div>
          <span className="font-mono text-[9px] uppercase text-neutral-500 block">Tổng cộng</span>
          <span className="font-mono text-xs font-bold text-neutral-950">
            {formatCurrency(totalAmount)}
          </span>
        </div>
        <button
          type="submit"
          disabled={isLoading}
          className="px-3 py-2 bg-[#111111] hover:bg-neutral-800 disabled:bg-neutral-400 text-white font-mono text-[10px] font-bold uppercase tracking-wider cursor-pointer inline-flex items-center gap-1.5"
        >
          {isLoading && <Loader2 className="w-3 h-3 animate-spin" />}
          <span>{isLoading ? 'Đang xử lý...' : 'Xác nhận đặt'}</span>
        </button>
      </div>
    </form>
  );
};
