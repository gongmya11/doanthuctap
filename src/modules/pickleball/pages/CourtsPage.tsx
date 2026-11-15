import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useCourts } from '../hooks/useCourts';
import { CourtCard } from '../component/CourtCard';
import { BookingModal } from '../component/BookingModal';
import type { Court } from '../types/court';
import { useAuthStore } from '@/modules/auth/store/useAuthStore';
import { 
  Search, 
  SlidersHorizontal, 
  MapPin, 
  Calendar, 
  Heart, 
  LogOut, 
  User as UserIcon,
  Bell, 
  Home, 
  Compass, 
  Flame, 
  ShieldCheck, 
  Database,
  Sparkles
} from 'lucide-react';

export const CourtsPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, isAuthenticated, logout } = useAuthStore();
  const { data: courts, isLoading, error } = useCourts();

  const [selectedCourt, setSelectedCourt] = useState<Court | null>(null);
  const [activeTab, setActiveTab] = useState<'all' | 'indoor' | 'outdoor' | 'booked' | 'favorite'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Lấy ngày hiện tại hiển thị tiếng Việt
  const getFormattedDate = () => {
    const days = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'];
    const now = new Date();
    const dayName = days[now.getDay()];
    const dateStr = `${now.getDate().toString().padStart(2, '0')}/${(now.getMonth() + 1).toString().padStart(2, '0')}/${now.getFullYear()}`;
    return `${dayName}, ${dateStr}`;
  };

  // Lọc sân theo tìm kiếm và tab
  const filteredCourts = courts?.filter((c) => {
    const matchesSearch = c.name.toLowerCase().includes(searchQuery.toLowerCase());
    if (!matchesSearch) return false;

    if (activeTab === 'indoor') return c.type.toLowerCase() === 'indoor';
    if (activeTab === 'outdoor') return c.type.toLowerCase() === 'outdoor';
    return true;
  });

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800 pb-24 md:pb-16 font-sans">
      
      {/* 1. TOP HEADER BAR (Sleek Slate-900 & Indigo Theme - NO GREEN) */}
      <header className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white shadow-lg sticky top-0 z-40 border-b border-indigo-900/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="h-14 flex items-center justify-between gap-4">
            
            {/* Left: Brand Logo & Date Display */}
            <div className="flex items-center gap-4">
              <Link to="/" className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white font-black text-lg flex items-center justify-center shadow-md">
                  PB
                </div>
                <div className="hidden sm:block">
                  <span className="font-extrabold text-base tracking-tight text-white block leading-none">
                    PICKLEBALL ARENA
                  </span>
                  <span className="text-[10px] text-indigo-300 font-medium">Hệ thống Quản lý & Đặt sân</span>
                </div>
              </Link>

              {/* Date Badge */}
              <div className="hidden md:flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md text-xs font-medium text-slate-200 border border-white/10">
                <Calendar className="w-3.5 h-3.5 text-blue-400" />
                <span>{getFormattedDate()}</span>
              </div>
            </div>

            {/* Right: Auth buttons (Login / Register / Profile) */}
            <div className="flex items-center gap-2.5">
              {isAuthenticated && user ? (
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2 bg-white/10 hover:bg-white/15 px-3 py-1.5 rounded-xl border border-white/10 transition-colors">
                    <div className="w-7 h-7 rounded-full bg-blue-600 text-white font-bold text-xs flex items-center justify-center">
                      {user.full_name?.charAt(0).toUpperCase() || 'U'}
                    </div>
                    <div className="text-left hidden sm:block">
                      <span className="text-xs font-bold text-white block leading-tight">
                        {user.full_name}
                      </span>
                      <span className="text-[10px] text-blue-300 capitalize">
                        {user.role === 'admin' ? 'Quản trị viên' : 'Khách hàng'}
                      </span>
                    </div>
                  </div>

                  <button
                    onClick={() => logout()}
                    className="p-2 rounded-xl bg-white/10 hover:bg-rose-600/80 text-white transition-colors cursor-pointer"
                    title="Đăng xuất"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => navigate('/login')}
                    className="px-4 py-1.5 rounded-full bg-white text-slate-900 font-bold text-xs hover:bg-blue-100 transition-all shadow-sm cursor-pointer"
                  >
                    Đăng nhập
                  </button>
                  <button
                    onClick={() => navigate('/register')}
                    className="px-4 py-1.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs transition-all shadow-sm cursor-pointer"
                  >
                    Đăng kí
                  </button>
                </div>
              )}

              <button 
                type="button"
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer ml-1"
                title="Thông báo"
              >
                <Bell className="w-4 h-4" />
              </button>
            </div>

          </div>
        </div>
      </header>

      {/* 2. SUB-HEADER: SEARCH & QUICK FILTER PILLS */}
      <section className="bg-white border-b border-slate-200 shadow-xs sticky top-14 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3">
          <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
            
            {/* Search Input */}
            <div className="relative flex-1 max-w-md">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm kiếm sân theo tên, khu vực..."
                className="w-full pl-9 pr-10 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition-all"
              />
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <button
                type="button"
                className="absolute right-2.5 top-2 p-0.5 text-slate-400 hover:text-slate-600"
                title="Bộ lọc nâng cao"
              >
                <SlidersHorizontal className="w-4 h-4" />
              </button>
            </div>

            {/* Filter Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0 scrollbar-none text-xs">
              <button
                onClick={() => setActiveTab('all')}
                className={`px-3.5 py-1.5 rounded-full font-bold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 ${
                  activeTab === 'all'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                Tất cả sân
              </button>
              
              <button
                onClick={() => setActiveTab('indoor')}
                className={`px-3.5 py-1.5 rounded-full font-bold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 ${
                  activeTab === 'indoor'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                Trong nhà (Indoor)
              </button>

              <button
                onClick={() => setActiveTab('outdoor')}
                className={`px-3.5 py-1.5 rounded-full font-bold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 ${
                  activeTab === 'outdoor'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                Ngoài trời (Outdoor)
              </button>

              <button
                onClick={() => setActiveTab('booked')}
                className={`px-3.5 py-1.5 rounded-full font-bold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 ${
                  activeTab === 'booked'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Sân đã đặt
              </button>

              <button
                onClick={() => setActiveTab('favorite')}
                className={`px-3.5 py-1.5 rounded-full font-bold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 ${
                  activeTab === 'favorite'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <Heart className="w-3.5 h-3.5" />
                Yêu thích
              </button>
            </div>

          </div>
        </div>
      </section>

      {/* 3. MAIN COURT GRID LIST */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-6">
        
        {/* Banner Status Bar */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <h2 className="font-extrabold text-slate-900 text-lg tracking-tight">
              Danh sách sân sẵn sàng
            </h2>
            <span className="px-2 py-0.5 text-xs font-bold rounded-full bg-blue-100 text-blue-800">
              {filteredCourts?.length || 0} sân
            </span>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
            <Database className="w-3.5 h-3.5 text-blue-600" />
            <span>MySQL Laragon: pickleball_db</span>
          </div>
        </div>

        {/* Loading skeleton */}
        {isLoading && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="bg-white rounded-2xl h-80 border border-slate-200 animate-pulse p-4 flex flex-col justify-between">
                <div className="h-36 bg-slate-200 rounded-xl"></div>
                <div className="space-y-2 mt-3">
                  <div className="h-4 bg-slate-200 rounded w-3/4"></div>
                  <div className="h-3 bg-slate-200 rounded w-1/2"></div>
                </div>
                <div className="h-9 bg-slate-200 rounded-xl mt-4"></div>
              </div>
            ))}
          </div>
        )}

        {/* Error state */}
        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 p-8 rounded-2xl text-center max-w-lg mx-auto">
            <h4 className="font-bold text-base">Không thể nạp dữ liệu từ MySQL</h4>
            <p className="text-xs text-rose-600 mt-1">{error.message}</p>
          </div>
        )}

        {/* Empty state */}
        {!isLoading && !error && filteredCourts?.length === 0 && (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center max-w-md mx-auto">
            <p className="text-sm font-semibold text-slate-600">Không tìm thấy sân phù hợp</p>
            <p className="text-xs text-slate-400 mt-1">Vui lòng thử tìm kiếm với từ khóa khác hoặc chuyển tab.</p>
          </div>
        )}

        {/* Court Cards Grid */}
        {!isLoading && !error && filteredCourts && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {filteredCourts.map((court) => (
              <CourtCard
                key={court.id}
                court={court}
                onBook={(c) => {
                  if (!isAuthenticated) {
                    navigate('/login');
                  } else {
                    setSelectedCourt(c);
                  }
                }}
              />
            ))}
          </div>
        )}
      </main>

      {/* 4. MODAL ĐẶT SÂN */}
      {selectedCourt && (
        <BookingModal
          court={selectedCourt}
          onClose={() => setSelectedCourt(null)}
        />
      )}

      {/* 5. BOTTOM NAVIGATION BAR (Mobile / Tablet) */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 bg-white border-t border-slate-200 z-50 px-4 py-2 flex items-center justify-around shadow-lg">
        <button
          onClick={() => setActiveTab('all')}
          className="flex flex-col items-center gap-1 text-blue-600 font-bold text-[10px]"
        >
          <Home className="w-5 h-5" />
          <span>Trang chủ</span>
        </button>
        <button
          onClick={() => alert('Bản đồ định vị sân: Đang cập nhật')}
          className="flex flex-col items-center gap-1 text-slate-400 hover:text-slate-600 text-[10px]"
        >
          <MapPin className="w-5 h-5" />
          <span>Bản đồ</span>
        </button>
        <button
          onClick={() => alert('Khám phá sự kiện & giải đấu Pickleball')}
          className="flex flex-col items-center gap-1 text-slate-400 hover:text-slate-600 text-[10px]"
        >
          <Compass className="w-5 h-5" />
          <span>Khám phá</span>
        </button>
        <button
          onClick={() => alert('Sân nổi bật & ưu đãi tuần')}
          className="flex flex-col items-center gap-1 text-slate-400 hover:text-slate-600 text-[10px]"
        >
          <Flame className="w-5 h-5" />
          <span>Nổi bật</span>
        </button>
        <button
          onClick={() => {
            if (isAuthenticated) {
              logout();
            } else {
              navigate('/login');
            }
          }}
          className="flex flex-col items-center gap-1 text-slate-400 hover:text-slate-600 text-[10px]"
        >
          <UserIcon className="w-5 h-5" />
          <span>{isAuthenticated ? 'Đăng xuất' : 'Tài khoản'}</span>
        </button>
      </nav>

    </div>
  );
};
