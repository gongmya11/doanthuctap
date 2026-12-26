import React from 'react';
import { useNavigate } from 'react-router-dom';
import type { ChatOrderSuccessData } from '../types/chatbot';
import { ArrowRight, CheckCircle2 } from 'lucide-react';

interface ChatOrderSuccessProps {
  order: ChatOrderSuccessData;
  onNavigate?: () => void;
}

const formatCurrency = (val: number) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(val || 0);

/**
 * Order confirmation card rendered after successful quick-order inside the chatbot.
 */
export const ChatOrderSuccess: React.FC<ChatOrderSuccessProps> = ({ order, onNavigate }) => {
  const navigate = useNavigate();

  const handleTrackOrder = () => {
    onNavigate?.();
    navigate('/account?tab=orders');
  };

  return (
    <div className="mt-2 w-full bg-white border border-emerald-600 p-3 space-y-2.5 text-[11px]">
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-neutral-200">
        <div className="flex items-center gap-1.5 text-emerald-700 font-mono font-bold text-[11px] uppercase">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>Đặt hàng thành công</span>
        </div>
        <span className="font-mono text-[11px] font-bold text-neutral-950">
          #{order.order_code}
        </span>
      </div>

      <div className="space-y-1 text-neutral-700">
        <p className="font-bold text-neutral-950">
          {order.quantity}× {order.product_name}
        </p>
        <p className="text-[10px]">
          Người nhận: <span className="font-semibold">{order.customer_name}</span> · {order.customer_phone}
        </p>
        <p className="text-[10px] truncate">Địa chỉ: {order.shipping_address}</p>
        <div className="flex items-center justify-between pt-1 font-mono text-[11px]">
          <span className="uppercase text-neutral-500">
            Thanh toán: {order.payment_method.toUpperCase()}
          </span>
          <span className="font-bold text-neutral-950">{formatCurrency(order.total_amount)}</span>
        </div>
      </div>

      {order.payment_method === 'vietqr' && order.vietqr_url && (
        <div className="pt-2 border-t border-neutral-200 text-center space-y-1.5">
          <p className="font-mono text-[10px] text-neutral-600 uppercase">
            Quét mã VietQR để thanh toán
          </p>
          <img
            src={order.vietqr_url}
            alt={`VietQR ${order.order_code}`}
            className="w-40 h-40 mx-auto object-contain border border-neutral-200 bg-white"
          />
        </div>
      )}

      <button
        type="button"
        onClick={handleTrackOrder}
        className="w-full py-2 bg-[#111111] hover:bg-neutral-800 text-white font-mono text-[10px] uppercase tracking-wider cursor-pointer inline-flex items-center justify-center gap-1.5"
      >
        <span>Theo dõi đơn hàng</span>
        <ArrowRight className="w-3 h-3" />
      </button>
    </div>
  );
};
