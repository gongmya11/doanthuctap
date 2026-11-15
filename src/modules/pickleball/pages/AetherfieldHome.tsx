import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useCourts } from '../hooks/useCourts';
import { BookingModal } from '../component/BookingModal';
import type { Court } from '../types/court';
import { useAuthStore } from '@/modules/auth/store/useAuthStore';
import {
  Calendar,
  Clock,
  MapPin,
  ShieldCheck,
  Zap,
  ArrowUpRight,
  LogOut,
  Award,
  ChevronRight,
  Database,
  Search,
} from 'lucide-react';

const COURT_IMAGES: Record<number, string> = {
  1: 'https://images.unsplash.com/photo-1554068865-24cecd4e34b8?auto=format&fit=crop&w=1000&q=80',
  2: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=1000&q=80',
  3: 'https://images.unsplash.com/photo-1519766304817-4f37bda74a29?auto=format&fit=crop&w=1000&q=80',
  4: 'https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?auto=format&fit=crop&w=1000&q=80',
};

export const AetherfieldHome: React.FC = () => {
  const navigate = useNavigate();
  const { user, isAuthenticated, logout } = useAuthStore();
  const { data: courts, isLoading, error } = useCourts();

  const [selectedCourt, setSelectedCourt] = useState<Court | null>(null);
  const [activeFilter, setActiveFilter] = useState<'all' | 'indoor' | 'outdoor'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Lấy ngày hiện tại hiển thị theo tiếng Việt
  const getFormattedDate = () => {
    const days = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'];
    const now = new Date();
    const dayName = days[now.getDay()];
    const dateStr = `${now.getDate().toString().padStart(2, '0')}/${(now.getMonth() + 1).toString().padStart(2, '0')}/${now.getFullYear()}`;
    return `${dayName}, ${dateStr}`;
  };

  const filteredCourts = courts?.filter((c) => {
    const matchesSearch = c.name.toLowerCase().includes(searchQuery.toLowerCase());
    if (!matchesSearch) return false;
    if (activeFilter === 'indoor') return c.type.toLowerCase() === 'indoor';
    if (activeFilter === 'outdoor') return c.type.toLowerCase() === 'outdoor';
    return true;
  });

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(val);
  };

  return (
    <div className="min-h-screen bg-[#fafafa] text-slate-900 font-sans selection:bg-[#ccff00] selection:text-slate-950">
      
      {/* 1. TOP NAVBAR (Aetherfield Minimalist Nav) */}
      <nav className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-slate-200/80 transition-all">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="h-16 flex items-center justify-between gap-4">
            
            {/* Logo */}
            <div className="flex items-center gap-6">
              <Link to="/" className="flex items-center gap-2 group">
                <span className="w-8 h-8 rounded-lg bg-slate-950 text-[#ccff00] font-black text-sm flex items-center justify-center tracking-tighter group-hover:scale-105 transition-transform">
                  PB
                </span>
                <div className="flex flex-col">
                  <span className="font-extrabold text-sm sm:text-base tracking-tighter leading-none text-slate-950">
                    AETHERFIELD<span className="text-slate-400 font-normal"> / ARENA</span>
                  </span>
                  <span className="text-[9px] uppercase tracking-widest text-slate-400 font-bold mt-0.5">
                    Pickleball System
                  </span>
                </div>
              </Link>

              {/* Navigation links */}
              <div className="hidden md:flex items-center gap-6 text-xs font-bold text-slate-600">
                <a href="#courts" className="hover:text-slate-950 transition-colors">
                  Sân thi đấu
                </a>
                <a href="#metrics" className="hover:text-slate-950 transition-colors">
                  Tiêu chuẩn
                </a>
                <a href="#features" className="hover:text-slate-950 transition-colors">
                  Dịch vụ & Tiện ích
                </a>
              </div>
            </div>

            {/* Right: Date & Auth Actions */}
            <div className="flex items-center gap-3">
              <div className="hidden lg:flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 text-[11px] font-semibold text-slate-600">
                <Calendar className="w-3.5 h-3.5 text-slate-500" />
                <span>{getFormattedDate()}</span>
              </div>

              {isAuthenticated && user ? (
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-2 bg-slate-100 px-3 py-1.5 rounded-full border border-slate-200">
                    <span className="w-6 h-6 rounded-full bg-slate-950 text-[#ccff00] font-black text-xs flex items-center justify-center">
                      {user.full_name?.charAt(0).toUpperCase()}
                    </span>
                    <span className="text-xs font-bold text-slate-800 hidden sm:inline">
                      {user.full_name}
                    </span>
                  </div>

                  <button
                    onClick={() => logout()}
                    className="p-2 rounded-full hover:bg-slate-100 text-slate-500 hover:text-rose-600 transition-colors cursor-pointer"
                    title="Đăng xuất"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => navigate('/login')}
                    className="px-3.5 py-1.5 text-xs font-bold text-slate-700 hover:text-slate-950 transition-colors cursor-pointer"
                  >
                    Đăng nhập
                  </button>
                  <button
                    onClick={() => {
                      const el = document.getElementById('courts');
                      el?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="px-4 py-2 bg-[#ccff00] hover:bg-[#b8e600] active:scale-95 text-slate-950 font-black text-xs uppercase tracking-wider rounded-full shadow-xs hover:shadow transition-all cursor-pointer flex items-center gap-1"
                  >
                    <span>Đặt sân ngay</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

          </div>
        </div>
      </nav>

      {/* 2. HERO SECTION (Aetherfield High-Impact Minimalist) */}
      <section className="relative pt-12 sm:pt-20 pb-16 sm:pb-24 overflow-hidden border-b border-slate-200">
        
        {/* Subtle grid pattern background */}
        <div className="absolute inset-0 opacity-[0.03] bg-[radial-gradient(#000000_1px,transparent_1px)] [background-size:24px_24px] pointer-events-none"></div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            
            {/* Left Content (7 cols) */}
            <div className="lg:col-span-7 space-y-6">
              
              {/* Eyebrow badge */}
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-900 text-white text-[11px] font-bold tracking-wider uppercase">
                <span className="w-2 h-2 rounded-full bg-[#ccff00] animate-ping"></span>
                <span>Chuẩn thi đấu USAPA 2026</span>
              </div>

              <h1 className="text-4xl sm:text-6xl font-black tracking-tight text-slate-950 leading-[1.08]">
                Không gian Pickleball chuyên nghiệp. <br />
                <span className="text-slate-400 font-extrabold">Đặt sân thông minh.</span>
              </h1>

              <p className="text-sm sm:text-base text-slate-600 max-w-xl font-normal leading-relaxed">
                Tổ hợp sân thi đấu tiêu chuẩn quốc tế với hệ thống đèn chống chói 500 Lux, máy lạnh điều hòa trong nhà và cơ chế khóa giờ tự động 100% chống xung đột lịch.
              </p>

              {/* Action buttons */}
              <div className="pt-2 flex flex-wrap items-center gap-3">
                <a
                  href="#courts"
                  className="px-6 py-3.5 bg-slate-950 hover:bg-slate-800 text-white font-bold text-xs uppercase tracking-wider rounded-xl shadow-md transition-all flex items-center gap-2 cursor-pointer"
                >
                  <span>Xem lịch & Đặt sân</span>
                  <ChevronRight className="w-4 h-4 text-[#ccff00]" />
                </a>

                <div className="flex items-center gap-2 px-4 py-3 bg-white rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 shadow-2xs">
                  <Database className="w-4 h-4 text-blue-600" />
                  <span>Đồng bộ thời gian thực: MySQL pickleball_db</span>
                </div>
              </div>

            </div>

            {/* Right Preview Card (5 cols) */}
            <div className="lg:col-span-5">
              <div className="bg-white rounded-3xl p-6 shadow-xl border border-slate-200/80 relative">
                
                <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">
                      Tình trạng sân hôm nay
                    </span>
                    <span className="text-base font-extrabold text-slate-900">
                      Tổ Hợp Arena Club
                    </span>
                  </div>
                  <span className="px-2.5 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-xs rounded-full flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                    Đang hoạt động
                  </span>
                </div>

                {/* Live court item highlights */}
                <div className="mt-4 space-y-3">
                  <div className="p-3 bg-slate-50 rounded-2xl flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center font-black text-xs">
                        VIP
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-slate-900">Sân Trong Nhà (Indoor)</h4>
                        <p className="text-[11px] text-slate-500">Mặt sàn Cushion 8 lớp, máy lạnh</p>
                      </div>
                    </div>
                    <span className="text-xs font-black text-slate-900">200.000 đ/h</span>
                  </div>

                  <div className="p-3 bg-slate-50 rounded-2xl flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-[#ccff00] text-slate-950 flex items-center justify-center font-black text-xs">
                        STD
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-slate-900">Sân Ngoài Trời (Outdoor)</h4>
                        <p className="text-[11px] text-slate-500">Thoáng đãng, dàn đèn đêm</p>
                      </div>
                    </div>
                    <span className="text-xs font-black text-slate-900">150.000 đ/h</span>
                  </div>
                </div>

                {/* Footer preview note */}
                <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                  <div className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    <span>06:00 - 22:00</span>
                  </div>
                  <span className="font-semibold text-slate-700">Khóa giờ tự động 100%</span>
                </div>

              </div>
            </div>

          </div>
        </div>
      </section>

      {/* 3. METRICS SECTION (Aetherfield 4-Box Minimalist Grid) */}
      <section id="metrics" className="border-b border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-2 md:grid-cols-4 divide-y md:divide-y-0 divide-x divide-slate-200">
            
            <div className="p-6 sm:p-8">
              <span className="text-3xl sm:text-5xl font-black text-slate-950 tracking-tight block">
                04
              </span>
              <span className="text-xs sm:text-sm font-bold text-slate-500 mt-2 block">
                Sân thi đấu chuẩn quốc tế
              </span>
              <p className="text-[11px] text-slate-400 mt-1">Gồm 2 sân trong nhà & 2 sân ngoài trời</p>
            </div>

            <div className="p-6 sm:p-8">
              <span className="text-3xl sm:text-5xl font-black text-slate-950 tracking-tight block">
                100%
              </span>
              <span className="text-xs sm:text-sm font-bold text-slate-500 mt-2 block">
                Chống Double-Booking
              </span>
              <p className="text-[11px] text-slate-400 mt-1">Kiểm tra xung đột trực tiếp tầng CSDL</p>
            </div>

            <div className="p-6 sm:p-8">
              <span className="text-3xl sm:text-5xl font-black text-slate-950 tracking-tight block">
                16h
              </span>
              <span className="text-xs sm:text-sm font-bold text-slate-500 mt-2 block">
                Thời gian mở cửa mỗi ngày
              </span>
              <p className="text-[11px] text-slate-400 mt-1">Từ 06:00 sáng đến 22:00 đêm</p>
            </div>

            <div className="p-6 sm:p-8">
              <span className="text-3xl sm:text-5xl font-black text-slate-950 tracking-tight block">
                30s
              </span>
              <span className="text-xs sm:text-sm font-bold text-slate-500 mt-2 block">
                Thời gian đặt sân hoàn tất
              </span>
              <p className="text-[11px] text-slate-400 mt-1">Lưới chọn ca giờ trực quan 1 chạm</p>
            </div>

          </div>
        </div>
      </section>

      {/* 4. COURTS GRID SECTION (Clean minimalist cards with Aetherfield style) */}
      <section id="courts" className="py-16 sm:py-24 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Header Section */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div>
            <span className="text-xs font-black uppercase tracking-widest text-slate-400">
              Danh mục sân sẵn sàng
            </span>
            <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-slate-950 mt-1">
              Chọn sân & Khung giờ phù hợp
            </h2>
          </div>

          {/* Filter Pills & Search */}
          <div className="flex flex-wrap items-center gap-2">
            
            {/* Search */}
            <div className="relative">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm tên sân..."
                className="pl-8 pr-3 py-1.5 text-xs rounded-full border border-slate-200 bg-white focus:outline-none focus:ring-1 focus:ring-slate-900"
              />
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
            </div>

            {/* Filter buttons */}
            <div className="bg-slate-200/80 p-1 rounded-full flex items-center text-xs font-bold">
              <button
                onClick={() => setActiveFilter('all')}
                className={`px-3 py-1 rounded-full transition-all cursor-pointer ${
                  activeFilter === 'all' ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Tất cả
              </button>
              <button
                onClick={() => setActiveFilter('indoor')}
                className={`px-3 py-1 rounded-full transition-all cursor-pointer ${
                  activeFilter === 'indoor' ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Trong nhà
              </button>
              <button
                onClick={() => setActiveFilter('outdoor')}
                className={`px-3 py-1 rounded-full transition-all cursor-pointer ${
                  activeFilter === 'outdoor' ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Ngoài trời
              </button>
            </div>

          </div>
        </div>

        {/* Loading skeleton */}
        {isLoading && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="bg-white rounded-3xl h-96 border border-slate-200 animate-pulse p-4 flex flex-col justify-between">
                <div className="h-48 bg-slate-200 rounded-2xl"></div>
                <div className="space-y-2 mt-4">
                  <div className="h-4 bg-slate-200 rounded w-3/4"></div>
                  <div className="h-3 bg-slate-200 rounded w-1/2"></div>
                </div>
                <div className="h-10 bg-slate-200 rounded-xl mt-6"></div>
              </div>
            ))}
          </div>
        )}

        {/* Error message */}
        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 p-8 rounded-3xl text-center max-w-md mx-auto">
            <h4 className="font-bold">Lỗi tải dữ liệu từ CSDL</h4>
            <p className="text-xs text-rose-600 mt-1">{error.message}</p>
          </div>
        )}

        {/* Courts Grid */}
        {!isLoading && !error && filteredCourts && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {filteredCourts.map((court) => {
              const isMaintenance = court.status === 'maintenance';
              const img = COURT_IMAGES[court.id] || COURT_IMAGES[1];

              return (
                <div
                  key={court.id}
                  className="bg-white rounded-3xl border border-slate-200/90 overflow-hidden shadow-xs hover:shadow-xl transition-all duration-300 flex flex-col group"
                >
                  {/* Image */}
                  <div className="relative h-48 w-full overflow-hidden bg-slate-100">
                    <img
                      src={img}
                      alt={court.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
                    />
                    <div className="absolute top-3 left-3 flex items-center gap-1.5">
                      <span className="px-2.5 py-0.5 rounded-full bg-slate-950 text-white text-[10px] font-bold tracking-wider uppercase">
                        {court.type === 'Indoor' ? 'Trong nhà' : 'Ngoài trời'}
                      </span>
                    </div>

                    <div className="absolute bottom-2.5 right-3">
                      <span className="px-2.5 py-0.5 rounded-full bg-white/90 backdrop-blur-md text-slate-900 font-black text-xs shadow-xs">
                        {formatCurrency(court.price_per_hour)}/h
                      </span>
                    </div>
                  </div>

                  {/* Body */}
                  <div className="p-5 flex-1 flex flex-col justify-between">
                    <div>
                      <h3 className="font-extrabold text-slate-900 text-base leading-snug tracking-tight">
                        {court.name}
                      </h3>
                      <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-rose-500" />
                        Tổ hợp Pickleball Arena
                      </p>

                      <div className="mt-3 py-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-600">
                        <span>Trạng thái:</span>
                        <span className={`font-bold ${isMaintenance ? 'text-amber-600' : 'text-emerald-600'}`}>
                          {isMaintenance ? 'Bảo trì' : 'Sẵn sàng'}
                        </span>
                      </div>
                    </div>

                    {/* Button */}
                    <div className="mt-4 pt-3 border-t border-slate-100">
                      <button
                        onClick={() => setSelectedCourt(court)}
                        disabled={isMaintenance}
                        className={`w-full py-3 px-4 rounded-xl font-black text-xs uppercase tracking-wider transition-all duration-150 cursor-pointer flex items-center justify-center gap-1.5 ${
                          isMaintenance
                            ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                            : 'bg-slate-950 hover:bg-slate-800 active:scale-[0.99] text-[#ccff00] shadow-sm hover:shadow'
                        }`}
                      >
                        <span>{isMaintenance ? 'Tạm ngưng phục vụ' : 'ĐẶT LỊCH NGAY'}</span>
                        {!isMaintenance && <ArrowUpRight className="w-3.5 h-3.5 text-[#ccff00]" />}
                      </button>
                    </div>

                  </div>
                </div>
              );
            })}
          </div>
        )}

      </section>

      {/* 5. FEATURES / HIGHLIGHTS SECTION (Aetherfield Clean Style) */}
      <section id="features" className="py-16 bg-slate-900 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          
          <div className="max-w-2xl mb-12">
            <span className="text-xs font-bold uppercase tracking-widest text-[#ccff00]">
              Tiện ích & Tiêu chuẩn
            </span>
            <h2 className="text-3xl sm:text-4xl font-black tracking-tight mt-1 text-white">
              Được thiết kế cho người chơi chuyên nghiệp
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="p-8 rounded-3xl bg-slate-800/60 border border-slate-700/60 space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-[#ccff00] text-slate-950 flex items-center justify-center font-black">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold">Chống trùng lịch 100%</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Hệ thống backend kiểm tra xung đột thời gian thực và khóa ngay các slot đã được đặt, đảm bảo bạn luôn có sân khi đến.
              </p>
            </div>

            <div className="p-8 rounded-3xl bg-slate-800/60 border border-slate-700/60 space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-white text-slate-950 flex items-center justify-center font-black">
                <Award className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold">Mặt sân tiêu chuẩn quốc tế</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Mặt sân sơn Cushion nhiều lớp giảm chấn thương, đèn LED 500 Lux chuẩn giải đấu, có phòng thay đồ & tắm nước nóng lạnh.
              </p>
            </div>

            <div className="p-8 rounded-3xl bg-slate-800/60 border border-slate-700/60 space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-[#ccff00] text-slate-950 flex items-center justify-center font-black">
                <Zap className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold">Dịch vụ trọn gói đi kèm</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Cho thuê vợt carbon chuyên dụng, bóng Franklin X-40 chuẩn thi đấu, hỗ trợ trọng tài và tổ chức giải đấu giao lưu.
              </p>
            </div>
          </div>

        </div>
      </section>

      {/* 6. BOLD AETHERFIELD MARQUEE BANNER FOOTER */}
      <section className="bg-[#ccff00] text-slate-950 py-10 sm:py-14 overflow-hidden border-y border-slate-950/10">
        <div className="whitespace-nowrap flex select-none">
          <div className="flex items-center gap-8 text-3xl sm:text-6xl font-black uppercase tracking-tighter animate-marquee">
            <span>AETHERFIELD ARENA</span>
            <span>•</span>
            <span>PICKLEBALL 2026</span>
            <span>•</span>
            <span>SMARTER COURT BOOKING</span>
            <span>•</span>
            <span>CHỐNG TRÙNG LỊCH 100%</span>
            <span>•</span>
            <span>AETHERFIELD ARENA</span>
            <span>•</span>
            <span>PICKLEBALL 2026</span>
            <span>•</span>
          </div>
        </div>
      </section>

      {/* 7. CLEAN FOOTER */}
      <footer className="bg-white py-12 border-t border-slate-200 text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded bg-slate-950 text-[#ccff00] font-black text-xs flex items-center justify-center">
              PB
            </span>
            <span className="font-extrabold text-slate-900">Pickleball Arena & Aetherfield</span>
            <span>© 2026 Đồ Án Thực Tập. All rights reserved.</span>
          </div>

          <div className="flex items-center gap-6 font-semibold text-slate-600">
            <a href="#courts" className="hover:text-slate-950">Đặt sân</a>
            <Link to="/login" className="hover:text-slate-950">Đăng nhập</Link>
            <Link to="/register" className="hover:text-slate-950">Đăng ký</Link>
          </div>
        </div>
      </footer>

      {/* Booking Modal with TimeSlotGrid */}
      {selectedCourt && (
        <BookingModal
          court={selectedCourt}
          onClose={() => setSelectedCourt(null)}
        />
      )}

    </div>
  );
};
