import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Court } from '../types/court';
import type { CreateBookingResponse } from '../api/pickleball-api';
import { useCreateBooking } from '../hooks/useCourts';
import { useAuthStore } from '@/modules/auth/store/useAuthStore';
import { OPERATING_SLOTS, TimeSlotGrid } from './TimeSlotGrid';
import {
  X,
  CheckCircle,
  AlertCircle,
  ArrowUpRight,
  MapPin,
  QrCode,
  Wallet,
  Calendar,
} from 'lucide-react';

interface BookingModalProps {
  court: Court;
  onClose: () => void;
}

const PEAK_SLOTS = new Set(OPERATING_SLOTS.filter((s) => s.isPeak).map((s) => s.start));

export const BookingModal: React.FC<BookingModalProps> = ({ court, onClose }) => {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuthStore();

  const generateNext7Days = () => {
    const days = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date();
      d.setDate(d.getDate() + i);
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;
      const dayNames = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
      const label =
        i === 0 ? 'HÔM NAY' : i === 1 ? 'NGÀY MAI' : `${dayNames[d.getDay()]}, ${d.getDate()}/${d.getMonth() + 1}`;
      days.push({ iso, label });
    }
    return days;
  };

  const next7Days = generateNext7Days();
  const [selectedDate, setSelectedDate] = useState(next7Days[0].iso);
  const [selectedSlots, setSelectedSlots] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'pay_at_court' | 'vietqr'>('pay_at_court');
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [bookingResult, setBookingResult] = useState<CreateBookingResponse | null>(null);

  const createBookingMutation = useCreateBooking();

  const handleToggleSlot = (slotStart: string) => {
    setSelectedSlots((prev) =>
      prev.includes(slotStart) ? prev.filter((s) => s !== slotStart) : [...prev, slotStart].sort()
    );
    setMessage(null);
  };

  // Gom nhóm các khung giờ liên tiếp để hiển thị rõ cho khách
  const contiguousRanges = useMemo(() => {
    const hours = [...selectedSlots]
      .map((s) => parseInt(s.split(':')[0], 10))
      .sort((a, b) => a - b);
    if (hours.length === 0) return [];

    const groups: number[][] = [];
    let curr = [hours[0]];
    for (let i = 1; i < hours.length; i++) {
      if (hours[i] === hours[i - 1] + 1) {
        curr.push(hours[i]);
      } else {
        groups.push(curr);
        curr = [hours[i]];
      }
    }
    groups.push(curr);

    return groups.map((g) => ({
      start: `${String(g[0]).padStart(2, '0')}:00`,
      end: `${String(g[g.length - 1] + 1).padStart(2, '0')}:00`,
    }));
  }, [selectedSlots]);

  const { totalPrice, peakCount } = useMemo(() => {
    let total = 0;
    let peaks = 0;
    for (const s of selectedSlots) {
      if (PEAK_SLOTS.has(s)) {
        peaks++;
        total += Math.round(court.price_per_hour * 1.2);
      } else {
        total += court.price_per_hour;
      }
    }
    return { totalPrice: total, peakCount: peaks };
  }, [selectedSlots, court.price_per_hour]);

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(val);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);

    if (!isAuthenticated) {
      setMessage({
        type: 'error',
        text: 'Vui lòng đăng nhập tài khoản trước khi xác nhận đặt sân.',
      });
      return;
    }

    if (selectedSlots.length === 0) {
      setMessage({ type: 'error', text: 'Vui lòng chọn ít nhất 1 khung giờ thi đấu trên lưới.' });
      return;
    }

    try {
      const res = await createBookingMutation.mutateAsync({
        court_id: court.id,
        booking_date: selectedDate,
        slots: selectedSlots,
        note: note.trim() || null,
        payment_method: paymentMethod,
      });

      setBookingResult(res);
      setMessage({
        type: 'success',
        text: res.message || 'Đặt sân thành công! Lịch đã được lưu vào hệ thống.',
      });
    } catch (err: any) {
      setMessage({
        type: 'error',
        text: err.message || 'Khung giờ này đã bị trùng hoặc sân đang bảo trì. Vui lòng chọn ca khác.',
      });
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#111111]/75 backdrop-blur-xs flex items-start sm:items-center justify-center p-2 sm:p-4 overflow-y-auto">
      <div className="bg-white max-w-xl w-full border border-neutral-300 shadow-2xl my-auto max-h-[95vh] flex flex-col overflow-hidden">
        {/* 1. Header */}
        <div className="px-4 sm:px-6 py-4 sm:py-5 bg-[#111111] text-white flex items-center justify-between border-b border-neutral-800 shrink-0">
          <div>
            <div className="flex items-center gap-2 font-mono text-[10px] tracking-widest uppercase text-neutral-400">
              <span>[ SÂN {String(court.id).padStart(2, '0')} ]</span>
              <span>·</span>
              <span>{court.type.toUpperCase()}</span>
            </div>
            <h3 className="text-lg sm:text-xl font-bold uppercase tracking-tight text-white mt-1">
              {court.name}
            </h3>
            <p className="font-mono text-[11px] text-neutral-400 mt-0.5 flex items-center gap-1">
              <MapPin className="w-3 h-3 text-neutral-500" />
              {court.address ? `${court.address}, ${court.district || ''}` : court.district || 'TP. HCM'}
            </p>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 text-neutral-400 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 2. Màn hình xác nhận thành công + QR (nếu có) + nút xem lịch đã đặt */}
        {bookingResult ? (
          <div className="p-4 sm:p-6 space-y-5 font-mono text-xs overflow-y-auto">
            <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-start gap-2.5">
              <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold uppercase">{bookingResult.message}</p>
                <p className="text-[11px] text-emerald-800 mt-1">
                  Ngày thi đấu: <strong>{selectedDate}</strong> · Tổng chi phí:{' '}
                  <strong>{formatCurrency(bookingResult.total_amount ?? totalPrice)}</strong>
                </p>
              </div>
            </div>

            <div className="border border-neutral-200 divide-y divide-neutral-100">
              {(bookingResult.bookings || [bookingResult.booking]).map((b) => (
                <div key={b.id} className="p-3.5 flex items-center justify-between">
                  <div>
                    <span className="font-bold text-neutral-900">
                      {b.booking_code || `BKG-#${b.id}`}
                    </span>
                    <p className="text-[11px] text-neutral-500 mt-0.5">
                      Khung giờ: {String(b.start_time).slice(0, 5)} – {String(b.end_time).slice(0, 5)}
                    </p>
                  </div>
                  <span className="font-bold text-neutral-950">{formatCurrency(b.total_price)}</span>
                </div>
              ))}
            </div>

            {bookingResult.vietqr_url && (
              <div className="p-4 bg-neutral-50 border border-neutral-200 flex flex-col sm:flex-row items-center gap-4">
                <img
                  src={bookingResult.vietqr_url}
                  alt="VietQR Đặt sân"
                  className="w-36 h-36 object-contain border border-neutral-200 bg-white p-1"
                />
                <div className="space-y-1.5 text-[11px] text-neutral-700">
                  <p className="font-bold uppercase text-neutral-900">
                    [ QUÉT MÃ VIETQR GIỮ SÂN ]
                  </p>
                  <p>Ngân hàng: {bookingResult.bank_account?.bank}</p>
                  <p>STK: {bookingResult.bank_account?.accountNo}</p>
                  <p>Nội dung: {bookingResult.booking_code}</p>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 border border-neutral-300 hover:border-black uppercase tracking-wider cursor-pointer"
              >
                [ ĐÓNG ]
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigate('/account?tab=bookings');
                }}
                className="px-6 py-2.5 bg-[#111111] hover:bg-neutral-800 text-white uppercase tracking-widest cursor-pointer inline-flex items-center gap-2"
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>[ XEM LỊCH ĐÃ ĐẶT ]</span>
              </button>
            </div>
          </div>
        ) : (
          /* 3. Form & Slot Grid Content */
          <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4 sm:space-y-5 font-mono text-xs overflow-y-auto">
            {/* Alert Message */}
            {message && (
              <div
                className={`p-3 border text-xs flex items-start justify-between gap-2 ${
                  message.type === 'success'
                    ? 'bg-neutral-100 border-neutral-300 text-neutral-900'
                    : 'bg-rose-50 border-rose-200 text-rose-800'
                }`}
              >
                <div className="flex items-start gap-2">
                  {message.type === 'success' ? (
                    <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  )}
                  <span>{message.text}</span>
                </div>
                {!isAuthenticated && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      navigate('/login');
                    }}
                    className="px-2.5 py-1 bg-[#111111] text-white text-[10px] uppercase shrink-0 cursor-pointer"
                  >
                    ĐĂNG NHẬP
                  </button>
                )}
              </div>
            )}

            {/* Chọn ngày thi đấu */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="uppercase tracking-widest text-neutral-500 font-semibold">
                  [ NGÀY THI ĐẤU ]
                </span>
                <input
                  type="date"
                  min={next7Days[0].iso}
                  value={selectedDate}
                  onChange={(e) => {
                    setSelectedDate(e.target.value);
                    setSelectedSlots([]);
                  }}
                  className="text-xs text-neutral-700 border border-neutral-200 px-2 py-0.5 focus:outline-none focus:border-black font-mono"
                />
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                {next7Days.map((d) => (
                  <button
                    key={d.iso}
                    type="button"
                    onClick={() => {
                      setSelectedDate(d.iso);
                      setSelectedSlots([]);
                    }}
                    className={`px-3 py-1.5 border text-[11px] uppercase tracking-wider whitespace-nowrap transition-all cursor-pointer ${
                      selectedDate === d.iso
                        ? 'bg-[#111111] text-white border-[#111111]'
                        : 'bg-white text-neutral-600 border-neutral-300 hover:border-black'
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>

            {/* LƯỚI KHUNG GIỜ */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="uppercase tracking-widest text-neutral-500 font-semibold">
                  [ CHỌN KHUNG GIỜ HOẠT ĐỘNG ]
                </span>
                <span className="text-[11px] text-neutral-500">
                  ĐÃ CHỌN: <span className="font-bold text-neutral-900">{selectedSlots.length}</span> CA
                </span>
              </div>

              <TimeSlotGrid
                court={court}
                selectedDate={selectedDate}
                selectedSlots={selectedSlots}
                onToggleSlot={handleToggleSlot}
              />

              {contiguousRanges.length > 0 && (
                <div className="mt-2 text-[11px] text-neutral-600">
                  Khung giờ đặt:{' '}
                  <span className="font-bold text-neutral-900">
                    {contiguousRanges.map((r) => `${r.start}–${r.end}`).join(', ')}
                  </span>
                  {contiguousRanges.length > 1 && (
                    <span className="text-neutral-500">
                      {' '}
                      (Tự động tách {contiguousRanges.length} lịch riêng)
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Phương thức thanh toán */}
            <div>
              <span className="uppercase tracking-widest text-neutral-500 font-semibold block mb-2">
                [ PHƯƠNG THỨC THANH TOÁN ]
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('pay_at_court')}
                  className={`p-3 border text-left flex items-center gap-2 cursor-pointer transition-all ${
                    paymentMethod === 'pay_at_court'
                      ? 'bg-[#111111] text-white border-[#111111]'
                      : 'bg-white text-neutral-700 border-neutral-300 hover:border-black'
                  }`}
                >
                  <Wallet className="w-4 h-4 shrink-0" />
                  <div>
                    <div className="font-bold text-[11px]">TRẢ TẠI SÂN</div>
                    <div
                      className={`text-[10px] ${
                        paymentMethod === 'pay_at_court' ? 'text-neutral-300' : 'text-neutral-500'
                      }`}
                    >
                      Xác nhận ngay
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('vietqr')}
                  className={`p-3 border text-left flex items-center gap-2 cursor-pointer transition-all ${
                    paymentMethod === 'vietqr'
                      ? 'bg-[#111111] text-white border-[#111111]'
                      : 'bg-white text-neutral-700 border-neutral-300 hover:border-black'
                  }`}
                >
                  <QrCode className="w-4 h-4 shrink-0" />
                  <div>
                    <div className="font-bold text-[11px]">CHUYỂN KHOẢN VIETQR</div>
                    <div
                      className={`text-[10px] ${
                        paymentMethod === 'vietqr' ? 'text-neutral-300' : 'text-neutral-500'
                      }`}
                    >
                      Tạo mã QR giữ chỗ
                    </div>
                  </div>
                </button>
              </div>
            </div>

            {/* Ghi chú */}
            <div>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Ghi chú (VD: Thuê thêm 2 vợt, chuẩn bị bóng thi đấu...)"
                className="w-full px-3.5 py-2.5 border border-neutral-200 text-xs placeholder:text-neutral-400 focus:outline-none focus:border-black bg-neutral-50/50"
              />
            </div>

            {/* Tóm tắt thanh toán */}
            <div className="p-4 bg-neutral-50 border border-neutral-200 flex items-center justify-between">
              <div>
                <span className="text-[10px] text-neutral-400 uppercase tracking-widest block">
                  TỔNG CHI PHÍ ({selectedSlots.length} GIỜ{peakCount > 0 ? ` · ${peakCount}H GIỜ VÀNG` : ''})
                </span>
                <span className="text-base font-bold text-neutral-950 font-sans">
                  {formatCurrency(totalPrice)}
                </span>
              </div>

              <div className="text-right text-[11px] text-neutral-500">
                <span>ĐƠN GIÁ GỐC: </span>
                <span className="font-bold text-neutral-800">
                  {formatCurrency(court.price_per_hour)}/H
                </span>
              </div>
            </div>

            {/* Nút hành động */}
            <div className="pt-2 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={onClose}
                className="w-full sm:w-auto px-4 py-2.5 text-xs uppercase tracking-wider text-neutral-600 hover:text-black border border-neutral-300 sm:border-transparent hover:border-neutral-300 transition-colors cursor-pointer"
              >
                [ HỦY ]
              </button>
              <button
                type="submit"
                disabled={createBookingMutation.isPending || selectedSlots.length === 0}
                className="w-full sm:w-auto justify-center px-6 py-3 sm:py-2.5 bg-[#111111] hover:bg-neutral-800 text-white text-xs uppercase tracking-widest transition-all disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
              >
                {createBookingMutation.isPending ? (
                  <span>[ ĐANG XÁC THỰC... ]</span>
                ) : (
                  <>
                    <span>[ XÁC NHẬN ĐẶT LỊCH ]</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
