import React from 'react';
import type { Court } from '../types/court';
import { MapPin, Clock, Heart, Share2, Sparkles, AlertCircle } from 'lucide-react';

interface CourtCardProps {
  court: Court;
  onBook?: (court: Court) => void;
}

const COURT_IMAGES: Record<number, string> = {
  1: 'https://images.unsplash.com/photo-1554068865-24cecd4e34b8?auto=format&fit=crop&w=800&q=80',
  2: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=800&q=80',
  3: 'https://images.unsplash.com/photo-1519766304817-4f37bda74a29?auto=format&fit=crop&w=800&q=80',
  4: 'https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?auto=format&fit=crop&w=800&q=80',
};

export const CourtCard: React.FC<CourtCardProps> = ({ court, onBook }) => {
  const isMaintenance = court.status === 'maintenance';
  const imageUrl =
    COURT_IMAGES[court.id] ||
    'https://images.unsplash.com/photo-1554068865-24cecd4e34b8?auto=format&fit=crop&w=800&q=80';

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(val);
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs hover:shadow-lg transition-all duration-300 flex flex-col overflow-hidden group">
      
      {/* 1. Court Image & Badges Overlay */}
      <div className="relative h-44 w-full overflow-hidden bg-slate-100">
        <img
          src={imageUrl}
          alt={court.name}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-900/75 via-slate-900/10 to-transparent"></div>

        {/* Top Badges */}
        <div className="absolute top-3 left-3 flex items-center gap-1.5">
          <span className="px-2.5 py-0.5 text-[11px] font-bold rounded-md bg-blue-600 text-white shadow-sm flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-amber-300" />
            Đơn ngày
          </span>
          <span className={`px-2.5 py-0.5 text-[11px] font-bold rounded-md shadow-sm ${
            court.type.toLowerCase() === 'indoor'
              ? 'bg-indigo-600 text-white'
              : 'bg-sky-600 text-white'
          }`}>
            {court.type === 'Indoor' ? 'Trong nhà' : 'Ngoài trời'}
          </span>
        </div>

        {/* Action icons */}
        <div className="absolute top-3 right-3 flex items-center gap-1.5">
          <button
            type="button"
            className="w-8 h-8 rounded-full bg-white/90 hover:bg-white text-slate-700 hover:text-rose-600 backdrop-blur-sm flex items-center justify-center transition-colors shadow-sm cursor-pointer"
            title="Thêm vào yêu thích"
          >
            <Heart className="w-4 h-4" />
          </button>
          <button
            type="button"
            className="w-8 h-8 rounded-full bg-white/90 hover:bg-white text-slate-700 hover:text-blue-700 backdrop-blur-sm flex items-center justify-center transition-colors shadow-sm cursor-pointer"
            title="Chia sẻ"
          >
            <Share2 className="w-4 h-4" />
          </button>
        </div>

        {/* Status tag */}
        <div className="absolute bottom-2.5 left-3">
          {isMaintenance ? (
            <span className="px-2.5 py-1 text-xs font-semibold rounded-md bg-rose-600 text-white shadow-sm flex items-center gap-1">
              <AlertCircle className="w-3.5 h-3.5" /> Đang bảo trì
            </span>
          ) : (
            <span className="text-white text-xs font-semibold drop-shadow-sm flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-sky-400 animate-pulse"></span>
              Đang mở cửa đặt lịch
            </span>
          )}
        </div>
      </div>

      {/* 2. Court Details */}
      <div className="p-4 flex-1 flex flex-col justify-between">
        <div>
          <h3 className="font-extrabold text-slate-900 text-base leading-snug tracking-tight group-hover:text-blue-700 transition-colors">
            {court.name}
          </h3>

          <div className="mt-2.5 space-y-1.5 text-xs text-slate-500">
            <div className="flex items-center gap-1.5 text-slate-600">
              <MapPin className="w-3.5 h-3.5 text-rose-500 shrink-0" />
              <span className="truncate">Tổ hợp thể thao Pickleball - TP. Hồ Chí Minh</span>
            </div>
            <div className="flex items-center gap-1.5 text-slate-600">
              <Clock className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              <span>06:00 - 22:00 (Mỗi ca 60 phút)</span>
            </div>
          </div>
        </div>

        {/* 3. Pricing & Booking Action Button */}
        <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
          <div>
            <span className="text-[11px] text-slate-400 block font-medium">Giá thuê sân</span>
            <span className="text-base font-extrabold text-blue-700">
              {formatCurrency(court.price_per_hour)}
            </span>
            <span className="text-[11px] text-slate-500 font-normal"> /h</span>
          </div>

          <button
            onClick={() => onBook && onBook(court)}
            disabled={isMaintenance}
            className={`px-5 py-2.5 rounded-xl font-black text-xs uppercase tracking-wider transition-all duration-200 shadow-xs cursor-pointer ${
              isMaintenance
                ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                : 'bg-amber-400 hover:bg-amber-500 active:bg-amber-600 text-slate-900 hover:shadow-md hover:scale-[1.02]'
            }`}
          >
            {isMaintenance ? 'Tạm ngưng' : 'ĐẶT LỊCH'}
          </button>
        </div>
      </div>

    </div>
  );
};
