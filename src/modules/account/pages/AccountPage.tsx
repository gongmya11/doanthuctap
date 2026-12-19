import React, { useState, useEffect } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/modules/auth/store/useAuthStore';
import {
  cancelMyBookingApi,
  cancelMyOrderApi,
  getAccountOverviewApi,
  getMyBookingsApi,
  getMyOrdersApi,
  lookupOrderByCodeApi,
  updateProfileApi,
} from '../api/account-api';
import type {
  AccountOverviewResponse,
  CustomerBooking,
  CustomerOrder,
  MembershipTierKey,
} from '../types/account';
import { OrderProgressTracker } from '../component/OrderProgressTracker';
import {
  ArrowLeft,
  ArrowUpRight,
  Award,
  Calendar,
  CheckCircle2,
  Cpu,
  MapPin,
  Package,
  Search,
  ShieldCheck,
  User as UserIcon,
  AlertCircle,
  Loader2,
  LogOut,
} from 'lucide-react';

type AccountTab = 'overview' | 'orders' | 'bookings' | 'profile';

const TIER_STYLES: Record<MembershipTierKey, { badge: string; accent: string }> = {
  bronze: { badge: 'bg-amber-900/20 text-amber-200 border-amber-700/50', accent: 'text-amber-400' },
  silver: { badge: 'bg-neutral-300/20 text-neutral-100 border-neutral-400/50', accent: 'text-neutral-200' },
  gold: { badge: 'bg-yellow-500/20 text-yellow-200 border-yellow-400/50', accent: 'text-yellow-300' },
  platinum: { badge: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/50', accent: 'text-emerald-300' },
};

const SEGMENT_LABELS: Record<string, { label: string; desc: string }> = {
  new: { label: 'KHÁCH HÀNG MỚI', desc: 'Chưa phát sinh đủ giao dịch để chấm điểm chuyên sâu' },
  standard: { label: 'HỘI VIÊN THƯỜNG XUYÊN', desc: 'Tương tác ổn định, có tiềm năng nâng hạng' },
  high_potential: { label: 'TIỀM NĂNG CAO', desc: 'Tần suất & giá trị chi tiêu cao, ưu tiên chăm sóc VIP' },
  vip_at_risk: { label: 'CẦN KÍCH HOẠT LẠI', desc: 'Chi tiêu tốt nhưng đã lâu chưa quay lại sân/shop' },
};

const ORDER_STATUS_BADGE: Record<CustomerOrder['status'], { label: string; cls: string }> = {
  pending: { label: 'CHỜ XỬ LÝ', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  paid: { label: 'ĐÃ THANH TOÁN', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  shipping: { label: 'ĐANG GIAO HÀNG', cls: 'bg-sky-50 text-sky-800 border-sky-200' },
  completed: { label: 'HOÀN TẤT', cls: 'bg-neutral-900 text-white border-neutral-900' },
  cancelled: { label: 'ĐÃ HỦY', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
};

const SKILL_LABELS: Record<string, string> = {
  newbie: 'Mới chơi (< 2.5 DUPR)',
  intermediate: 'Trung bình (2.5 – 3.5 DUPR)',
  advanced: 'Nâng cao (3.5+ DUPR)',
};

const CATEGORY_LABELS: Record<string, string> = {
  paddles: 'Vợt Pickleball',
  balls: 'Bóng thi đấu',
  shoes_bags: 'Giày & Balo',
  accessories: 'Phụ kiện',
};

export const AccountPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, isAuthenticated, updateUser, logout } = useAuthStore();

  const initialTabParam = searchParams.get('tab') as AccountTab | null;
  const [activeTab, setActiveTab] = useState<AccountTab>(
    initialTabParam && ['overview', 'orders', 'bookings', 'profile'].includes(initialTabParam)
      ? initialTabParam
      : 'overview'
  );

  const [overview, setOverview] = useState<AccountOverviewResponse | null>(null);
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [bookings, setBookings] = useState<CustomerBooking[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);

  // Tra cứu đơn hàng theo mã STEEL-xxxxxx
  const [lookupCode, setLookupCode] = useState('');
  const [lookupResult, setLookupResult] = useState<CustomerOrder | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [isLookingUp, setIsLookingUp] = useState(false);

  // Form cập nhật hồ sơ cá nhân
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [defaultAddress, setDefaultAddress] = useState(user?.default_address || '');
  const [preferredDistrict, setPreferredDistrict] = useState(user?.preferred_district || '');
  const [skillLevel, setSkillLevel] = useState<'newbie' | 'intermediate' | 'advanced'>(
    user?.skill_level || 'newbie'
  );
  const [playFrequency, setPlayFrequency] = useState(user?.play_frequency || '');
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileMessage, setProfileMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const [cancellingCode, setCancellingCode] = useState<string | null>(null);
  const [cancellingBookingId, setCancellingBookingId] = useState<number | null>(null);
  const [bookingFilter, setBookingFilter] = useState<'all' | 'upcoming' | 'past' | 'cancelled'>('all');

  useEffect(() => {
    const tabParam = searchParams.get('tab') as AccountTab | null;
    if (tabParam && ['overview', 'orders', 'bookings', 'profile'].includes(tabParam)) {
      setActiveTab(tabParam);
    }
  }, [searchParams]);

  const switchTab = (tab: AccountTab) => {
    setActiveTab(tab);
    setSearchParams({ tab });
  };

  const loadAccountData = async () => {
    if (!isAuthenticated) return;
    setIsLoading(true);
    setPageError(null);
    try {
      const [ov, ordList, bkgList] = await Promise.all([
        getAccountOverviewApi(),
        getMyOrdersApi(),
        getMyBookingsApi(),
      ]);
      setOverview(ov);
      setOrders(ordList);
      setBookings(bkgList);

      // Đồng bộ thông tin form & store
      setFullName(ov.user.full_name || '');
      setPhone(ov.user.phone || '');
      setDefaultAddress(ov.user.default_address || '');
      setPreferredDistrict(ov.user.preferred_district || '');
      setSkillLevel(ov.user.skill_level || 'newbie');
      setPlayFrequency(ov.user.play_frequency || '');
      updateUser(ov.user);
    } catch (err: any) {
      setPageError(err.message || 'Không thể tải dữ liệu tài khoản.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated) {
      loadAccountData();
    }
  }, [isAuthenticated]);

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(val);

  const formatDate = (iso: string) => {
    try {
      return new Date(iso).toLocaleString('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return iso;
    }
  };

  const handleLookupOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = lookupCode.trim().toUpperCase();
    if (!code) return;
    setIsLookingUp(true);
    setLookupError(null);
    setLookupResult(null);
    try {
      const res = await lookupOrderByCodeApi(code);
      setLookupResult(res);
    } catch (err: any) {
      setLookupError(err.message || `Không tìm thấy đơn hàng với mã ${code}`);
    } finally {
      setIsLookingUp(false);
    }
  };

  const handleCancelOrder = async (orderCode: string) => {
    setCancellingCode(orderCode);
    try {
      await cancelMyOrderApi(orderCode);
      await loadAccountData();
    } catch (err: any) {
      setPageError(err.message || 'Không thể hủy đơn hàng');
    } finally {
      setCancellingCode(null);
    }
  };

  const isBookingUpcoming = (b: CustomerBooking) => {
    if (b.status === 'cancelled') return false;
    const now = new Date();
    const todayLocal = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')}`;
    const nowTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(
      2,
      '0'
    )}:00`;
    const bDate = String(b.booking_date).slice(0, 10);
    return bDate > todayLocal || (bDate === todayLocal && String(b.start_time) > nowTime);
  };

  const handleCancelBooking = async (bookingId: number) => {
    setCancellingBookingId(bookingId);
    setPageError(null);
    try {
      await cancelMyBookingApi(bookingId);
      await loadAccountData();
    } catch (err: any) {
      setPageError(err.message || 'Không thể hủy lịch đặt sân');
    } finally {
      setCancellingBookingId(null);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMessage(null);
    setIsSavingProfile(true);
    try {
      const res = await updateProfileApi({
        full_name: fullName,
        phone: phone || null,
        default_address: defaultAddress || null,
        preferred_district: preferredDistrict || null,
        skill_level: skillLevel,
        play_frequency: playFrequency || null,
      });
      updateUser(res.user);
      setProfileMessage({ type: 'success', text: res.message });
      await loadAccountData();
    } catch (err: any) {
      setProfileMessage({ type: 'error', text: err.message || 'Cập nhật hồ sơ thất bại.' });
    } finally {
      setIsSavingProfile(false);
    }
  };

  // Nếu chưa đăng nhập: hiển thị lời mời đăng nhập + công cụ tra cứu đơn theo mã
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-[#fbfbfb] text-[#111111] font-sans">
        <header className="border-b border-neutral-200 bg-white">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 h-18 flex items-center justify-between">
            <Link
              to="/"
              className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-neutral-600 hover:text-black"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>QUAY LẠI TRANG CHỦ</span>
            </Link>
            <span className="font-mono text-xs uppercase tracking-widest text-neutral-400">
              MEMBER PORTAL
            </span>
          </div>
        </header>

        <main className="max-w-3xl mx-auto px-4 sm:px-6 py-12 space-y-8">
          <div className="bg-white border border-neutral-200 p-8 space-y-4">
            <span className="font-mono text-[11px] uppercase tracking-widest text-neutral-400">
              [ YÊU CẦU XÁC THỰC ]
            </span>
            <h1 className="text-2xl font-bold uppercase tracking-tight">
              Đăng nhập để xem Hạng Thành Viên & Hồ Sơ Cá Nhân
            </h1>
            <p className="text-sm text-neutral-600">
              Quản lý điểm thưởng, theo dõi tiến độ giao hàng và xem toàn bộ lịch đặt sân của bạn tại
              House of Steel Pickleball.
            </p>
            <div className="pt-2 flex flex-wrap gap-3">
              <button
                onClick={() => navigate('/login')}
                className="px-6 py-2.5 bg-[#111111] hover:bg-neutral-800 text-white font-mono text-xs uppercase tracking-widest cursor-pointer inline-flex items-center gap-2"
              >
                <span>[ ĐĂNG NHẬP NGAY ]</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => navigate('/register')}
                className="px-6 py-2.5 border border-neutral-300 hover:border-black font-mono text-xs uppercase tracking-widest cursor-pointer"
              >
                TẠO TÀI KHOẢN MỚI
              </button>
            </div>
          </div>

          <div className="bg-white border border-neutral-200 p-8 space-y-4">
            <span className="font-mono text-[11px] uppercase tracking-widest text-neutral-400">
              [ TRA CỨU ĐƠN HÀNG NHANH ]
            </span>
            <h2 className="text-lg font-bold uppercase tracking-tight">
              Kiểm tra tiến độ đơn theo mã `STEEL-XXXXXX`
            </h2>
            <form onSubmit={handleLookupOrder} className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={lookupCode}
                onChange={(e) => setLookupCode(e.target.value)}
                placeholder="Nhập mã đơn (VD: STEEL-123456)"
                className="flex-1 px-4 py-2.5 border border-neutral-300 font-mono text-xs uppercase focus:outline-none focus:border-black"
              />
              <button
                type="submit"
                disabled={isLookingUp}
                className="px-6 py-2.5 bg-[#111111] text-white font-mono text-xs uppercase tracking-widest cursor-pointer disabled:opacity-50"
              >
                {isLookingUp ? '[ ĐANG TÌM... ]' : '[ TRA CỨU ]'}
              </button>
            </form>

            {lookupError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-xs font-mono text-rose-700">
                {lookupError}
              </div>
            )}

            {lookupResult && (
              <div className="border border-neutral-200 p-5 space-y-4 bg-neutral-50/50">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono text-xs font-bold">{lookupResult.order_code}</span>
                    <p className="font-mono text-[11px] text-neutral-500">
                      {formatDate(lookupResult.created_at)} · {formatCurrency(lookupResult.total_amount)}
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-1 border font-mono text-[10px] uppercase tracking-wider ${
                      ORDER_STATUS_BADGE[lookupResult.status].cls
                    }`}
                  >
                    {ORDER_STATUS_BADGE[lookupResult.status].label}
                  </span>
                </div>
                <OrderProgressTracker
                  status={lookupResult.status}
                  paymentMethod={lookupResult.payment_method}
                />
              </div>
            )}
          </div>
        </main>
      </div>
    );
  }

  const membership = overview?.membership;
  const aiProfile = overview?.ai_profile;
  const tierStyle = TIER_STYLES[membership?.current_tier || 'bronze'];

  return (
    <div className="min-h-screen bg-[#fbfbfb] text-[#111111] font-sans">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 bg-[#fbfbfb]/95 backdrop-blur-md border-b border-neutral-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-18 flex items-center justify-between gap-4">
          <Link
            to="/"
            className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-neutral-600 hover:text-black transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>TRANG CHỦ</span>
          </Link>

          <div className="flex items-center gap-3">
            <span className="hidden sm:inline font-mono text-xs text-neutral-500">
              {overview?.user.email || user?.email}
            </span>
            <button
              onClick={() => {
                logout();
                navigate('/');
              }}
              className="px-3.5 py-1.5 border border-neutral-300 hover:border-rose-600 hover:text-rose-700 font-mono text-[11px] uppercase tracking-wider transition-colors cursor-pointer inline-flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>ĐĂNG XUẤT</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
        {/* Page Heading */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-neutral-200 pb-6">
          <div>
            <span className="font-mono text-[11px] uppercase tracking-widest text-neutral-400 block">
              [ STEEL MEMBER PORTAL · HỒ SƠ HỘI VIÊN ]
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold uppercase tracking-tight mt-1">
              {overview?.user.full_name || user?.full_name}
            </h1>
            <p className="font-mono text-xs text-neutral-500 mt-1">
              Hạng hiện tại:{' '}
              <strong className="text-neutral-900">
                {membership?.tier_label || 'BRONZE'} ({membership?.tier_title || 'Hội viên Đồng'})
              </strong>{' '}
              · Điểm tích lũy:{' '}
              <strong className="text-neutral-900">{membership?.loyalty_points ?? 0} PTS</strong>
            </p>
          </div>

          {/* Tab Navigation */}
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: 'overview', label: '[01] HẠNG & TỔNG QUAN', icon: Award },
                { id: 'orders', label: `[02] ĐƠN HÀNG (${orders.length})`, icon: Package },
                { id: 'bookings', label: `[03] LỊCH SÂN (${bookings.length})`, icon: Calendar },
                { id: 'profile', label: '[04] THÔNG TIN CÁ NHÂN', icon: UserIcon },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              const isActive = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => switchTab(t.id)}
                  className={`px-3.5 py-2 border font-mono text-[11px] uppercase tracking-wider transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                    isActive
                      ? 'bg-[#111111] border-[#111111] text-white'
                      : 'bg-white border-neutral-300 text-neutral-700 hover:border-black'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {pageError && (
          <div className="p-4 bg-rose-50 border border-rose-200 text-xs font-mono text-rose-800 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{pageError}</span>
          </div>
        )}

        {isLoading && !overview ? (
          <div className="py-16 flex items-center justify-center gap-2 font-mono text-xs text-neutral-500">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>[ ĐANG ĐỒNG BỘ DỮ LIỆU HỘI VIÊN TỪ MYSQL... ]</span>
          </div>
        ) : (
          <>
            {/* ================================================== */}
            {/* TAB 1: HẠNG THÀNH VIÊN & SƯỜN DỮ LIỆU AI TIỀM NĂNG */}
            {/* ================================================== */}
            {activeTab === 'overview' && membership && (
              <div className="space-y-8">
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  {/* STEEL Membership Card */}
                  <div className="lg:col-span-2 bg-[#111111] text-white p-6 sm:p-8 flex flex-col justify-between space-y-6">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <span className="font-mono text-[10px] uppercase tracking-widest text-neutral-400">
                          HOUSE OF STEEL · LOYALTY CARD
                        </span>
                        <h2 className={`text-2xl sm:text-3xl font-extrabold uppercase mt-1 ${tierStyle.accent}`}>
                          {membership.tier_label} — {membership.tier_title}
                        </h2>
                      </div>
                      <span className={`px-3 py-1 border font-mono text-xs uppercase ${tierStyle.badge}`}>
                        ƯU ĐÃI {membership.discount_percent}%
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 border-y border-neutral-800 py-5 font-mono">
                      <div>
                        <span className="text-[10px] text-neutral-400 uppercase block">TỔNG CHI TIÊU</span>
                        <span className="text-base font-bold mt-1 block">
                          {formatCurrency(membership.total_spent)}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-neutral-400 uppercase block">ĐIỂM THƯỞNG</span>
                        <span className="text-base font-bold mt-1 block">
                          {membership.loyalty_points.toLocaleString('vi-VN')} PTS
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-neutral-400 uppercase block">ĐƠN HÀNG SHOP</span>
                        <span className="text-base font-bold mt-1 block">
                          {overview?.stats.valid_orders || 0} ĐƠN
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-neutral-400 uppercase block">CA ĐẶT SÂN</span>
                        <span className="text-base font-bold mt-1 block">
                          {overview?.stats.total_bookings || 0} CA
                        </span>
                      </div>
                    </div>

                    {/* Progress to next tier */}
                    <div className="space-y-2 font-mono text-xs">
                      <div className="flex items-center justify-between text-neutral-300">
                        <span>
                          {membership.next_tier
                            ? `TIẾN TRÌNH LÊN HẠNG ${membership.next_tier.label}`
                            : 'ĐÃ ĐẠT HẠNG CAO NHẤT HỆ THỐNG'}
                        </span>
                        <span>{membership.progress_percent}%</span>
                      </div>
                      <div className="w-full h-2 bg-neutral-800 overflow-hidden">
                        <div
                          className="h-full bg-white transition-all duration-500"
                          style={{ width: `${membership.progress_percent}%` }}
                        />
                      </div>
                      {membership.next_tier && (
                        <p className="text-[11px] text-neutral-400">
                          Chi tiêu thêm{' '}
                          <span className="text-white font-bold">
                            {formatCurrency(membership.amount_to_next_tier)}
                          </span>{' '}
                          (mua dụng cụ hoặc đặt sân) để thăng hạng {membership.next_tier.title}.
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Quyền lợi hạng hiện tại */}
                  <div className="bg-white border border-neutral-200 p-6 flex flex-col justify-between space-y-4">
                    <div>
                      <span className="font-mono text-[10px] uppercase tracking-widest text-neutral-400 block">
                        [ QUYỀN LỢI ĐANG HƯỞNG ]
                      </span>
                      <h3 className="text-base font-bold uppercase tracking-tight mt-1">
                        Đặc quyền hạng {membership.tier_label}
                      </h3>
                      <ul className="mt-4 space-y-2.5 text-xs text-neutral-700">
                        {membership.benefits.map((b, i) => (
                          <li key={i} className="flex items-start gap-2">
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                            <span>{b}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="pt-4 border-t border-neutral-100 flex gap-2">
                      <button
                        onClick={() => switchTab('orders')}
                        className="flex-1 py-2 border border-neutral-300 hover:border-black font-mono text-[11px] uppercase tracking-wider cursor-pointer"
                      >
                        XEM ĐƠN HÀNG
                      </button>
                      <button
                        onClick={() => switchTab('profile')}
                        className="flex-1 py-2 bg-[#111111] text-white font-mono text-[11px] uppercase tracking-wider cursor-pointer"
                      >
                        SỬA HỒ SƠ
                      </button>
                    </div>
                  </div>
                </div>

                {/* Bảng 4 cấp hạng thành viên */}
                <div className="bg-white border border-neutral-200 p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-mono text-[10px] uppercase tracking-widest text-neutral-400 block">
                        [ HỆ THỐNG CẤP BẬC HỘI VIÊN ]
                      </span>
                      <h3 className="text-base font-bold uppercase tracking-tight mt-0.5">
                        Lộ trình nâng hạng Bronze → Platinum
                      </h3>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {membership.all_tiers.map((tier) => {
                      const isCurrent = tier.key === membership.current_tier;
                      return (
                        <div
                          key={tier.key}
                          className={`p-4 border flex flex-col justify-between space-y-3 ${
                            isCurrent ? 'border-black bg-neutral-50' : 'border-neutral-200 bg-white'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between">
                              <span className="font-mono text-xs font-bold uppercase">{tier.label}</span>
                              {isCurrent && (
                                <span className="px-2 py-0.5 bg-[#111111] text-white font-mono text-[9px] uppercase">
                                  HIỆN TẠI
                                </span>
                              )}
                            </div>
                            <p className="text-xs font-semibold text-neutral-700 mt-1">{tier.title}</p>
                            <p className="font-mono text-[11px] text-neutral-500 mt-1">
                              Từ {formatCurrency(tier.min_spent)}
                            </p>
                          </div>
                          <p className="font-mono text-[11px] text-emerald-700 border-t border-neutral-100 pt-2">
                            {tier.discount_percent > 0
                              ? `Giảm ${tier.discount_percent}% đơn hàng`
                              : 'Tích điểm tiêu chuẩn'}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Sườn dữ liệu cho Mô hình AI Dự đoán Khách hàng Tiềm năng */}
                {aiProfile && (
                  <div className="bg-white border border-neutral-200 p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <Cpu className="w-5 h-5 text-neutral-900" />
                        <div>
                          <span className="font-mono text-[10px] uppercase tracking-widest text-neutral-400 block">
                            [ AI-READY CUSTOMER INSIGHTS · SƯỜN MÔ HÌNH TIỀM NĂNG ]
                          </span>
                          <h3 className="text-base font-bold uppercase tracking-tight">
                            Chỉ số hành vi RFM & Tín hiệu Khách hàng
                          </h3>
                        </div>
                      </div>
                      <span className="px-3 py-1 bg-neutral-100 border border-neutral-300 font-mono text-[11px] uppercase">
                        ĐIỂM CƠ SỞ: {aiProfile.potential_score}/100 ·{' '}
                        {SEGMENT_LABELS[aiProfile.potential_segment]?.label || aiProfile.potential_segment}
                      </span>
                    </div>

                    <p className="text-xs text-neutral-600">
                      Hệ thống đang tự động đồng bộ các đặc trưng RFM (Recency - Frequency - Monetary) và sở
                      thích sân/dụng cụ vào bảng <code className="font-mono">users</code> để sẵn sàng nạp vào
                      mô hình AI dự đoán mức độ tiềm năng khách hàng ở giai đoạn tiếp theo.
                    </p>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono text-xs">
                      <div className="p-3 border border-neutral-200 bg-neutral-50/50">
                        <span className="text-[10px] text-neutral-400 uppercase block">RECENCY (LẦN CUỐI)</span>
                        <span className="font-bold text-neutral-900 mt-1 block">
                          {aiProfile.rfm_features.recency_days !== null
                            ? `${aiProfile.rfm_features.recency_days} ngày trước`
                            : 'Chưa có giao dịch'}
                        </span>
                      </div>
                      <div className="p-3 border border-neutral-200 bg-neutral-50/50">
                        <span className="text-[10px] text-neutral-400 uppercase block">GIÁ TRỊ TB / ĐƠN</span>
                        <span className="font-bold text-neutral-900 mt-1 block">
                          {formatCurrency(aiProfile.rfm_features.avg_order_value)}
                        </span>
                      </div>
                      <div className="p-3 border border-neutral-200 bg-neutral-50/50">
                        <span className="text-[10px] text-neutral-400 uppercase block">NHÓM SP QUAN TÂM</span>
                        <span className="font-bold text-neutral-900 mt-1 block">
                          {aiProfile.rfm_features.favorite_category
                            ? CATEGORY_LABELS[aiProfile.rfm_features.favorite_category] ||
                              aiProfile.rfm_features.favorite_category
                            : 'Chưa xác định'}
                        </span>
                      </div>
                      <div className="p-3 border border-neutral-200 bg-neutral-50/50">
                        <span className="text-[10px] text-neutral-400 uppercase block">LOẠI SÂN ƯA THÍCH</span>
                        <span className="font-bold text-neutral-900 mt-1 block">
                          {aiProfile.rfm_features.favorite_court_type || 'Chưa xác định'}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ================================================== */}
            {/* TAB 2: THEO DÕI TIẾN ĐỘ ĐƠN HÀNG */}
            {/* ================================================== */}
            {activeTab === 'orders' && (
              <div className="space-y-6">
                {/* Thanh tra cứu nhanh theo mã đơn */}
                <div className="bg-white border border-neutral-200 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <span className="font-mono text-[10px] uppercase tracking-widest text-neutral-400 block">
                      [ TRA CỨU NHANH MÃ ĐƠN ]
                    </span>
                    <p className="text-xs text-neutral-600 mt-0.5">
                      Nhập mã đơn <code className="font-mono">STEEL-XXXXXX</code> nếu bạn đặt hàng khi chưa
                      đăng nhập.
                    </p>
                  </div>
                  <form onSubmit={handleLookupOrder} className="flex gap-2 w-full md:w-auto">
                    <div className="relative flex-1 md:w-64">
                      <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={lookupCode}
                        onChange={(e) => setLookupCode(e.target.value)}
                        placeholder="VD: STEEL-123456"
                        className="w-full pl-9 pr-3 py-2 border border-neutral-300 font-mono text-xs uppercase focus:outline-none focus:border-black"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={isLookingUp}
                      className="px-4 py-2 bg-[#111111] text-white font-mono text-xs uppercase tracking-wider cursor-pointer disabled:opacity-50"
                    >
                      {isLookingUp ? '...' : 'TÌM'}
                    </button>
                  </form>
                </div>

                {lookupError && (
                  <div className="p-3 bg-rose-50 border border-rose-200 font-mono text-xs text-rose-700">
                    {lookupError}
                  </div>
                )}

                {lookupResult && (
                  <div className="bg-white border-2 border-black p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold uppercase">
                        KẾT QUẢ TRA CỨU: {lookupResult.order_code}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 border font-mono text-[10px] uppercase ${
                          ORDER_STATUS_BADGE[lookupResult.status].cls
                        }`}
                      >
                        {ORDER_STATUS_BADGE[lookupResult.status].label}
                      </span>
                    </div>
                    <OrderProgressTracker
                      status={lookupResult.status}
                      paymentMethod={lookupResult.payment_method}
                    />
                    <div className="text-xs font-mono text-neutral-600 flex flex-wrap justify-between gap-2 pt-2 border-t border-neutral-100">
                      <span>Giao tới: {lookupResult.shipping_address}</span>
                      <span className="font-bold text-neutral-900">
                        Tổng: {formatCurrency(lookupResult.total_amount)}
                      </span>
                    </div>
                  </div>
                )}

                {/* Danh sách đơn hàng của tài khoản */}
                {orders.length === 0 ? (
                  <div className="bg-white border border-neutral-200 p-12 text-center space-y-3">
                    <Package className="w-8 h-8 text-neutral-300 mx-auto" />
                    <p className="font-mono text-xs text-neutral-500 uppercase">
                      Tài khoản của bạn chưa có đơn hàng nào.
                    </p>
                    <Link
                      to="/#store"
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-[#111111] text-white font-mono text-xs uppercase tracking-widest"
                    >
                      <span>[ KHÁM PHÁ CỬA HÀNG ]</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                ) : (
                  <div className="space-y-5">
                    {orders.map((order) => {
                      const badge = ORDER_STATUS_BADGE[order.status];
                      return (
                        <div key={order.id} className="bg-white border border-neutral-200 p-6 space-y-4">
                          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 pb-4">
                            <div>
                              <div className="flex items-center gap-2.5">
                                <span className="font-mono text-sm font-bold text-neutral-900">
                                  {order.order_code}
                                </span>
                                <span
                                  className={`px-2.5 py-0.5 border font-mono text-[10px] uppercase ${badge.cls}`}
                                >
                                  {badge.label}
                                </span>
                              </div>
                              <p className="font-mono text-[11px] text-neutral-500 mt-1">
                                Đặt lúc: {formatDate(order.created_at)} · Thanh toán:{' '}
                                <span className="uppercase font-semibold text-neutral-800">
                                  {order.payment_method}
                                </span>
                              </p>
                            </div>

                            <div className="flex items-center gap-3">
                              <div className="text-right">
                                <span className="font-mono text-[10px] text-neutral-400 uppercase block">
                                  TỔNG THANH TOÁN
                                </span>
                                <span className="text-base font-extrabold text-neutral-950">
                                  {formatCurrency(order.total_amount)}
                                </span>
                              </div>
                              {order.status === 'pending' && (
                                <button
                                  type="button"
                                  disabled={cancellingCode === order.order_code}
                                  onClick={() => handleCancelOrder(order.order_code)}
                                  className="px-3 py-1.5 border border-rose-200 text-rose-700 hover:bg-rose-50 font-mono text-[11px] uppercase cursor-pointer disabled:opacity-50"
                                >
                                  {cancellingCode === order.order_code ? '[ ĐANG HỦY... ]' : '[ HỦY ĐƠN ]'}
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Stepper tiến độ đơn hàng */}
                          <OrderProgressTracker
                            status={order.status}
                            paymentMethod={order.payment_method}
                          />

                          {/* Danh sách sản phẩm trong đơn */}
                          <div className="divide-y divide-neutral-100 border-t border-neutral-100 pt-2">
                            {order.items.map((item) => (
                              <div
                                key={item.id}
                                className="py-2.5 flex items-center justify-between gap-4 text-xs"
                              >
                                <div className="flex items-center gap-3 min-w-0">
                                  {item.image_url ? (
                                    <img
                                      src={item.image_url}
                                      alt={item.product_name}
                                      className="w-10 h-10 object-cover border border-neutral-200 shrink-0"
                                    />
                                  ) : (
                                    <div className="w-10 h-10 bg-neutral-100 border border-neutral-200 flex items-center justify-center shrink-0">
                                      <Package className="w-4 h-4 text-neutral-400" />
                                    </div>
                                  )}
                                  <div className="min-w-0">
                                    <p className="font-semibold text-neutral-900 truncate">
                                      {item.product_name}
                                    </p>
                                    <p className="font-mono text-[11px] text-neutral-500">
                                      SL: {item.quantity} × {formatCurrency(item.price)}
                                    </p>
                                  </div>
                                </div>
                                <span className="font-mono font-bold text-neutral-900 shrink-0">
                                  {formatCurrency(item.total_price)}
                                </span>
                              </div>
                            ))}
                          </div>

                          <div className="pt-2 border-t border-neutral-100 font-mono text-[11px] text-neutral-500 flex flex-wrap justify-between gap-2">
                            <span>
                              Người nhận: {order.customer_name} ({order.customer_phone}) ·{' '}
                              {order.shipping_address}
                            </span>
                            {order.note && <span>Ghi chú: {order.note}</span>}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* ================================================== */}
            {/* TAB 3: LỊCH ĐẶT SÂN CỦA TÔI */}
            {/* ================================================== */}
            {activeTab === 'bookings' && (
              <div className="space-y-5">
                {bookings.length > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-neutral-200 p-4 font-mono text-xs">
                    <div className="flex flex-wrap gap-2">
                      {(
                        [
                          { id: 'all', label: `TẤT CẢ (${bookings.length})` },
                          {
                            id: 'upcoming',
                            label: `SẮP TỚI (${bookings.filter((b) => isBookingUpcoming(b)).length})`,
                          },
                          {
                            id: 'past',
                            label: `ĐÃ QUA (${
                              bookings.filter((b) => b.status !== 'cancelled' && !isBookingUpcoming(b)).length
                            })`,
                          },
                          {
                            id: 'cancelled',
                            label: `ĐÃ HỦY (${bookings.filter((b) => b.status === 'cancelled').length})`,
                          },
                        ] as const
                      ).map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setBookingFilter(f.id)}
                          className={`px-3 py-1.5 border text-[11px] uppercase cursor-pointer transition-colors ${
                            bookingFilter === f.id
                              ? 'bg-[#111111] text-white border-[#111111]'
                              : 'bg-white text-neutral-700 border-neutral-300 hover:border-black'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                    <Link
                      to="/#courts"
                      className="text-[11px] uppercase underline underline-offset-4 text-neutral-700 hover:text-black"
                    >
                      [ + ĐẶT THÊM SÂN ]
                    </Link>
                  </div>
                )}

                {bookings.length === 0 ? (
                  <div className="bg-white border border-neutral-200 p-12 text-center space-y-3">
                    <Calendar className="w-8 h-8 text-neutral-300 mx-auto" />
                    <p className="font-mono text-xs text-neutral-500 uppercase">
                      Bạn chưa có lịch đặt sân nào.
                    </p>
                    <Link
                      to="/#courts"
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-[#111111] text-white font-mono text-xs uppercase tracking-widest"
                    >
                      <span>[ ĐẶT SÂN NGAY ]</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {bookings
                      .filter((b) => {
                        if (bookingFilter === 'upcoming') return isBookingUpcoming(b);
                        if (bookingFilter === 'past') return b.status !== 'cancelled' && !isBookingUpcoming(b);
                        if (bookingFilter === 'cancelled') return b.status === 'cancelled';
                        return true;
                      })
                      .map((b) => {
                        const upcoming = isBookingUpcoming(b);
                        return (
                          <div key={b.id} className="bg-white border border-neutral-200 p-5 space-y-3">
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-widest text-neutral-500">
                                  <span className="font-bold text-neutral-900">
                                    {b.booking_code || `BKG-#${b.id}`}
                                  </span>
                                  <span>·</span>
                                  <span>{b.court_type?.toUpperCase() || 'COURT'}</span>
                                </div>
                                <h3 className="text-base font-bold uppercase tracking-tight mt-1">
                                  {b.court_name || `Sân #${b.court_id}`}
                                </h3>
                                <p className="font-mono text-[11px] text-neutral-500 flex items-center gap-1 mt-1">
                                  <MapPin className="w-3 h-3" />
                                  {b.court_address
                                    ? `${b.court_address}, ${b.court_district || ''}`
                                    : b.court_district || 'TP. HCM'}
                                </p>
                              </div>
                              <div className="flex flex-col items-end gap-1">
                                <span
                                  className={`px-2.5 py-0.5 border font-mono text-[10px] uppercase ${
                                    b.status === 'cancelled'
                                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                                      : upcoming
                                      ? b.status === 'pending'
                                        ? 'bg-amber-50 text-amber-800 border-amber-200'
                                        : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                      : 'bg-neutral-100 text-neutral-600 border-neutral-300'
                                  }`}
                                >
                                  {b.status === 'cancelled'
                                    ? 'ĐÃ HỦY'
                                    : !upcoming
                                    ? 'ĐÃ HOÀN THÀNH'
                                    : b.status === 'pending'
                                    ? 'CHỜ THANH TOÁN'
                                    : 'SẮP TỚI'}
                                </span>
                                {b.payment_method && (
                                  <span className="font-mono text-[10px] text-neutral-400 uppercase">
                                    {b.payment_method === 'vietqr'
                                      ? 'VietQR'
                                      : b.payment_method === 'vnpay'
                                      ? 'VNPay'
                                      : 'Trả tại sân'}
                                  </span>
                                )}
                              </div>
                            </div>

                            {b.note && (
                              <p className="font-mono text-[11px] text-neutral-600 bg-neutral-50 px-3 py-1.5 border border-neutral-100">
                                Ghi chú: {b.note}
                              </p>
                            )}

                            <div className="pt-3 border-t border-neutral-100 flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
                              <div>
                                <span className="text-neutral-500">Ngày: </span>
                                <strong className="text-neutral-900">
                                  {String(b.booking_date).slice(0, 10)}
                                </strong>
                                <span className="text-neutral-400 mx-2">|</span>
                                <strong className="text-neutral-900">
                                  {String(b.start_time).slice(0, 5)} – {String(b.end_time).slice(0, 5)}
                                </strong>
                              </div>

                              <div className="flex items-center gap-3">
                                <span className="font-bold text-neutral-950">
                                  {formatCurrency(b.total_price)}
                                </span>
                                {upcoming && (
                                  <button
                                    type="button"
                                    disabled={cancellingBookingId === b.id}
                                    onClick={() => handleCancelBooking(b.id)}
                                    className="px-2.5 py-1 border border-rose-200 text-rose-700 hover:bg-rose-50 font-mono text-[10px] uppercase cursor-pointer disabled:opacity-50"
                                  >
                                    {cancellingBookingId === b.id ? '[ ... ]' : '[ HỦY LỊCH ]'}
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                )}
              </div>
            )}

            {/* ================================================== */}
            {/* TAB 4: THÔNG TIN CÁ NHÂN */}
            {/* ================================================== */}
            {activeTab === 'profile' && (
              <div className="bg-white border border-neutral-200 p-6 sm:p-8 max-w-3xl">
                <div className="border-b border-neutral-100 pb-4 mb-6">
                  <span className="font-mono text-[10px] uppercase tracking-widest text-neutral-400 block">
                    [ CÀI ĐẶT HỒ SƠ CÁ NHÂN ]
                  </span>
                  <h2 className="text-lg font-bold uppercase tracking-tight mt-1">
                    Thông tin khách hàng & Sở thích Pickleball
                  </h2>
                  <p className="text-xs text-neutral-500 mt-1">
                    Thông tin này giúp điền nhanh khi thanh toán và phục vụ tính năng ghép trận / tư vấn AI.
                  </p>
                </div>

                {profileMessage && (
                  <div
                    className={`mb-5 p-3 border font-mono text-xs flex items-center gap-2 ${
                      profileMessage.type === 'success'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-rose-50 border-rose-200 text-rose-800'
                    }`}
                  >
                    {profileMessage.type === 'success' ? (
                      <ShieldCheck className="w-4 h-4 shrink-0" />
                    ) : (
                      <AlertCircle className="w-4 h-4 shrink-0" />
                    )}
                    <span>{profileMessage.text}</span>
                  </div>
                )}

                <form onSubmit={handleSaveProfile} className="space-y-5 font-mono text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block uppercase tracking-wider text-neutral-500 mb-1.5">
                        Họ và tên *
                      </label>
                      <input
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        className="w-full px-3.5 py-2.5 border border-neutral-300 focus:outline-none focus:border-black"
                      />
                    </div>
                    <div>
                      <label className="block uppercase tracking-wider text-neutral-500 mb-1.5">
                        Email tài khoản (Cố định)
                      </label>
                      <input
                        type="email"
                        disabled
                        value={overview?.user.email || user?.email || ''}
                        className="w-full px-3.5 py-2.5 border border-neutral-200 bg-neutral-100 text-neutral-500 cursor-not-allowed"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block uppercase tracking-wider text-neutral-500 mb-1.5">
                        Số điện thoại
                      </label>
                      <input
                        type="text"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="090xxxxxxx"
                        className="w-full px-3.5 py-2.5 border border-neutral-300 focus:outline-none focus:border-black"
                      />
                    </div>
                    <div>
                      <label className="block uppercase tracking-wider text-neutral-500 mb-1.5">
                        Khu vực hay chơi sân
                      </label>
                      <select
                        value={preferredDistrict}
                        onChange={(e) => setPreferredDistrict(e.target.value)}
                        className="w-full px-3.5 py-2.5 border border-neutral-300 bg-white focus:outline-none focus:border-black"
                      >
                        <option value="">-- Chọn khu vực --</option>
                        <option value="Quận 1">Quận 1</option>
                        <option value="Quận 3">Quận 3</option>
                        <option value="Quận 7">Quận 7</option>
                        <option value="Quận Bình Thạnh">Quận Bình Thạnh</option>
                        <option value="Quận Phú Nhuận">Quận Phú Nhuận</option>
                        <option value="TP. Thủ Đức">TP. Thủ Đức</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block uppercase tracking-wider text-neutral-500 mb-1.5">
                      Địa chỉ giao hàng mặc định
                    </label>
                    <input
                      type="text"
                      value={defaultAddress}
                      onChange={(e) => setDefaultAddress(e.target.value)}
                      placeholder="Số nhà, đường, phường/xã, quận/huyện..."
                      className="w-full px-3.5 py-2.5 border border-neutral-300 focus:outline-none focus:border-black"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block uppercase tracking-wider text-neutral-500 mb-1.5">
                        Trình độ Pickleball
                      </label>
                      <select
                        value={skillLevel}
                        onChange={(e) =>
                          setSkillLevel(e.target.value as 'newbie' | 'intermediate' | 'advanced')
                        }
                        className="w-full px-3.5 py-2.5 border border-neutral-300 bg-white focus:outline-none focus:border-black"
                      >
                        <option value="newbie">{SKILL_LABELS.newbie}</option>
                        <option value="intermediate">{SKILL_LABELS.intermediate}</option>
                        <option value="advanced">{SKILL_LABELS.advanced}</option>
                      </select>
                    </div>
                    <div>
                      <label className="block uppercase tracking-wider text-neutral-500 mb-1.5">
                        Tần suất ra sân
                      </label>
                      <select
                        value={playFrequency}
                        onChange={(e) => setPlayFrequency(e.target.value)}
                        className="w-full px-3.5 py-2.5 border border-neutral-300 bg-white focus:outline-none focus:border-black"
                      >
                        <option value="">-- Chọn tần suất --</option>
                        <option value="Thỉnh thoảng">Thỉnh thoảng (1-2 lần/tháng)</option>
                        <option value="1-2 lần/tuần">1 – 2 lần / tuần</option>
                        <option value="3+ lần/tuần">3+ lần / tuần (Thường xuyên)</option>
                      </select>
                    </div>
                  </div>

                  <div className="pt-2 flex justify-end">
                    <button
                      type="submit"
                      disabled={isSavingProfile}
                      className="px-6 py-2.5 bg-[#111111] hover:bg-neutral-800 text-white uppercase tracking-widest cursor-pointer disabled:opacity-50"
                    >
                      {isSavingProfile ? '[ ĐANG LƯU... ]' : '[ LƯU THÔNG TIN HỒ SƠ ]'}
                    </button>
                  </div>
                </form>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
};
