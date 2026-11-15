import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useCourts } from '../hooks/useCourts';
import { BookingModal } from '../component/BookingModal';
import type { Court } from '../types/court';
import { useAuthStore } from '@/modules/auth/store/useAuthStore';
import { useProducts } from '@/modules/store/hooks/useProducts';
import { ProductCard } from '@/modules/store/component/ProductCard';
import { CartDrawer } from '@/modules/store/component/CartDrawer';
import { useCartStore } from '@/modules/store/store/useCartStore';
import {
  ArrowUpRight,
  ArrowUp,
  LogOut,
  MapPin,
  Image as ImageIcon,
  ShoppingBag,
  Search,
  Filter,
} from 'lucide-react';

export const SteelPickleballHome: React.FC = () => {
  const navigate = useNavigate();
  const { user, isAuthenticated, logout } = useAuthStore();
  const { data: courts, isLoading: courtsLoading, error: courtsError } = useCourts();
  
  const [selectedCourt, setSelectedCourt] = useState<Court | null>(null);
  const [courtFilter, setCourtFilter] = useState<'all' | 'indoor' | 'outdoor'>('all');
  const [showBackToTop, setShowBackToTop] = useState(false);

  // Store state & categorization
  const [productCategory, setProductCategory] = useState<string>('all');
  const [productBrand, setProductBrand] = useState<string>('all');
  const [productSearch, setProductSearch] = useState<string>('');
  
  const { data: products, isLoading: productsLoading, error: productsError } = useProducts(
    productCategory,
    productSearch,
    productBrand
  );
  const { toggleCart, totalItems } = useCartStore();

  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 400) {
        setShowBackToTop(true);
      } else {
        setShowBackToTop(false);
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    });
  };

  const scrollToSection = (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    e.preventDefault();
    const element = document.getElementById(id);
    if (element) {
      const navHeight = 80;
      const elementPosition = element.getBoundingClientRect().top + window.pageYOffset;
      window.scrollTo({
        top: elementPosition - navHeight,
        behavior: 'smooth',
      });
    }
  };

  const filteredCourts = courts?.filter((c) => {
    if (courtFilter === 'indoor') return c.type.toLowerCase() === 'indoor';
    if (courtFilter === 'outdoor') return c.type.toLowerCase() === 'outdoor';
    return true;
  });

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(val);
  };

  return (
    <div className="min-h-screen bg-[#fbfbfb] text-[#111111] font-sans selection:bg-[#111111] selection:text-[#fbfbfb]">

      {/* 1. TOP EDITORIAL NAVBAR (Cảm hứng STEEL Saigon - Đảm bảo KHÔNG BỊ XUỐNG DÒNG) */}
      <nav className="sticky top-0 z-40 bg-[#fbfbfb]/95 backdrop-blur-md border-b border-neutral-200">
        <div className="max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8">
          <div className="h-20 flex items-center justify-between gap-3 lg:gap-6 overflow-x-auto scrollbar-none">

            {/* Brand Logo & Editorial Kicker (Giữ cố định trên 1 dòng) */}
            <Link to="/" className="flex flex-col group shrink-0 whitespace-nowrap">
              <span className="font-extrabold text-sm sm:text-base tracking-tight uppercase leading-none whitespace-nowrap">
                HOUSE OF STEEL <span className="font-light text-neutral-400">______</span> PICKLEBALL
              </span>
              <span className="font-mono text-[9px] sm:text-[10px] tracking-widest uppercase text-neutral-500 mt-1 whitespace-nowrap">
                NỀN TẢNG ĐẶT SÂN · TP. HCM
              </span>
            </Link>

            {/* Middle Nav Links: [01] đến [04] (CHỐNG XUỐNG DÒNG TUYỆT ĐỐI) */}
            <div className="hidden xl:flex items-center gap-6 2xl:gap-8 font-mono text-[11px] 2xl:text-xs tracking-wider uppercase text-neutral-600 shrink-0">
              <a
                href="#courts"
                onClick={(e) => scrollToSection(e, 'courts')}
                className="whitespace-nowrap hover:text-black transition-colors py-2 cursor-pointer"
              >
                [01] SÂN THI ĐẤU
              </a>
              <a
                href="#store"
                onClick={(e) => scrollToSection(e, 'store')}
                className="whitespace-nowrap hover:text-black transition-colors py-2 cursor-pointer"
              >
                [02] CỬA HÀNG DỤNG CỤ
              </a>
              <a
                href="#recovery"
                onClick={(e) => scrollToSection(e, 'recovery')}
                className="whitespace-nowrap hover:text-black transition-colors py-2 cursor-pointer"
              >
                [03] KHU PHỤC HỒI
              </a>
              <a
                href="#specs"
                onClick={(e) => scrollToSection(e, 'specs')}
                className="whitespace-nowrap hover:text-black transition-colors py-2 cursor-pointer"
              >
                [04] TIÊU CHUẨN
              </a>
            </div>

            {/* Right: Auth, Cart & Booking Button (CHỐNG XUỐNG DÒNG) */}
            <div className="flex items-center gap-2.5 sm:gap-4 shrink-0 whitespace-nowrap">

              {/* Nút Giỏ hàng Pro Shop */}
              <button
                onClick={toggleCart}
                className="px-3 py-2 border border-neutral-300 hover:border-black font-mono text-xs uppercase tracking-wider text-neutral-800 transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <ShoppingBag className="w-3.5 h-3.5 text-neutral-600" />
                <span>GIỎ HÀNG</span>
                <span className="ml-1 px-1.5 py-0.2 bg-[#111111] text-white text-[10px] font-bold">
                  {totalItems()}
                </span>
              </button>

              {isAuthenticated && user ? (
                <div className="flex items-center gap-2 shrink-0 whitespace-nowrap">
                  <div className="flex items-center gap-2 bg-neutral-100 px-3.5 py-1.5 rounded-full border border-neutral-200 shrink-0">
                    <span className="font-mono text-xs font-bold text-neutral-800 whitespace-nowrap">
                      {user.full_name}
                    </span>
                    <span className="font-mono text-[9px] uppercase px-1.5 py-0.2 bg-neutral-900 text-neutral-100 rounded shrink-0">
                      {user.role}
                    </span>
                  </div>

                  <button
                    onClick={() => logout()}
                    className="p-2 text-neutral-500 hover:text-black transition-colors cursor-pointer shrink-0"
                    title="Đăng xuất"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2 sm:gap-3 shrink-0 whitespace-nowrap">
                  <button
                    onClick={() => navigate('/login')}
                    className="px-3 sm:px-4 py-2 font-mono text-[11px] sm:text-xs uppercase tracking-wider text-neutral-800 hover:text-black transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    HỘI VIÊN ĐĂNG NHẬP
                  </button>
                  <a
                    href="#courts"
                    className="px-4 sm:px-5 py-2.5 bg-[#111111] hover:bg-neutral-800 text-white font-mono text-[11px] sm:text-xs uppercase tracking-wider transition-all cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 shadow-xs"
                  >
                    <span>ĐẶT SÂN</span>
                    <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                  </a>
                </div>
              )}
            </div>

          </div>
        </div>
      </nav>

      {/* 2. COMPACT HERO BANNER */}
      <section className="py-10 sm:py-14 border-b border-neutral-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="space-y-2">
              <span className="font-mono text-xs uppercase tracking-widest text-neutral-400 block">
                NỀN TẢNG ĐẶT SÂN PICKLEBALL
              </span>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight uppercase leading-tight text-[#111111]">
                TẬP HỢP SÂN PICKLEBALL TOÀN TP. HỒ CHÍ MINH
              </h1>
              <p className="text-xs sm:text-sm text-neutral-500 max-w-xl leading-relaxed">
                Đặt sân nhanh chóng với hệ thống khóa giờ tự động, chống xung đột lịch 100%. Mặt sân tiêu chuẩn USAPA từ nhiều quận trên toàn thành phố.
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0 self-start md:self-auto">
              <a
                href="#courts"
                onClick={(e) => scrollToSection(e, 'courts')}
                className="px-5 py-3 bg-[#111111] hover:bg-neutral-800 text-white font-mono text-xs uppercase tracking-widest transition-all inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shadow-xs"
              >
                <span>[ ĐẶT SÂN ]</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </a>
              <a
                href="#store"
                onClick={(e) => scrollToSection(e, 'store')}
                className="px-5 py-3 border border-neutral-300 hover:border-black font-mono text-xs uppercase tracking-widest text-neutral-800 transition-colors cursor-pointer whitespace-nowrap"
              >
                [ CỬA HÀNG ]
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* 3. ARCHITECTURAL METRICS GRID */}
      <section id="specs" className="border-b border-neutral-200 bg-white">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-neutral-200 font-mono">

            <div className="p-8 space-y-2">
              <span className="text-[11px] uppercase tracking-widest text-neutral-400 block whitespace-nowrap">
                [01] HỆ THỐNG SÂN
              </span>
              <span className="text-3xl sm:text-4xl font-extrabold tracking-tight text-neutral-900 block font-sans whitespace-nowrap">
                NHIỀU QUẬN
              </span>
              <p className="text-xs text-neutral-500 leading-normal">
                Sân Indoor & Outdoor từ Quận 1, Q.3, Q.7, Thủ Đức, Bình Thạnh, Phú Nhuận...
              </p>
            </div>

            <div className="p-8 space-y-2">
              <span className="text-[11px] uppercase tracking-widest text-neutral-400 block whitespace-nowrap">
                [02] TIÊU CHUẨN MẶT SÂN
              </span>
              <span className="text-3xl sm:text-4xl font-extrabold tracking-tight text-neutral-900 block font-sans whitespace-nowrap">
                USAPA
              </span>
              <p className="text-xs text-neutral-500 leading-normal">
                Mặt sân Cushion Acrylic, đèn LED 500 Lux chuẩn thi đấu quốc tế.
              </p>
            </div>

            <div className="p-8 space-y-2">
              <span className="text-[11px] uppercase tracking-widest text-neutral-400 block whitespace-nowrap">
                [03] HỆ THỐNG CHIẾU SÁNG
              </span>
              <span className="text-3xl sm:text-4xl font-extrabold tracking-tight text-neutral-900 block font-sans whitespace-nowrap">
                500 LUX
              </span>
              <p className="text-xs text-neutral-500 leading-normal">
                Đèn LED chống chói chuẩn thi đấu truyền hình quốc tế.
              </p>
            </div>

            <div className="p-8 space-y-2">
              <span className="text-[11px] uppercase tracking-widest text-neutral-400 block whitespace-nowrap">
                [04] BẢO ĐẢM LỊCH ĐẶT
              </span>
              <span className="text-3xl sm:text-4xl font-extrabold tracking-tight text-neutral-900 block font-sans whitespace-nowrap">
                AN TOÀN
              </span>
              <p className="text-xs text-neutral-500 leading-normal">
                Hệ thống tự động kiểm tra và chống trùng lịch đặt sân theo thời gian thực.
              </p>
            </div>

          </div>
        </div>
      </section>

      {/* 4. COURTS SHOWCASE SECTION (HOÀN TOÀN BỎ PHẦN TÌM KIẾM THEO YÊU CẦU) */}
      <section id="courts" className="py-20 sm:py-28 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">

        {/* Section Heading & Category Filters (Bỏ tìm kiếm) */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-neutral-200">
          <div>
            <span className="font-mono text-xs uppercase tracking-widest text-neutral-400 block whitespace-nowrap">
              DANH MỤC SÂN THI ĐẤU
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight uppercase text-neutral-950 mt-1">
              KHÔNG GIAN SÂN VÀ BẢNG GIÁ NIÊM YẾT
            </h2>
          </div>

          {/* Filter Pills Tối giản */}
          <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider shrink-0 whitespace-nowrap overflow-x-auto">
            <button
              onClick={() => setCourtFilter('all')}
              className={`px-4 py-2 border transition-all cursor-pointer whitespace-nowrap ${
                courtFilter === 'all'
                  ? 'bg-neutral-900 text-white border-neutral-900'
                  : 'bg-transparent text-neutral-600 border-neutral-300 hover:border-black'
              }`}
            >
              [ TẤT CẢ SÂN ]
            </button>
            <button
              onClick={() => setCourtFilter('indoor')}
              className={`px-4 py-2 border transition-all cursor-pointer whitespace-nowrap ${
                courtFilter === 'indoor'
                  ? 'bg-neutral-900 text-white border-neutral-900'
                  : 'bg-transparent text-neutral-600 border-neutral-300 hover:border-black'
              }`}
            >
              [ TRONG NHÀ ]
            </button>
            <button
              onClick={() => setCourtFilter('outdoor')}
              className={`px-4 py-2 border transition-all cursor-pointer whitespace-nowrap ${
                courtFilter === 'outdoor'
                  ? 'bg-neutral-900 text-white border-neutral-900'
                  : 'bg-transparent text-neutral-600 border-neutral-300 hover:border-black'
              }`}
            >
              [ NGOÀI TRỜI ]
            </button>
          </div>
        </div>

        {/* Loading state */}
        {courtsLoading && (
          <div className="py-16 text-center font-mono text-xs uppercase tracking-widest text-neutral-400 whitespace-nowrap">
            [ ĐANG TẢI DỮ LIỆU... ]
          </div>
        )}

        {/* Error state */}
        {courtsError && (
          <div className="py-16 text-center font-mono text-xs uppercase text-rose-600">
            [ LỖI TẢI DỮ LIỆU: {courtsError.message} ]
          </div>
        )}

        {/* Court Cards Grid */}
        {!courtsLoading && !courtsError && filteredCourts && (
          <div className="mt-12 grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-12">
            {filteredCourts.map((court, index) => {
              const isMaintenance = court.status === 'maintenance';

              return (
                <div
                  key={court.id}
                  className="bg-white border border-neutral-200 overflow-hidden flex flex-col group transition-all duration-300 hover:border-neutral-900"
                >

                  {/* Image Placeholder Frame (Chỉ hiển thị placeholder + Alt text chuẩn bị chèn CSDL) */}
                  <div className="relative h-64 sm:h-72 w-full bg-neutral-100 flex flex-col items-center justify-center p-6 text-center border-b border-neutral-200 select-none">

                    <div className="w-12 h-12 rounded-full border border-neutral-300 bg-white flex items-center justify-center text-neutral-400 mb-3 group-hover:scale-105 transition-transform">
                      <ImageIcon className="w-5 h-5 text-neutral-500" />
                    </div>

                    <span className="font-mono text-[11px] uppercase tracking-widest text-neutral-400 block whitespace-nowrap">
                      [ HÌNH ẢNH SÂN {index + 1} ]
                    </span>
                    <p className="font-mono text-xs text-neutral-600 max-w-sm mt-1">
                      {court.name} — {court.type}
                    </p>

                    {/* Top Monospace Tag */}
                    <div className="absolute top-4 left-4">
                      <span className="font-mono text-[10px] tracking-widest uppercase px-2.5 py-1 bg-white border border-neutral-200 text-neutral-800 whitespace-nowrap">
                        [ SÂN 0{court.id} · {court.type.toUpperCase()} ]
                      </span>
                    </div>

                    {/* Status Pill */}
                    <div className="absolute top-4 right-4">
                      <span
                        className={`font-mono text-[10px] tracking-widest uppercase px-2.5 py-1 border whitespace-nowrap ${isMaintenance
                          ? 'bg-rose-50 text-rose-700 border-rose-200'
                          : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          }`}
                      >
                        {isMaintenance ? 'BẢO TRÌ' : 'HOẠT ĐỘNG'}
                      </span>
                    </div>

                  </div>

                  {/* Body Info */}
                  <div className="p-6 sm:p-8 flex-1 flex flex-col justify-between space-y-6">
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs text-neutral-400 uppercase tracking-widest whitespace-nowrap">
                          THÔNG SỐ SÂN
                        </span>
                        <span className="font-mono text-xs text-neutral-500 flex items-center gap-1 whitespace-nowrap">
                          <MapPin className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                          {court.district || 'TP. HCM'}
                        </span>
                      </div>

                      <h3 className="text-xl sm:text-2xl font-bold uppercase tracking-tight text-neutral-900 mt-2">
                        {court.name}
                      </h3>
                      {court.address && (
                        <p className="font-mono text-[11px] text-neutral-400 mt-1 flex items-center gap-1">
                          <MapPin className="w-3 h-3 shrink-0" />
                          {court.address}
                        </p>
                      )}

                      <div className="mt-4 pt-4 border-t border-neutral-100 font-mono text-xs space-y-2 text-neutral-600">
                        <div className="flex justify-between items-center">
                          <span className="text-neutral-400 whitespace-nowrap">LOẠI MẶT SÀN:</span>
                          <span className="text-neutral-900 font-semibold text-right">Cushion Acrylic 8 Lớp</span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-neutral-400 whitespace-nowrap">ĐỘ CAO TRẦN:</span>
                          <span className="text-neutral-900 font-semibold text-right">Chuẩn Thi Đấu (Trần cao 9m)</span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-neutral-400 whitespace-nowrap">KHUNG GIỜ:</span>
                          <span className="text-neutral-900 font-semibold text-right">06:00 — 22:00 Hàng Ngày</span>
                        </div>
                      </div>
                    </div>

                    {/* Pricing & Booking Button (CHỐNG XUỐNG DÒNG) */}
                    <div className="pt-6 border-t border-neutral-200 flex items-center justify-between gap-4">
                      <div className="shrink-0 whitespace-nowrap">
                        <span className="font-mono text-[10px] text-neutral-400 uppercase tracking-widest block whitespace-nowrap">
                          GIÁ THUÊ NIÊM YẾT
                        </span>
                        <span className="font-mono text-lg font-bold text-neutral-950 whitespace-nowrap">
                          {formatCurrency(court.price_per_hour)}
                        </span>
                        <span className="font-mono text-xs text-neutral-500 whitespace-nowrap"> / GIỜ</span>
                      </div>

                      <button
                        onClick={() => setSelectedCourt(court)}
                        disabled={isMaintenance}
                        className={`px-5 sm:px-6 py-3 font-mono text-xs uppercase tracking-widest transition-all cursor-pointer inline-flex items-center gap-2 shrink-0 whitespace-nowrap ${isMaintenance
                          ? 'bg-neutral-100 text-neutral-400 border border-neutral-200 cursor-not-allowed'
                          : 'bg-[#111111] hover:bg-neutral-800 text-white shadow-xs hover:shadow'
                          }`}
                      >
                        <span className="whitespace-nowrap">{isMaintenance ? 'TẠM NGƯNG' : 'ĐẶT LỊCH NGAY'}</span>
                        {!isMaintenance && <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />}
                      </button>
                    </div>

                  </div>

                </div>
              );
            })}
          </div>
        )}

      </section>

      {/* 5. PRO SHOP / CỬA HÀNG DỤNG CỤ PICKLEBALL (THEGIOIPICKLEBALL MODEL) */}
      <section id="store" className="py-20 sm:py-28 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 border-t border-neutral-200">
        
        {/* Section Heading */}
        <div className="pb-8 border-b border-neutral-200">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div>
              <span className="font-mono text-xs uppercase tracking-widest text-neutral-400 block whitespace-nowrap">
                [ PRO SHOP ] DỤNG CỤ PICKLEBALL CHÍNH HÃNG
              </span>
              <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight uppercase text-neutral-950 mt-1">
                DANH MỤC THIẾT BỊ VÀ ĐỒ DÙNG THI ĐẤU
              </h2>
              <p className="font-mono text-xs text-neutral-500 mt-1">
                Phân phối chính hãng: JOOLA, ASICS, Sypik, Kamito, Balbon, Leopard, McDavid, Franklin.
              </p>
            </div>

            {/* Quick Search Input */}
            <div className="w-full md:w-72 relative">
              <input
                type="text"
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                placeholder="Tìm tên vợt, giày, phụ kiện..."
                className="w-full pl-9 pr-4 py-2.5 bg-white border border-neutral-300 focus:border-black font-mono text-xs text-neutral-900 placeholder:text-neutral-400 focus:outline-none transition-colors"
              />
              <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-3 pointer-events-none" />
              {productSearch && (
                <button
                  onClick={() => setProductSearch('')}
                  className="absolute right-2.5 top-2.5 text-neutral-400 hover:text-black font-mono text-[10px] px-1"
                >
                  [ XÓA ]
                </button>
              )}
            </div>
          </div>

          {/* 1. KHỐI DANH MỤC SẢN PHẨM CHÍNH (Category Cards) */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 mt-8 font-mono text-xs">
            <button
              onClick={() => {
                setProductCategory('all');
                setProductBrand('all');
              }}
              className={`p-4 border text-left transition-all cursor-pointer flex flex-col justify-between ${
                productCategory === 'all'
                  ? 'bg-neutral-900 text-white border-neutral-900 shadow-xs'
                  : 'bg-white text-neutral-700 border-neutral-200 hover:border-black'
              }`}
            >
              <span className="text-[10px] uppercase tracking-widest text-neutral-400 block">
                [01] TỔNG HỢP
              </span>
              <span className="text-sm font-bold uppercase mt-1 block">
                TẤT CẢ DỤNG CỤ
              </span>
              <span className="text-[11px] text-neutral-400 mt-2 block">
                44 Sản phẩm
              </span>
            </button>

            <button
              onClick={() => setProductCategory('paddles')}
              className={`p-4 border text-left transition-all cursor-pointer flex flex-col justify-between ${
                productCategory === 'paddles'
                  ? 'bg-neutral-900 text-white border-neutral-900 shadow-xs'
                  : 'bg-white text-neutral-700 border-neutral-200 hover:border-black'
              }`}
            >
              <span className="text-[10px] uppercase tracking-widest text-neutral-400 block">
                [02] VỢT THI ĐẤU
              </span>
              <span className="text-sm font-bold uppercase mt-1 block">
                VỢT PICKLEBALL
              </span>
              <span className="text-[11px] text-neutral-400 mt-2 block">
                23 Dòng cao cấp
              </span>
            </button>

            <button
              onClick={() => setProductCategory('shoes_bags')}
              className={`p-4 border text-left transition-all cursor-pointer flex flex-col justify-between ${
                productCategory === 'shoes_bags'
                  ? 'bg-neutral-900 text-white border-neutral-900 shadow-xs'
                  : 'bg-white text-neutral-700 border-neutral-200 hover:border-black'
              }`}
            >
              <span className="text-[10px] uppercase tracking-widest text-neutral-400 block">
                [03] GIÀY THI ĐẤU
              </span>
              <span className="text-sm font-bold uppercase mt-1 block">
                GIÀY & BALO
              </span>
              <span className="text-[11px] text-neutral-400 mt-2 block">
                14 Mẫu chuyên sân
              </span>
            </button>

            <button
              onClick={() => setProductCategory('balls')}
              className={`p-4 border text-left transition-all cursor-pointer flex flex-col justify-between ${
                productCategory === 'balls'
                  ? 'bg-neutral-900 text-white border-neutral-900 shadow-xs'
                  : 'bg-white text-neutral-700 border-neutral-200 hover:border-black'
              }`}
            >
              <span className="text-[10px] uppercase tracking-widest text-neutral-400 block">
                [04] BÓNG THI ĐẤU
              </span>
              <span className="text-sm font-bold uppercase mt-1 block">
                BÓNG CHUẨN USAPA
              </span>
              <span className="text-[11px] text-neutral-400 mt-2 block">
                Franklin & Dura
              </span>
            </button>

            <button
              onClick={() => setProductCategory('accessories')}
              className={`p-4 border text-left transition-all cursor-pointer flex flex-col justify-between col-span-2 lg:col-span-1 ${
                productCategory === 'accessories'
                  ? 'bg-neutral-900 text-white border-neutral-900 shadow-xs'
                  : 'bg-white text-neutral-700 border-neutral-200 hover:border-black'
              }`}
            >
              <span className="text-[10px] uppercase tracking-widest text-neutral-400 block">
                [05] PHỤ KIỆN
              </span>
              <span className="text-sm font-bold uppercase mt-1 block">
                BẢO VỆ & VỆ SINH
              </span>
              <span className="text-[11px] text-neutral-400 mt-2 block">
                Bó gối, xịt vợt, vòng
              </span>
            </button>
          </div>

          {/* 2. DẢI LỌC THƯƠNG HIỆU (Brand Filter Pills) */}
          <div className="mt-4 pt-4 border-t border-neutral-100 flex items-center gap-2 overflow-x-auto scrollbar-none font-mono text-[11px]">
            <span className="text-neutral-400 uppercase tracking-widest shrink-0 mr-1 flex items-center gap-1">
              <Filter className="w-3 h-3" />
              HÃNG:
            </span>
            {['all', 'JOOLA', 'ASICS', 'SYPIK', 'KAMITO', 'BALBON', 'LEOPARD', 'MCDAVID', 'FRANKLIN'].map((b) => (
              <button
                key={b}
                onClick={() => setProductBrand(b)}
                className={`px-3 py-1 border transition-all cursor-pointer whitespace-nowrap uppercase ${
                  productBrand === b
                    ? 'bg-black text-white border-black font-bold'
                    : 'bg-white text-neutral-600 border-neutral-200 hover:border-black'
                }`}
              >
                {b === 'all' ? 'TẤT CẢ HÃNG' : b}
              </button>
            ))}
          </div>
        </div>

        {/* Counter & Status Bar */}
        <div className="mt-6 flex items-center justify-between font-mono text-xs text-neutral-500">
          <div>
            HIỂN THỊ:{' '}
            <span className="font-bold text-neutral-900">
              {products ? products.length : 0}
            </span>{' '}
            SẢN PHẨM {productCategory !== 'all' ? `THUỘC DANH MỤC` : ''}
          </div>
          {(productCategory !== 'all' || productBrand !== 'all' || productSearch) && (
            <button
              onClick={() => {
                setProductCategory('all');
                setProductBrand('all');
                setProductSearch('');
              }}
              className="text-neutral-500 hover:text-black underline underline-offset-2 cursor-pointer"
            >
              [ ĐẶT LẠI BỘ LỌC ]
            </button>
          )}
        </div>

        {/* Loading state */}
        {productsLoading && (
          <div className="py-16 text-center font-mono text-xs uppercase tracking-widest text-neutral-400 whitespace-nowrap">
            [ ĐANG TẢI DANH MỤC DỤNG CỤ... ]
          </div>
        )}

        {/* Error state */}
        {productsError && (
          <div className="py-16 text-center font-mono text-xs uppercase text-rose-600">
            [ LỖI TẢI SẢN PHẨM: {productsError.message} ]
          </div>
        )}

        {/* Empty state */}
        {!productsLoading && !productsError && products && products.length === 0 && (
          <div className="py-16 text-center font-mono space-y-2">
            <span className="text-xs uppercase tracking-widest text-neutral-400 block">
              KHÔNG TÌM THẤY SẢN PHẨM PHÙ HỢP
            </span>
            <p className="text-xs text-neutral-500 font-sans">
              Thử chọn danh mục khác hoặc bỏ bớt từ khóa tìm kiếm.
            </p>
          </div>
        )}

        {/* Products Grid */}
        {!productsLoading && !productsError && products && products.length > 0 && (
          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}

      </section>

      {/* 6. RECOVERY SPACE & AMENITIES */}
      <section id="recovery" className="py-20 sm:py-28 bg-[#111111] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">

          <div className="max-w-3xl space-y-4 mb-16">
            <span className="font-mono text-xs uppercase tracking-widest text-neutral-400 block whitespace-nowrap">
              RECOVERY & WELLNESS SPACE
            </span>
            <h2 className="text-3xl sm:text-5xl font-extrabold uppercase tracking-tight text-white leading-tight">
              NÂNG TẦM TRẢI NGHIỆM PHỤC HỒI SAU MỖI TRẬN ĐẤU.
            </h2>
            <p className="text-xs sm:text-sm text-neutral-400 leading-relaxed font-normal">
              Bên cạnh không gian sân đấu chuyên nghiệp, các đối tác sân của chúng tôi mang đến các dịch vụ chăm sóc thể chất toàn diện, giúp cơ thể phục hồi tối ưu sau những giờ vận động cường độ cao.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 font-mono text-xs">

            <div className="p-8 border border-neutral-800 bg-neutral-900/60 space-y-4">
              <span className="text-neutral-500 text-sm block">[01]</span>
              <h3 className="text-base font-bold uppercase text-white font-sans">
                HEAT THERAPY SUITE
              </h3>
              <p className="text-neutral-400 leading-relaxed font-sans text-xs">
                Sự kết hợp giữa phòng xông hơi khô Sauna và bồn ngâm lạnh Cold Plunge kích thích tuần hoàn máu, giải phóng căng thẳng cơ bắp và phục hồi năng lượng tức thì.
              </p>
            </div>

            <div className="p-8 border border-neutral-800 bg-neutral-900/60 space-y-4">
              <span className="text-neutral-500 text-sm block">[02]</span>
              <h3 className="text-base font-bold uppercase text-white font-sans">
                PRIVATE LOCKER & GROOMING
              </h3>
              <p className="text-neutral-400 leading-relaxed font-sans text-xs">
                Không gian thay đồ riêng tư với tủ khóa thông minh, phòng tắm nóng lạnh tiện nghi và các sản phẩm chăm sóc cao cấp, giúp bạn luôn thoải mái chuyển tiếp giữa công việc và thi đấu.
              </p>
            </div>

            <div className="p-8 border border-neutral-800 bg-neutral-900/60 space-y-4">
              <span className="text-neutral-500 text-sm block">[03]</span>
              <h3 className="text-base font-bold uppercase text-white font-sans">
                PLAYERS LOUNGE & CAFE
              </h3>
              <p className="text-neutral-400 leading-relaxed font-sans text-xs">
                Khu vực sảnh chờ tràn ngập ánh sáng tự nhiên, quầy bar dinh dưỡng thể thao và cà phê chuyên biệt – nơi giao lưu, kết nối lý tưởng giữa các hội viên cùng đam mê.
              </p>
            </div>

          </div>

        </div>
      </section>

      {/* 6. EDITORIAL FOOTER */}
      <footer className="bg-[#fbfbfb] py-16 border-t border-neutral-200 font-mono text-xs text-neutral-500">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">

          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-end gap-8 pb-12 border-b border-neutral-200">
            <div>
              <span className="font-extrabold text-xl tracking-tight uppercase text-neutral-950 font-sans block whitespace-nowrap">
                HOUSE OF STEEL ______ PICKLEBALL
              </span>
              <p className="text-xs text-neutral-500 mt-2">
                Nền tảng đặt sân Pickleball trực tuyến toàn TP. Hồ Chí Minh.
              </p>
            </div>

            <div className="space-y-1 text-left lg:text-right">
              <div>HOTLINE: 1900 8888 · EMAIL: BOOKING@STEELPICKLEBALL.VN</div>
              <div>HỆ THỐNG SÂN TẠI NHIỀU QUẬN TRÊN TP. HỒ CHÍ MINH</div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div>
              © 2026 HOUSE OF STEEL PICKLEBALL — HỆ THỐNG ĐẶT SÂN PICKLEBALL TRỰC TUYẾN.
            </div>
            <div className="flex items-center gap-6 whitespace-nowrap">
              <a
                href="#courts"
                onClick={(e) => scrollToSection(e, 'courts')}
                className="hover:text-black transition-colors cursor-pointer"
              >
                DANH MỤC SÂN
              </a>
              <a
                href="#store"
                onClick={(e) => scrollToSection(e, 'store')}
                className="hover:text-black transition-colors cursor-pointer"
              >
                CỬA HÀNG
              </a>
              <Link to="/login" className="hover:text-black transition-colors">
                ĐĂNG NHẬP
              </Link>
              <Link to="/register" className="hover:text-black transition-colors">
                ĐĂNG KÝ
              </Link>
              <button
                onClick={scrollToTop}
                className="px-3 py-1.5 border border-neutral-300 hover:border-black text-neutral-800 hover:text-black transition-all cursor-pointer flex items-center gap-1.5 uppercase tracking-wider"
                title="Cuộn mượt lên đầu trang"
              >
                <ArrowUp className="w-3.5 h-3.5" />
                <span>[ ĐẦU TRANG ]</span>
              </button>
            </div>
          </div>

        </div>
      </footer>

      {/* Interactive Booking Modal with TimeSlotGrid */}
      {selectedCourt && (
        <BookingModal
          court={selectedCourt}
          onClose={() => setSelectedCourt(null)}
        />
      )}

      {/* Cart Sliding Drawer for Pickleball Equipment */}
      <CartDrawer />

      {/* Floating Smooth Back to Top Button */}
      {showBackToTop && (
        <button
          onClick={scrollToTop}
          aria-label="Cuộn lên đầu trang"
          className="fixed bottom-6 right-6 z-40 p-3 bg-[#111111] hover:bg-neutral-800 text-white shadow-xl border border-neutral-700 transition-all duration-300 hover:-translate-y-1 cursor-pointer flex items-center justify-center group"
        >
          <ArrowUp className="w-4 h-4 transition-transform group-hover:-translate-y-0.5" />
        </button>
      )}

    </div>
  );
};
