import React, { useState } from 'react';
import type { Court } from '../types/court';
import { useCreateBooking } from '../hooks/useCourts';
import { TimeSlotGrid } from './TimeSlotGrid';
import { X, CheckCircle, AlertCircle, ArrowUpRight, MapPin } from 'lucide-react';

interface BookingModalProps {
  court: Court;
  onClose: () => void;
}

export const BookingModal: React.FC<BookingModalProps> = ({ court, onClose }) => {
  
  const generateNext7Days = () => {
    const days = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date();
      d.setDate(d.getDate() + i);
      const iso = d.toISOString().split('T')[0];
      const dayNames = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
      const label = i === 0 ? 'HÔM NAY' : i === 1 ? 'NGÀY MAI' : `${dayNames[d.getDay()]}, ${d.getDate()}/${d.getMonth() + 1}`;
      days.push({ iso, label });
    }
    return days;
  };

  const next7Days = generateNext7Days();
  const [selectedDate, setSelectedDate] = useState(next7Days[0].iso);
  const [selectedSlots, setSelectedSlots] = useState<string[]>(['08:00']);
  const [note, setNote] = useState('');
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const createBookingMutation = useCreateBooking();

  const handleToggleSlot = (slotStart: string) => {
    setSelectedSlots((prev) => {
      if (prev.includes(slotStart)) {
        return prev.filter((s) => s !== slotStart);
      } else {
        return [...prev, slotStart].sort();
      }
    });
    setMessage(null);
  };

  const totalPrice = selectedSlots.length * court.price_per_hour;

  const getBookingTimeRange = () => {
    if (selectedSlots.length === 0) return { start: '08:00:00', end: '09:00:00' };

    const sorted = [...selectedSlots].sort();
    const firstSlot = sorted[0];
    const lastSlot = sorted[sorted.length - 1];

    const [lastH, lastM] = lastSlot.split(':').map(Number);
    const endH = (lastH + 1).toString().padStart(2, '0');
    const endStr = `${endH}:${lastM.toString().padStart(2, '0')}:00`;

    return {
      start: `${firstSlot}:00`,
      end: endStr,
    };
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);

    if (selectedSlots.length === 0) {
      setMessage({ type: 'error', text: 'Vui lòng chọn ít nhất 1 khung giờ thi đấu trên lưới.' });
      return;
    }

    const { start, end } = getBookingTimeRange();

    try {
      const res = await createBookingMutation.mutateAsync({
        court_id: court.id,
        booking_date: selectedDate,
        start_time: start,
        end_time: end,
        total_price: totalPrice,
        status: 'confirmed',
      });

      setMessage({
        type: 'success',
        text: res.message || 'Đặt sân thành công! Lịch đã được lưu vào CSDL MySQL.',
      });

      setTimeout(() => {
        onClose();
      }, 1600);
    } catch (err: any) {
      setMessage({
        type: 'error',
        text: err.message || 'Khung giờ này đã bị trùng hoặc sân đang bảo trì. Vui lòng chọn ca khác.',
      });
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#111111]/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-white max-w-xl w-full border border-neutral-300 shadow-2xl my-auto">
        
        {/* 1. Header (Cảm hứng STEEL Editorial) */}
        <div className="px-6 py-5 bg-[#111111] text-white flex items-center justify-between border-b border-neutral-800">
          <div>
            <div className="flex items-center gap-2 font-mono text-[10px] tracking-widest uppercase text-neutral-400">
              <span>[ SÂN 0{court.id} ]</span>
              <span>·</span>
              <span>{court.type.toUpperCase()}</span>
            </div>
            <h3 className="text-lg sm:text-xl font-bold uppercase tracking-tight text-white mt-1">
              {court.name}
            </h3>
            <p className="font-mono text-[11px] text-neutral-400 mt-0.5 flex items-center gap-1">
              <MapPin className="w-3 h-3 text-neutral-500" />
              {court.address ? `${court.address}, ${court.district}` : court.district || 'TP. HCM'}
            </p>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 text-neutral-400 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 2. Form & Slot Grid Content */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5 font-mono text-xs">
          
          {/* Alert Message */}
          {message && (
            <div
              className={`p-3 border text-xs flex items-start gap-2 ${
                message.type === 'success'
                  ? 'bg-neutral-100 border-neutral-300 text-neutral-900'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              {message.type === 'success' ? (
                <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              )}
              <span>{message.text}</span>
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
          </div>

          {/* Ghi chú */}
          <div>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ghi chú (VD: Chuẩn bị 2 vợt carbon, 4 bóng Franklin X-40...)"
              className="w-full px-3.5 py-2.5 border border-neutral-200 text-xs placeholder:text-neutral-400 focus:outline-none focus:border-black bg-neutral-50/50"
            />
          </div>

          {/* Tóm tắt thanh toán */}
          <div className="p-4 bg-neutral-50 border border-neutral-200 flex items-center justify-between">
            <div>
              <span className="text-[10px] text-neutral-400 uppercase tracking-widest block">
                TỔNG CHI PHÍ ({selectedSlots.length} GIỜ THI ĐẤU)
              </span>
              <span className="text-base font-bold text-neutral-950 font-sans">
                {new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(totalPrice)}
              </span>
            </div>

            <div className="text-right text-[11px] text-neutral-500">
              <span>ĐƠN GIÁ: </span>
              <span className="font-bold text-neutral-800">
                {new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(court.price_per_hour)}/H
              </span>
            </div>
          </div>

          {/* Nút hành động */}
          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-xs uppercase tracking-wider text-neutral-600 hover:text-black border border-transparent hover:border-neutral-300 transition-colors cursor-pointer"
            >
              [ HỦY ]
            </button>
            <button
              type="submit"
              disabled={createBookingMutation.isPending || selectedSlots.length === 0}
              className="px-6 py-2.5 bg-[#111111] hover:bg-neutral-800 text-white text-xs uppercase tracking-widest transition-all disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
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

      </div>
    </div>
  );
};
