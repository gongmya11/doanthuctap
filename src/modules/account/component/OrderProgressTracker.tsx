import React from 'react';
import { Check, Clock, PackageCheck, Truck, XCircle } from 'lucide-react';
import type { CustomerOrder } from '../types/account';

interface OrderProgressTrackerProps {
  status: CustomerOrder['status'];
  paymentMethod: CustomerOrder['payment_method'];
}

const STEPS: { key: CustomerOrder['status']; label: string; desc: string; icon: React.ReactNode }[] = [
  {
    key: 'pending',
    label: 'TIẾP NHẬN',
    desc: 'Đơn đã được tạo',
    icon: <Clock className="w-3.5 h-3.5" />,
  },
  {
    key: 'paid',
    label: 'ĐÃ THANH TOÁN',
    desc: 'Xác nhận thanh toán',
    icon: <Check className="w-3.5 h-3.5" />,
  },
  {
    key: 'shipping',
    label: 'ĐANG GIAO',
    desc: 'Đơn vị vận chuyển',
    icon: <Truck className="w-3.5 h-3.5" />,
  },
  {
    key: 'completed',
    label: 'HOÀN TẤT',
    desc: 'Giao hàng thành công',
    icon: <PackageCheck className="w-3.5 h-3.5" />,
  },
];

const STATUS_INDEX: Record<CustomerOrder['status'], number> = {
  pending: 0,
  paid: 1,
  shipping: 2,
  completed: 3,
  cancelled: -1,
};

export const OrderProgressTracker: React.FC<OrderProgressTrackerProps> = ({
  status,
  paymentMethod,
}) => {
  if (status === 'cancelled') {
    return (
      <div className="p-3.5 bg-rose-50 border border-rose-200 flex items-center gap-2.5 font-mono text-xs text-rose-800">
        <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
        <span>Đơn hàng này đã bị hủy. Bạn có thể đặt lại sản phẩm bất cứ lúc nào tại Cửa hàng.</span>
      </div>
    );
  }

  const activeIdx = STATUS_INDEX[status] ?? 0;

  return (
    <div className="py-3">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {STEPS.map((step, idx) => {
          const isDone = idx <= activeIdx;
          const isCurrent = idx === activeIdx;
          const stepLabel =
            step.key === 'paid' && paymentMethod === 'cod' ? 'ĐÃ XÁC NHẬN' : step.label;
          const stepDesc =
            step.key === 'paid' && paymentMethod === 'cod' ? 'Chuẩn bị hàng COD' : step.desc;

          return (
            <div
              key={step.key}
              className={`p-3 border transition-colors ${
                isCurrent
                  ? 'bg-[#111111] border-[#111111] text-white'
                  : isDone
                  ? 'bg-neutral-100 border-neutral-300 text-neutral-900'
                  : 'bg-white border-neutral-200 text-neutral-400'
              }`}
            >
              <div className="flex items-center justify-between font-mono text-[10px] tracking-widest uppercase">
                <span>0{idx + 1}</span>
                {step.icon}
              </div>
              <div className="font-mono text-[11px] font-bold uppercase tracking-wider mt-2">
                {stepLabel}
              </div>
              <div
                className={`text-[11px] mt-0.5 ${
                  isCurrent ? 'text-neutral-300' : isDone ? 'text-neutral-600' : 'text-neutral-400'
                }`}
              >
                {stepDesc}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
