import React from 'react';
import { useCourtBookings } from '../hooks/useCourts';
import type { Court } from '../types/court';
import { Clock, Check, Lock, Loader2 } from 'lucide-react';

interface TimeSlotGridProps {
  court: Court;
  selectedDate: string;
  selectedSlots: string[]; // Danh sách các giờ bắt đầu đã chọn: ['08:00', '09:00']
  onToggleSlot: (slotStart: string) => void;
}

// Danh sách các ca giờ trong ngày (từ 06:00 đến 22:00, mỗi ca 60 phút)
export const OPERATING_SLOTS = [
  { start: '06:00', end: '07:00' },
  { start: '07:00', end: '08:00' },
  { start: '08:00', end: '09:00' },
  { start: '09:00', end: '10:00' },
  { start: '10:00', end: '11:00' },
  { start: '11:00', end: '12:00' },
  { start: '12:00', end: '13:00' },
  { start: '13:00', end: '14:00' },
  { start: '14:00', end: '15:00' },
  { start: '15:00', end: '16:00' },
  { start: '16:00', end: '17:00' },
  { start: '17:00', end: '18:00', isPeak: true },
  { start: '18:00', end: '19:00', isPeak: true },
  { start: '19:00', end: '20:00', isPeak: true },
  { start: '20:00', end: '21:00', isPeak: true },
  { start: '21:00', end: '22:00' },
];

export const TimeSlotGrid: React.FC<TimeSlotGridProps> = ({
  court,
  selectedDate,
  selectedSlots,
  onToggleSlot,
}) => {
  const { data: bookings, isLoading } = useCourtBookings(court.id, selectedDate);

  const isSlotBooked = (start: string, end: string) => {
    if (!bookings || bookings.length === 0) return false;

    const slotStartFormatted = `${start}:00`;
    const slotEndFormatted = `${end}:00`;

    return bookings.some((b) => {
      if (b.status === 'cancelled') return false;
      return b.start_time < slotEndFormatted && b.end_time > slotStartFormatted;
    });
  };

  const isSlotPast = (start: string) => {
    const now = new Date();
    const todayLocal = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')}`;

    if (selectedDate < todayLocal) return true;
    if (selectedDate > todayLocal) return false;

    const [slotH, slotM] = start.split(':').map(Number);
    const slotMinutes = slotH * 60 + slotM;
    const currentMinutes = now.getHours() * 60 + now.getMinutes();
    return slotMinutes <= currentMinutes;
  };

  return (
    <div className="space-y-3 font-mono text-xs">
      {/* 1. Chú thích màu sắc (Legend) */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-neutral-500 bg-neutral-100/70 p-2.5 border border-neutral-200">
        <div className="flex items-center gap-1.5">
          <span className="w-3 h-3 bg-white border border-neutral-300"></span>
          <span>CÒN TRỐNG</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-3 h-3 bg-[#111111]"></span>
          <span>ĐANG CHỌN</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-3 h-3 bg-neutral-200 border border-neutral-300"></span>
          <span>ĐÃ ĐẶT / ĐÃ QUA</span>
        </div>
      </div>

      {/* 2. Loading state */}
      {isLoading && (
        <div className="flex items-center justify-center py-8 text-neutral-800 gap-2 text-xs">
          <Loader2 className="w-4 h-4 animate-spin text-neutral-800" />
          <span>[ ĐANG TRUY VẤN LỊCH TỪ CSDL MYSQL... ]</span>
        </div>
      )}

      {/* 3. Lưới các khung giờ (Grid chuẩn STEEL) */}
      {!isLoading && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 max-h-[300px] overflow-y-auto pr-1">
          {OPERATING_SLOTS.map((slot) => {
            const booked = isSlotBooked(slot.start, slot.end);
            const past = isSlotPast(slot.start);
            const disabled = booked || past;
            const isSelected = selectedSlots.includes(slot.start);

            return (
              <button
                key={slot.start}
                type="button"
                disabled={disabled}
                onClick={() => onToggleSlot(slot.start)}
                className={`p-3 border text-left transition-all relative flex flex-col justify-between select-none ${disabled
                    ? 'bg-neutral-100 border-neutral-200 text-neutral-400 cursor-not-allowed opacity-70'
                    : isSelected
                      ? 'bg-[#111111] border-[#111111] text-white shadow-xs cursor-pointer'
                      : 'bg-white border-neutral-200 hover:border-black text-neutral-900 cursor-pointer'
                  }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold tracking-tight">
                    {slot.start} — {slot.end}
                  </span>
                  {disabled ? (
                    <Lock className="w-3 h-3 text-neutral-400" />
                  ) : isSelected ? (
                    <Check className="w-3 h-3 text-white" />
                  ) : (
                    <Clock className="w-3 h-3 text-neutral-400" />
                  )}
                </div>

                <div className="mt-2 flex items-center justify-between text-[10px]">
                  <span
                    className={`font-semibold ${disabled
                        ? 'text-neutral-400'
                        : isSelected
                          ? 'text-neutral-200'
                          : 'text-neutral-600'
                      }`}
                  >
                    {booked ? 'ĐÃ ĐẶT' : past ? 'ĐÃ QUA' : isSelected ? 'CHỌN' : 'TRỐNG'}
                  </span>

                  {slot.isPeak && !disabled && (
                    <span
                      className={`px-1 rounded text-[9px] font-bold ${isSelected
                          ? 'bg-neutral-800 text-amber-300'
                          : 'bg-amber-50 text-amber-800 border border-amber-200'
                        }`}
                    >
                      GIỜ VÀNG +20%
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
