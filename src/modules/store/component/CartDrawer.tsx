import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useCartStore } from '../store/useCartStore';
import { X, Trash2, Plus, Minus, ShoppingBag, ArrowUpRight } from 'lucide-react';

export const CartDrawer: React.FC = () => {
  const navigate = useNavigate();
  const {
    items,
    isOpen,
    lastAddedProduct,
    closeCart,
    removeItem,
    updateQuantity,
    totalPrice,
  } = useCartStore();

  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        closeCart();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, closeCart]);

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(val);
  };

  const handleCheckout = () => {
    if (items.length === 0) return;
    closeCart();
    navigate('/checkout');
  };

  return (
    <div
      className={`fixed inset-0 z-50 overflow-hidden transition-all duration-300 ${
        isOpen ? 'pointer-events-auto opacity-100 visible' : 'pointer-events-none opacity-0 invisible'
      }`}
    >
      {/* Backdrop */}
      <div
        onClick={closeCart}
        className={`absolute inset-0 bg-[#111111]/60 backdrop-blur-xs transition-opacity duration-300 ease-in-out ${
          isOpen ? 'opacity-100' : 'opacity-0'
        }`}
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-4 sm:pl-10">
        <div
          className={`w-screen max-w-md bg-white border-l border-neutral-200 flex flex-col shadow-2xl transform transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
            isOpen ? 'translate-x-0' : 'translate-x-full'
          }`}
        >
          
          {/* Header */}
          <div className="px-4 sm:px-6 py-4 sm:py-5 bg-[#111111] text-white flex items-center justify-between border-b border-neutral-800">
            <div className="flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-neutral-400" />
              <span className="font-mono text-xs uppercase tracking-widest font-bold">
                [ GIỎ HÀNG DỤNG CỤ ]
              </span>
            </div>
            <button
              onClick={closeCart}
              className="p-1.5 text-neutral-400 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Flash confirmation notice when item is freshly added */}
          {lastAddedProduct && (
            <div className="bg-emerald-50 border-b border-emerald-200 px-6 py-2.5 flex items-center gap-2 text-xs text-emerald-950 font-sans animate-fadeIn">
              <span className="text-emerald-700 font-bold shrink-0">✔</span>
              <span className="truncate">
                “<span className="font-bold">{lastAddedProduct.name}</span>” đã được thêm vào giỏ hàng.
              </span>
            </div>
          )}

          {/* Body items list */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 divide-y divide-neutral-100">
            {items.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center font-mono py-16 space-y-3">
                <ShoppingBag className="w-10 h-10 text-neutral-300 stroke-[1.5]" />
                <span className="text-xs uppercase tracking-widest text-neutral-400">
                  GIỎ HÀNG ĐANG TRỐNG
                </span>
                <p className="text-xs text-neutral-500 max-w-xs font-sans">
                  Chọn các mẫu vợt, bóng hoặc phụ kiện chính hãng để bổ sung vào giỏ hàng của bạn.
                </p>
              </div>
            ) : (
              items.map((item) => (
                <div key={item.product.id} className="py-4 flex gap-4 first:pt-0 last:pb-0">
                  {/* Thumbnail / Image container */}
                  <div className="w-20 h-20 bg-neutral-50 border border-neutral-200 flex items-center justify-center p-1.5 text-center shrink-0 overflow-hidden">
                    {item.product.image_url ? (
                      <img
                        src={item.product.image_url}
                        alt={item.product.name}
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <div className="flex flex-col items-center justify-center">
                        <span className="font-mono text-[9px] uppercase tracking-wider text-neutral-400 leading-tight">
                          [ ALT ]
                        </span>
                        <span className="font-mono text-[8px] text-neutral-500 line-clamp-1 mt-0.5">
                          {item.product.brand}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="font-bold text-xs uppercase text-neutral-900 truncate">
                          {item.product.name}
                        </h4>
                        <button
                          onClick={() => removeItem(item.product.id)}
                          className="text-neutral-400 hover:text-rose-600 transition-colors p-0.5 cursor-pointer"
                          title="Xóa món"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <span className="font-mono text-[10px] uppercase text-neutral-400 block mt-0.5">
                        THƯƠNG HIỆU: {item.product.brand}
                      </span>
                    </div>

                    <div className="flex items-center justify-between mt-2 pt-2 border-t border-neutral-100 font-mono">
                      {/* Quantity controls */}
                      <div className="flex items-center border border-neutral-200">
                        <button
                          onClick={() => updateQuantity(item.product.id, item.quantity - 1)}
                          className="p-1 hover:bg-neutral-100 transition-colors cursor-pointer"
                        >
                          <Minus className="w-3 h-3 text-neutral-600" />
                        </button>
                        <span className="px-2.5 text-xs font-bold text-neutral-800">
                          {item.quantity}
                        </span>
                        <button
                          onClick={() => updateQuantity(item.product.id, item.quantity + 1)}
                          className="p-1 hover:bg-neutral-100 transition-colors cursor-pointer"
                        >
                          <Plus className="w-3 h-3 text-neutral-600" />
                        </button>
                      </div>

                      {/* Price */}
                      <span className="text-xs font-bold text-neutral-900">
                        {formatCurrency(item.product.price * item.quantity)}
                      </span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Footer Checkout */}
          {items.length > 0 && (
            <div className="p-4 sm:p-6 bg-neutral-50 border-t border-neutral-200 font-mono space-y-4">
              <div className="flex items-center justify-between text-xs">
                <span className="uppercase tracking-widest text-neutral-500">
                  TỔNG CỘNG ({items.reduce((s, i) => s + i.quantity, 0)} MÓN):
                </span>
                <span className="text-base font-extrabold text-neutral-950 font-sans">
                  {formatCurrency(totalPrice())}
                </span>
              </div>

              <button
                onClick={handleCheckout}
                className="w-full py-3.5 bg-[#111111] hover:bg-neutral-800 text-white text-xs uppercase tracking-widest transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                <span>[ TIẾN HÀNH ĐẶT HÀNG ]</span>
                <ArrowUpRight className="w-4 h-4" />
              </button>
            </div>
          )}

        </div>
      </div>
    </div>
  );
};

