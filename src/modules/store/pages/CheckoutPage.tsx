import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useCartStore } from '../store/useCartStore';
import { useAuthStore } from '@/modules/auth/store/useAuthStore';
import { createOrderApi, getOrderByCodeApi, type OrderResponse } from '../api/order-api';
import {
  X,
  Plus,
  Minus,
  Check,
  Tag,
  ChevronRight,
  QrCode,
  CreditCard,
  Copy,
  CheckCircle2,
  AlertCircle,
  ArrowUpRight,
  ArrowLeft,
  Truck,
  Ticket,
  ShieldCheck,
} from 'lucide-react';

export const CheckoutPage: React.FC = () => {
  const { user } = useAuthStore();
  const {
    items,
    removeItem,
    updateQuantity,
    totalPrice,
    totalSavings,
    clearCart,
    lastAddedProduct,
  } = useCartStore();

  // Checkout form state
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [email, setEmail] = useState(user?.email || '');
  const [address, setAddress] = useState(user?.default_address || '');
  const [note, setNote] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'vietqr' | 'vnpay' | 'cod'>('vietqr');
  const [vnpayResultStatus, setVnpayResultStatus] = useState<'success' | 'failed' | null>(null);

  // Coupon state
  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discount: number; label: string } | null>(null);
  const [showCouponInput, setShowCouponInput] = useState(false);
  const [couponMessage, setCouponMessage] = useState<string | null>(null);

  // Order submission state
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [orderSuccess, setOrderSuccess] = useState<OrderResponse | null>(null);
  const [copied, setCopied] = useState(false);
  const [updatedToast, setUpdatedToast] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const vnpOrder = params.get('vnpay_order');
    const vnpStatus = params.get('vnpay_status');

    if (vnpOrder && (vnpStatus === 'success' || vnpStatus === 'failed')) {
      setVnpayResultStatus(vnpStatus);
      getOrderByCodeApi(vnpOrder)
        .then((order) => {
          setOrderSuccess({
            message:
              vnpStatus === 'success'
                ? 'Thanh toán VNPay thành công!'
                : 'Thanh toán VNPay chưa hoàn tất.',
            order_id: order.id,
            order_code: order.order_code,
            subtotal: Number(order.subtotal),
            shipping_fee: Number(order.shipping_fee),
            total_amount: Number(order.total_amount),
            payment_method: 'vnpay',
            status: order.status,
          });
        })
        .catch(() => {
          setErrorMessage(`Không tìm thấy thông tin đơn hàng ${vnpOrder} sau khi quay lại từ VNPay.`);
        })
        .finally(() => {
          window.history.replaceState({}, '', '/checkout');
        });
    } else if (vnpStatus === 'failed') {
      setErrorMessage('Giao dịch VNPay đã bị hủy hoặc không thành công. Vui lòng thử lại.');
      window.history.replaceState({}, '', '/checkout');
    }
  }, []);

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(val);
  };

  const rawSubtotal = totalPrice();
  const couponDiscount = appliedCoupon ? appliedCoupon.discount : 0;
  const subtotal = Math.max(0, rawSubtotal - couponDiscount);
  const shippingFee = 0; // Miễn phí vận chuyển khi thanh toán trước 100%
  const grandTotal = subtotal + shippingFee;
  const originalSavings = totalSavings();
  const totalSavingsAmount = originalSavings + couponDiscount;

  const handleApplyCoupon = (code: string) => {
    const cleanCode = code.trim().toUpperCase();
    if (cleanCode === '3SDUAL') {
      setAppliedCoupon({ code: '3sDual', discount: 100000, label: 'Giảm 100.000₫' });
      setCouponMessage('Đã áp dụng mã 3sDual: Giảm 100.000₫');
    } else if (cleanCode === 'IF0436') {
      const discount = Math.round(rawSubtotal * 0.05);
      setAppliedCoupon({ code: 'IF0436', discount, label: 'Giảm 5%' });
      setCouponMessage(`Đã áp dụng mã IF0436: Giảm 5% (-${formatCurrency(discount)})`);
    } else if (cleanCode === 'JLPALTD') {
      setAppliedCoupon({ code: 'JLPALTD', discount: 200000, label: 'Giảm 200.000₫' });
      setCouponMessage('Đã áp dụng mã JLPALTD: Giảm 200.000₫');
    } else {
      setCouponMessage('Mã giảm giá không hợp lệ hoặc đã hết hạn.');
    }
  };

  const handleUpdateCart = () => {
    setUpdatedToast(true);
    setTimeout(() => setUpdatedToast(false), 2000);
  };

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (items.length === 0) {
      setErrorMessage('Giỏ hàng của bạn đang trống.');
      return;
    }

    if (!fullName.trim() || !phone.trim() || !address.trim()) {
      setErrorMessage('Vui lòng điền đầy đủ Họ tên, Số điện thoại và Địa chỉ nhận hàng.');
      return;
    }

    setIsLoading(true);
    try {
      const orderPayload = {
        customer_name: fullName.trim(),
        customer_phone: phone.trim(),
        customer_email: email ? email.trim() : undefined,
        shipping_address: address.trim(),
        note: note ? note.trim() : undefined,
        payment_method: paymentMethod,
        shipping_fee: shippingFee,
        discount_amount: couponDiscount,
        items: items.map((i) => ({
          product_id: i.product.id,
          product_name: i.product.name,
          quantity: i.quantity,
          price: i.product.price,
          image_url: i.product.image_url,
        })),
      };

      const res = await createOrderApi(orderPayload);
      clearCart();
      if (res.payment_method === 'vnpay' && res.vnpay_url) {
        window.location.href = res.vnpay_url;
        return;
      }
      setOrderSuccess(res);
    } catch (err: any) {
      console.error('Lỗi đặt hàng:', err);
      setErrorMessage(err.message || 'Không thể tạo đơn hàng. Vui lòng thử lại sau.');
    } finally {
      setIsLoading(false);
    }
  };

  // ==========================================
  // VIEW 1: ĐẶT HÀNG THÀNH CÔNG (ORDER SUCCESS)
  // ==========================================
  if (orderSuccess) {
    return (
      <div className="min-h-screen bg-[#fbfbfb] text-[#111111] font-sans selection:bg-[#111111] selection:text-[#fbfbfb]">
        <header className="h-20 w-full border-b border-neutral-200 bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-full flex items-center justify-between">
            <Link
              to="/"
              className="font-mono text-xs uppercase tracking-wider text-neutral-600 hover:text-black flex items-center gap-1.5 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>[ VỀ TRANG CHỦ ]</span>
            </Link>
            <span className="font-extrabold text-sm uppercase">
              HOUSE OF STEEL <span className="font-light text-neutral-400">______</span> ĐẶT HÀNG THÀNH CÔNG
            </span>
            <div className="w-20" />
          </div>
        </header>

        <main className="max-w-3xl mx-auto px-4 py-12">
          <div className="bg-white border border-neutral-200 p-6 sm:p-10 shadow-xs space-y-8">
            <div className="text-center space-y-2">
              <div className="w-12 h-12 bg-neutral-950 text-white rounded-full flex items-center justify-center mx-auto mb-3">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <span className="font-mono text-xs uppercase tracking-widest text-neutral-400 block">
                ORDER COMPLETED
              </span>
              <h1 className="text-2xl sm:text-3xl font-extrabold uppercase tracking-tight text-neutral-950">
                ĐẶT HÀNG THÀNH CÔNG!
              </h1>
              <p className="text-sm text-neutral-600 font-sans">
                Mã đơn hàng:{' '}
                <span className="font-mono font-bold text-neutral-950 px-2 py-0.5 bg-neutral-100 border border-neutral-300">
                  {orderSuccess.order_code}
                </span>
              </p>
            </div>

            {orderSuccess.payment_method === 'vietqr' && (
              <div className="p-6 border border-neutral-200 bg-neutral-50/70 font-mono text-xs space-y-6">
                <div className="flex items-center gap-2 pb-3 border-b border-neutral-200 font-bold uppercase text-neutral-900">
                  <QrCode className="w-4 h-4" />
                  <span>[ QUÉT MÃ VIETQR ĐỂ HOÀN TẤT THANH TOÁN ]</span>
                </div>

                <div className="flex flex-col md:flex-row items-center gap-6">
                  <div className="w-60 h-72 bg-white p-3 border border-neutral-300 shrink-0 flex items-center justify-center shadow-xs">
                    <img
                      src="/images/user-qr.png"
                      alt="TPBank VietQR"
                      className="w-full h-full object-contain"
                    />
                  </div>

                  <div className="flex-1 space-y-2.5 w-full">
                    <div className="flex justify-between py-1 border-b border-neutral-200">
                      <span className="text-neutral-400">NGÂN HÀNG:</span>
                      <span className="font-bold text-neutral-900">TPBank (Tiên Phong)</span>
                    </div>
                    <div className="flex justify-between items-center py-1 border-b border-neutral-200">
                      <span className="text-neutral-400">SỐ TÀI KHOẢN:</span>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-neutral-900">090123456789</span>
                        <button
                          onClick={() => handleCopy('090123456789')}
                          className="p-1 hover:text-black text-neutral-400"
                        >
                          {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>
                    <div className="flex justify-between py-1 border-b border-neutral-200">
                      <span className="text-neutral-400">CHỦ TÀI KHOẢN:</span>
                      <span className="font-bold text-neutral-900">HOUSE OF STEEL PICKLEBALL</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-neutral-200">
                      <span className="text-neutral-400">SỐ TIỀN:</span>
                      <span className="font-extrabold text-base text-neutral-950 font-sans">
                        {formatCurrency(orderSuccess.total_amount)}
                      </span>
                    </div>
                    <div className="flex justify-between items-center py-1">
                      <span className="text-neutral-400">NỘI DUNG CK:</span>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-neutral-950 px-2 py-0.5 bg-white border border-neutral-300">
                          {orderSuccess.order_code}
                        </span>
                        <button
                          onClick={() => handleCopy(orderSuccess.order_code)}
                          className="p-1 hover:text-black text-neutral-400"
                        >
                          {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {orderSuccess.payment_method === 'vnpay' && (
              <div
                className={`p-6 border font-mono text-xs space-y-4 ${
                  vnpayResultStatus === 'failed'
                    ? 'border-rose-200 bg-rose-50/70'
                    : 'border-emerald-200 bg-emerald-50/60'
                }`}
              >
                <div className="flex items-center gap-2 font-bold uppercase text-neutral-900">
                  <ShieldCheck className="w-4 h-4 text-emerald-700" />
                  <span>
                    {vnpayResultStatus === 'failed'
                      ? '[ VNPAY SANDBOX: THANH TOÁN CHƯA HOÀN TẤT ]'
                      : '[ VNPAY SANDBOX: ĐÃ THANH TOÁN THÀNH CÔNG ]'}
                  </span>
                </div>
                <div className="space-y-2 border-t border-neutral-200 pt-3">
                  <div className="flex justify-between">
                    <span className="text-neutral-500">CỔNG THANH TOÁN:</span>
                    <span className="font-bold text-neutral-900">VNPAY Sandbox (v2.1.0)</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-neutral-500">SỐ TIỀN:</span>
                    <span className="font-extrabold text-neutral-950 font-sans">
                      {formatCurrency(orderSuccess.total_amount)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-neutral-500">TRẠNG THÁI ĐƠN:</span>
                    <span className="font-bold uppercase text-emerald-700">
                      {vnpayResultStatus === 'failed' ? 'CHỜ THANH TOÁN' : 'ĐÃ THANH TOÁN (PAID)'}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {orderSuccess.payment_method === 'cod' && (
              <div className="p-6 border border-neutral-200 bg-neutral-50/70 font-mono text-xs space-y-3">
                <div className="flex items-center gap-2 font-bold uppercase text-neutral-900">
                  <Truck className="w-4 h-4" />
                  <span>[ PHƯƠNG THỨC: THANH TOÁN KHI NHẬN HÀNG (COD) ]</span>
                </div>
                <p className="text-xs text-neutral-600 font-sans leading-relaxed">
                  Nhân viên của chúng tôi sẽ liên hệ số điện thoại của bạn để xác nhận đơn. Bạn chỉ cần chuẩn bị số tiền{' '}
                  <span className="font-bold text-neutral-900 font-mono">
                    {formatCurrency(orderSuccess.total_amount)}
                  </span>{' '}
                  để thanh toán trực tiếp cho shipper khi nhận hàng.
                </p>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-neutral-200 font-mono text-xs">
              <div className="flex flex-wrap items-center gap-3">
                <Link
                  to="/"
                  className="px-6 py-3 bg-[#111111] hover:bg-neutral-800 text-white uppercase tracking-wider inline-flex items-center gap-2 transition-all"
                >
                  <span>[ TIẾP TỤC KHÁM PHÁ ]</span>
                  <ArrowUpRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/account?tab=orders"
                  className="px-5 py-3 border border-neutral-300 hover:border-black uppercase tracking-wider text-neutral-800 inline-flex items-center gap-2 transition-all"
                >
                  <span>[ THEO DÕI ĐƠN HÀNG ]</span>
                </Link>
              </div>
              <button
                onClick={() => window.print()}
                className="px-4 py-3 border border-neutral-300 hover:border-black uppercase tracking-wider text-neutral-800 cursor-pointer"
              >
                [ IN HÓA ĐƠN ]
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // ==========================================
  // VIEW 2: GIAO DIỆN GIỎ HÀNG & THANH TOÁN (THEGIOIPICKLEBALL STYLE)
  // ==========================================
  return (
    <div className="min-h-screen overflow-x-clip bg-[#fcfcfc] text-[#111111] font-sans selection:bg-[#111111] selection:text-white">
      
      {/* Top Header */}
      <header className="h-16 w-full border-b border-neutral-200 bg-white sticky top-0 z-30">
        <div className="max-w-[1320px] mx-auto px-3 sm:px-6 lg:px-8 h-full flex items-center justify-between gap-2">
          <Link
            to="/#store"
            className="text-xs uppercase text-neutral-600 hover:text-black flex items-center gap-1.5 transition-colors font-medium shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Quay lại cửa hàng</span>
            <span className="sm:hidden">Cửa hàng</span>
          </Link>
          <Link to="/" className="font-extrabold text-xs sm:text-base tracking-tight uppercase truncate">
            HOUSE OF STEEL <span className="hidden sm:inline font-light text-neutral-400">______</span>{' '}
            <span className="hidden sm:inline">PICKLEBALL</span>
          </Link>
          <span className="text-xs text-neutral-400 hidden sm:inline uppercase">
            GIỎ HÀNG & THANH TOÁN
          </span>
        </div>
      </header>

      <main className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        
        {/* Top Notification Banner (Y hệt ảnh đính kèm) */}
        {lastAddedProduct && (
          <div className="mb-6 p-3.5 sm:p-4 bg-white border border-neutral-200 border-l-4 border-l-emerald-600 shadow-2xs flex items-center justify-between text-xs sm:text-sm text-neutral-800">
            <div className="flex items-center gap-2">
              <span className="font-bold text-emerald-600">✔</span>
              <span>
                “<strong className="font-semibold">{lastAddedProduct.name}</strong>” đã được thêm vào giỏ hàng.
              </span>
            </div>
            <Link
              to="/#store"
              className="text-xs text-neutral-500 hover:text-black underline underline-offset-2 ml-4 shrink-0 hidden sm:inline"
            >
              Tiếp tục mua hàng
            </Link>
          </div>
        )}

        {updatedToast && (
          <div className="mb-6 p-3.5 bg-white border border-neutral-200 border-l-4 border-l-blue-600 shadow-2xs flex items-center gap-2 text-xs text-neutral-800">
            <span className="font-bold text-blue-600">✔</span>
            <span>Giỏ hàng đã được cập nhật thành công!</span>
          </div>
        )}

        {items.length === 0 ? (
          <div className="max-w-md mx-auto text-center py-20 space-y-4">
            <div className="w-16 h-16 bg-neutral-100 rounded-full flex items-center justify-center mx-auto text-neutral-400">
              <Tag className="w-8 h-8" />
            </div>
            <h2 className="text-lg font-bold text-neutral-800 uppercase">
              GIỎ HÀNG CỦA BẠN ĐANG TRỐNG
            </h2>
            <p className="text-xs text-neutral-500">
              Chưa có sản phẩm nào trong giỏ hàng. Hãy quay lại cửa hàng để chọn vợt, bóng hoặc phụ kiện chính hãng.
            </p>
            <Link
              to="/#store"
              className="mt-4 px-6 py-2.5 bg-neutral-900 text-white text-xs uppercase font-medium inline-flex items-center gap-2 hover:bg-neutral-800 transition-all"
            >
              <span>← ĐẾN CỬA HÀNG DỤNG CỤ</span>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            
            {/* ========================================================= */}
            {/* CỘT TRÁI (7 COLS): BẢNG SẢN PHẨM GIỎ HÀNG (THEO ẢNH ĐÍNH KÈM) */}
            {/* ========================================================= */}
            <div className="lg:col-span-7 bg-white border border-neutral-200 p-4 sm:p-6 shadow-2xs">
              
              {/* Bảng sản phẩm */}
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-neutral-200 text-xs font-bold text-neutral-900 uppercase">
                      <th className="pb-3 pl-2">SẢN PHẨM</th>
                      <th className="pb-3 text-right">GIÁ</th>
                      <th className="pb-3 text-center">SỐ LƯỢNG</th>
                      <th className="pb-3 text-right pr-2">TẠM TÍNH</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 text-xs">
                    {items.map((item) => (
                      <tr key={item.product.id} className="group">
                        
                        {/* Cột 1: Nút xóa + Ảnh + Tên */}
                        <td className="py-4 pl-2">
                          <div className="flex items-center gap-3">
                            <button
                              onClick={() => removeItem(item.product.id)}
                              className="w-5 h-5 rounded-full border border-neutral-300 text-neutral-400 hover:text-rose-600 hover:border-rose-400 flex items-center justify-center text-xs transition-colors cursor-pointer shrink-0"
                              title="Xóa sản phẩm"
                            >
                              <X className="w-3 h-3" />
                            </button>

                            {/* Thumbnail */}
                            <div className="w-14 h-14 bg-white border border-neutral-200 p-1 shrink-0 flex items-center justify-center">
                              {item.product.image_url ? (
                                <img
                                  src={item.product.image_url}
                                  alt={item.product.name}
                                  className="w-full h-full object-contain"
                                />
                              ) : (
                                <span className="font-mono text-[9px] text-neutral-400">[ALT]</span>
                              )}
                            </div>

                            {/* Title */}
                            <div className="min-w-0 pr-2">
                              <h4 className="font-semibold text-xs text-neutral-900 leading-snug line-clamp-2">
                                {item.product.name}
                              </h4>
                              <span className="font-mono text-[10px] text-neutral-400 block mt-0.5">
                                HÃNG: {item.product.brand}
                              </span>
                            </div>
                          </div>
                        </td>

                        {/* Cột 2: Đơn giá */}
                        <td className="py-4 text-right font-bold text-neutral-900 whitespace-nowrap font-sans">
                          {formatCurrency(item.product.price)}
                        </td>

                        {/* Cột 3: Bộ đếm số lượng Stepper */}
                        <td className="py-4 text-center">
                          <div className="inline-flex items-center border border-neutral-300 bg-white">
                            <button
                              onClick={() => updateQuantity(item.product.id, item.quantity - 1)}
                              className="px-2 py-1 text-neutral-600 hover:bg-neutral-100 transition-colors cursor-pointer"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="px-3 py-1 font-semibold text-neutral-900 text-xs min-w-[24px] text-center">
                              {item.quantity}
                            </span>
                            <button
                              onClick={() => updateQuantity(item.product.id, item.quantity + 1)}
                              className="px-2 py-1 text-neutral-600 hover:bg-neutral-100 transition-colors cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        </td>

                        {/* Cột 4: Thành tiền */}
                        <td className="py-4 text-right pr-2 font-bold text-neutral-950 whitespace-nowrap font-sans">
                          {formatCurrency(item.product.price * item.quantity)}
                        </td>

                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* 2 Nút dưới bảng: Tiếp tục xem sản phẩm & Cập nhật giỏ hàng */}
              <div className="pt-6 mt-4 border-t border-neutral-200 flex flex-wrap items-center justify-between gap-3 text-xs">
                <Link
                  to="/#store"
                  className="px-4 py-2.5 border border-neutral-900 text-neutral-900 hover:bg-neutral-900 hover:text-white font-medium uppercase transition-colors"
                >
                  ← TIẾP TỤC XEM SẢN PHẨM
                </Link>

                <button
                  onClick={handleUpdateCart}
                  className="px-5 py-2.5 bg-[#111111] hover:bg-neutral-800 text-white font-medium uppercase transition-colors cursor-pointer shadow-2xs"
                >
                  CẬP NHẬT GIỎ HÀNG
                </button>
              </div>

              {/* KHỐI FORM NHẬP THÔNG TIN THANH TOÁN (Mở ra khi bấm TIẾN HÀNH THANH TOÁN) */}
              {isCheckingOut && (
                <div className="mt-8 pt-8 border-t-2 border-neutral-900 space-y-6">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-sm uppercase text-neutral-900">
                      THÔNG TIN GIAO HÀNG & PHƯƠNG THỨC
                    </h3>
                    <button
                      onClick={() => setIsCheckingOut(false)}
                      className="text-xs text-neutral-500 hover:text-black underline"
                    >
                      [ Thu gọn ]
                    </button>
                  </div>

                  {errorMessage && (
                    <div className="p-3 border border-rose-200 bg-rose-50 text-rose-800 text-xs flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                      <span>{errorMessage}</span>
                    </div>
                  )}

                  <div className="space-y-4 text-xs">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-neutral-600 mb-1 font-medium">
                          Họ và tên người nhận (*)
                        </label>
                        <input
                          type="text"
                          required
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="Nguyễn Văn A"
                          className="w-full px-3 py-2 border border-neutral-300 focus:border-black focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-neutral-600 mb-1 font-medium">
                          Số điện thoại nhận hàng (*)
                        </label>
                        <input
                          type="tel"
                          required
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="0901234567"
                          className="w-full px-3 py-2 border border-neutral-300 focus:border-black focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-neutral-600 mb-1 font-medium">
                        Địa chỉ email (nhận xác nhận đơn)
                      </label>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="email@example.com"
                        className="w-full px-3 py-2 border border-neutral-300 focus:border-black focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-neutral-600 mb-1 font-medium">
                        Địa chỉ nhận hàng chi tiết (*)
                      </label>
                      <input
                        type="text"
                        required
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        placeholder="Số nhà, Tên đường, Phường, Quận, Thành phố..."
                        className="w-full px-3 py-2 border border-neutral-300 focus:border-black focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-neutral-600 mb-1 font-medium">
                        Ghi chú đơn hàng (tùy chọn)
                      </label>
                      <input
                        type="text"
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder="Giao giờ hành chính, gọi trước khi đến..."
                        className="w-full px-3 py-2 border border-neutral-300 focus:border-black focus:outline-none"
                      />
                    </div>

                    {/* Phương thức thanh toán */}
                    <div className="pt-2">
                      <label className="block text-neutral-700 font-bold mb-2 uppercase">
                        Hình thức thanh toán:
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <label
                          onClick={() => setPaymentMethod('vietqr')}
                          className={`p-3 border cursor-pointer flex items-center justify-between transition-all ${
                            paymentMethod === 'vietqr'
                              ? 'border-neutral-900 bg-neutral-50 font-bold'
                              : 'border-neutral-200 hover:border-neutral-400'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <QrCode className="w-4 h-4 shrink-0" />
                            <span>Chuyển khoản VietQR</span>
                          </div>
                          <span className="text-[10px] px-1.5 py-0.5 bg-emerald-600 text-white shrink-0">QR</span>
                        </label>

                        <label
                          onClick={() => setPaymentMethod('vnpay')}
                          className={`p-3 border cursor-pointer flex items-center justify-between transition-all ${
                            paymentMethod === 'vnpay'
                              ? 'border-neutral-900 bg-neutral-50 font-bold'
                              : 'border-neutral-200 hover:border-neutral-400'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <ShieldCheck className="w-4 h-4 shrink-0 text-blue-600" />
                            <span>Cổng VNPay Sandbox</span>
                          </div>
                          <span className="text-[10px] px-1.5 py-0.5 bg-blue-600 text-white shrink-0">ATM/QR</span>
                        </label>

                        <label
                          onClick={() => setPaymentMethod('cod')}
                          className={`p-3 border cursor-pointer flex items-center gap-2 transition-all ${
                            paymentMethod === 'cod'
                              ? 'border-neutral-900 bg-neutral-50 font-bold'
                              : 'border-neutral-200 hover:border-neutral-400'
                          }`}
                        >
                          <CreditCard className="w-4 h-4 shrink-0" />
                          <span>Tiền mặt (COD)</span>
                        </label>
                      </div>
                    </div>

                    {/* Nút chốt đơn */}
                    <button
                      onClick={handleSubmitOrder}
                      disabled={isLoading}
                      className="w-full mt-4 py-3.5 bg-neutral-950 hover:bg-neutral-800 text-white font-bold uppercase tracking-wider text-xs transition-all cursor-pointer flex items-center justify-center gap-2 shadow-sm"
                    >
                      {isLoading ? (
                        <span>ĐANG TẠO ĐƠN HÀNG...</span>
                      ) : (
                        <>
                          <span>XÁC NHẬN ĐẶT HÀNG NGAY</span>
                          <ArrowUpRight className="w-4 h-4" />
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}

            </div>

            {/* ========================================================= */}
            {/* CỘT PHẢI (5 COLS): TỔNG CỘNG GIỎ HÀNG (Y HỆT ẢNH ĐÍNH KÈM) */}
            {/* ========================================================= */}
            <div className="lg:col-span-5 space-y-4">
              
              {/* Box 1: Mã giảm giá & Ưu đãi */}
              <div className="bg-white border border-neutral-200 p-4 sm:p-5 shadow-2xs space-y-3">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-neutral-600">Mã giảm giá của chúng tôi</span>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {['3sDual', 'IF0436', 'JLPALTD'].map((code) => (
                      <button
                        key={code}
                        type="button"
                        onClick={() => handleApplyCoupon(code)}
                        className={`px-2.5 py-0.5 border rounded-xs text-[11px] font-mono transition-all cursor-pointer ${
                          appliedCoupon?.code === code
                            ? 'bg-blue-600 text-white border-blue-600 font-bold'
                            : 'border-blue-500 text-blue-600 hover:bg-blue-50'
                        }`}
                      >
                        {code}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Dòng Chọn hoặc nhập ưu đãi */}
                <div
                  onClick={() => setShowCouponInput(!showCouponInput)}
                  className="p-3 bg-neutral-50 hover:bg-neutral-100/80 border border-neutral-200 flex items-center justify-between text-xs cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-2 text-neutral-800 font-medium">
                    <span className="w-5 h-5 rounded-full bg-rose-500 text-white flex items-center justify-center text-[10px]">
                      <Ticket className="w-3 h-3" />
                    </span>
                    <span>Chọn hoặc nhập ưu đãi</span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-neutral-400" />
                </div>

                {showCouponInput && (
                  <div className="flex gap-2 pt-2">
                    <input
                      type="text"
                      value={couponCode}
                      onChange={(e) => setCouponCode(e.target.value)}
                      placeholder="Nhập mã ưu đãi..."
                      className="flex-1 px-3 py-1.5 border border-neutral-300 text-xs focus:outline-none focus:border-black uppercase font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => handleApplyCoupon(couponCode)}
                      className="px-3 py-1.5 bg-neutral-900 text-white text-xs uppercase font-medium hover:bg-neutral-800 cursor-pointer"
                    >
                      Áp dụng
                    </button>
                  </div>
                )}

                {couponMessage && (
                  <p className="text-[11px] text-blue-700 bg-blue-50 p-2 border border-blue-200">
                    {couponMessage}
                  </p>
                )}
              </div>

              {/* Box 2: TỔNG CỘNG GIỎ HÀNG */}
              <div className="bg-white border border-neutral-200 p-5 sm:p-6 shadow-2xs space-y-4">
                
                <h3 className="font-bold text-sm uppercase text-neutral-900 border-b border-neutral-200 pb-3">
                  TỔNG CỘNG GIỎ HÀNG
                </h3>

                <div className="space-y-3 text-xs">
                  {/* Tạm tính */}
                  <div className="flex justify-between items-center py-1">
                    <span className="text-neutral-600">Tạm tính</span>
                    <span className="font-bold text-neutral-900 font-sans">
                      {formatCurrency(rawSubtotal)}
                    </span>
                  </div>

                  {/* Giảm giá coupon (nếu có) */}
                  {appliedCoupon && (
                    <div className="flex justify-between items-center py-1 text-emerald-700 font-medium">
                      <span>Mã ưu đãi ({appliedCoupon.code})</span>
                      <span>-{formatCurrency(appliedCoupon.discount)}</span>
                    </div>
                  )}

                  {/* Vận chuyển */}
                  <div className="py-2 border-t border-neutral-100 space-y-1.5">
                    <span className="text-neutral-600 block">Vận chuyển</span>
                    <div className="flex items-start gap-2 pt-1">
                      <input
                        type="radio"
                        checked
                        readOnly
                        className="mt-0.5 accent-blue-600"
                      />
                      <span className="text-neutral-800 text-[11px] leading-relaxed">
                        Miễn phí vận chuyển khi thanh toán trước 100%
                      </span>
                    </div>
                    <span className="text-[11px] text-neutral-400 block pt-0.5">
                      Tính phí vận chuyển: Miễn phí toàn quốc
                    </span>
                  </div>

                  {/* Tổng */}
                  <div className="flex justify-between items-center pt-3 border-t border-neutral-200 text-sm">
                    <span className="font-semibold text-neutral-800">Tổng</span>
                    <span className="font-bold text-base text-neutral-950 font-sans">
                      {formatCurrency(grandTotal)}
                    </span>
                  </div>

                  {/* Tiết kiệm đến */}
                  {totalSavingsAmount > 0 && (
                    <div className="flex justify-between items-center text-rose-600 font-medium pt-1">
                      <span>Tiết kiệm đến</span>
                      <span className="font-bold font-sans">
                        {formatCurrency(totalSavingsAmount)}
                      </span>
                    </div>
                  )}
                </div>

                {/* BIG PROMINENT ACTION BUTTON (Màu xanh neon chuẩn như ảnh) */}
                <button
                  type="button"
                  onClick={() => {
                    setIsCheckingOut(true);
                    window.scrollTo({ top: 400, behavior: 'smooth' });
                  }}
                  className="w-full mt-4 py-3.5 bg-[#8cd600] hover:bg-[#7ec200] active:bg-[#72af00] text-white font-bold text-xs uppercase tracking-wider transition-all cursor-pointer shadow-sm text-center flex items-center justify-center gap-1.5"
                >
                  <span>TIẾN HÀNH THANH TOÁN</span>
                </button>

              </div>

            </div>

          </div>
        )}

      </main>

    </div>
  );
};
