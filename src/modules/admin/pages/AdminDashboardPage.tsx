import React, { useEffect, useState, useMemo } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuthStore } from '@/modules/auth/store/useAuthStore';
import {
  createAdminProductApi,
  getAdminBookingsApi,
  getAdminCourtsApi,
  getAdminOrdersApi,
  getAdminOverviewApi,
  getAdminProductsApi,
  updateAdminBookingStatusApi,
  updateAdminCourtApi,
  updateAdminOrderStatusApi,
  updateAdminProductApi,
} from '../api/admin-api';
import type {
  AdminBooking,
  AdminCourt,
  AdminOrder,
  AdminOverviewResponse,
  AdminProduct,
  BookingStatus,
  OrderStatus,
  PaymentStatus,
  ProductCategory,
} from '../types/admin';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Cpu,
  LayoutDashboard,
  Loader2,
  LogOut,
  Package,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Store,
  X,
} from 'lucide-react';

type AdminTab = 'overview' | 'orders' | 'bookings' | 'catalog';

const ORDER_STATUS_META: Record<OrderStatus, { label: string; cls: string }> = {
  pending: { label: 'Chờ xử lý', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  paid: { label: 'Đã thanh toán', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  shipping: { label: 'Đang giao', cls: 'bg-sky-50 text-sky-800 border-sky-200' },
  completed: { label: 'Hoàn tất', cls: 'bg-neutral-900 text-white border-neutral-900' },
  cancelled: { label: 'Đã hủy', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
};

const SEGMENT_META: Record<string, { label: string; cls: string }> = {
  high_potential: { label: 'TIỀM NĂNG CAO', cls: 'bg-emerald-50 text-emerald-800 border-emerald-300' },
  standard: { label: 'THƯỜNG XUYÊN', cls: 'bg-neutral-100 text-neutral-800 border-neutral-300' },
  vip_at_risk: { label: 'CẦN KÍCH HOẠT', cls: 'bg-amber-50 text-amber-800 border-amber-300' },
  new: { label: 'KHÁCH MỚI', cls: 'bg-white text-neutral-500 border-neutral-200' },
};

const TIER_BADGE: Record<string, string> = {
  platinum: 'bg-emerald-900 text-emerald-100 border-emerald-700',
  gold: 'bg-amber-700 text-amber-50 border-amber-600',
  silver: 'bg-neutral-500 text-white border-neutral-400',
  bronze: 'bg-neutral-200 text-neutral-800 border-neutral-300',
};

const CATEGORY_OPTIONS: { value: ProductCategory; label: string }[] = [
  { value: 'paddles', label: 'Vợt Pickleball' },
  { value: 'shoes_bags', label: 'Giày thể thao' },
  { value: 'bags', label: 'Balo & Túi' },
  { value: 'balls', label: 'Bóng thi đấu' },
  { value: 'accessories', label: 'Phụ kiện' },
];

export const AdminDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, isAuthenticated, logout } = useAuthStore();

  const tabParam = searchParams.get('tab') as AdminTab | null;
  const [activeTab, setActiveTab] = useState<AdminTab>(
    tabParam && ['overview', 'orders', 'bookings', 'catalog'].includes(tabParam)
      ? tabParam
      : 'overview'
  );

  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [bookings, setBookings] = useState<AdminBooking[]>([]);
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [courts, setCourts] = useState<AdminCourt[]>([]);

  const [isLoading, setIsLoading] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Filters
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('all');
  const [orderSearch, setOrderSearch] = useState<string>('');
  const [bookingStatusFilter, setBookingStatusFilter] = useState<string>('all');
  const [catalogSubTab, setCatalogSubTab] = useState<'products' | 'courts'>('products');
  const [productSearch, setProductSearch] = useState<string>('');
  const [customerSegmentFilter, setCustomerSegmentFilter] = useState<string>('all');

  // Add Product modal state
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [newProduct, setNewProduct] = useState<{
    name: string;
    brand: string;
    category: ProductCategory;
    price: string;
    stock: string;
    image_url: string;
    specs: string;
  }>({
    name: '',
    brand: 'JOOLA',
    category: 'paddles',
    price: '',
    stock: '20',
    image_url: '',
    specs: '',
  });
  const [isSavingProduct, setIsSavingProduct] = useState(false);

  const showNotice = (type: 'success' | 'error', text: string) => {
    setToast({ type, text });
    window.setTimeout(() => setToast(null), 3500);
  };

  const switchTab = (tab: AdminTab) => {
    setActiveTab(tab);
    setSearchParams({ tab });
  };

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(val || 0);

  const formatDateTime = (iso: string) => {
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

  const isAdmin = isAuthenticated && user?.role === 'admin';

  const loadAll = async () => {
    if (!isAdmin) return;
    setIsLoading(true);
    try {
      const [ov, ord, bkg, prods, crts] = await Promise.all([
        getAdminOverviewApi(),
        getAdminOrdersApi(),
        getAdminBookingsApi(),
        getAdminProductsApi(),
        getAdminCourtsApi(),
      ]);
      setOverview(ov);
      setOrders(ord);
      setBookings(bkg);
      setProducts(prods);
      setCourts(crts);
    } catch (err: any) {
      showNotice('error', err.message || 'Không thể tải dữ liệu quản trị');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isAdmin) {
      loadAll();
    }
  }, [isAdmin]);

  const handleOrderStatusChange = async (orderId: number, status: OrderStatus) => {
    try {
      const res = await updateAdminOrderStatusApi(orderId, status);
      setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status } : o)));
      showNotice('success', res.message);
      const ov = await getAdminOverviewApi();
      setOverview(ov);
    } catch (err: any) {
      showNotice('error', err.message || 'Không thể cập nhật trạng thái đơn hàng');
    }
  };

  const handleBookingUpdate = async (
    bookingId: number,
    payload: { status?: BookingStatus; payment_status?: PaymentStatus }
  ) => {
    try {
      const res = await updateAdminBookingStatusApi(bookingId, payload);
      setBookings((prev) =>
        prev.map((b) =>
          b.id === bookingId
            ? { ...b, status: res.status, payment_status: res.payment_status }
            : b
        )
      );
      showNotice('success', res.message);
      const ov = await getAdminOverviewApi();
      setOverview(ov);
    } catch (err: any) {
      showNotice('error', err.message || 'Không thể cập nhật lịch đặt sân');
    }
  };

  const handleToggleProductStatus = async (p: AdminProduct) => {
    const nextStatus = p.status === 'active' ? 'out_of_stock' : 'active';
    try {
      await updateAdminProductApi(p.id, { status: nextStatus });
      setProducts((prev) => prev.map((item) => (item.id === p.id ? { ...item, status: nextStatus } : item)));
      showNotice(
        'success',
        nextStatus === 'active' ? `Đã hiển thị lại "${p.name}"` : `Đã ẩn "${p.name}" khỏi cửa hàng`
      );
    } catch (err: any) {
      showNotice('error', err.message || 'Lỗi cập nhật trạng thái sản phẩm');
    }
  };

  const handleQuickUpdateProductPrice = async (p: AdminProduct) => {
    const raw = window.prompt(`Nhập giá bán mới (VND) cho "${p.name}":`, String(p.price));
    if (raw === null) return;
    const nextPrice = Number(raw.replace(/[^\d]/g, ''));
    if (Number.isNaN(nextPrice) || nextPrice < 0) {
      showNotice('error', 'Giá bán không hợp lệ');
      return;
    }
    try {
      await updateAdminProductApi(p.id, { price: nextPrice });
      setProducts((prev) => prev.map((item) => (item.id === p.id ? { ...item, price: nextPrice } : item)));
      showNotice('success', `Đã cập nhật giá ${formatCurrency(nextPrice)} cho "${p.name}"`);
    } catch (err: any) {
      showNotice('error', err.message || 'Lỗi cập nhật giá sản phẩm');
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProduct.name.trim()) return;
    setIsSavingProduct(true);
    try {
      await createAdminProductApi({
        name: newProduct.name.trim(),
        brand: newProduct.brand.trim() || 'PICKLEBALL',
        category: newProduct.category,
        price: Number(newProduct.price) || 0,
        stock: Number(newProduct.stock) || 0,
        image_url: newProduct.image_url.trim() || undefined,
        specs: newProduct.specs.trim() || undefined,
        status: 'active',
      });
      setShowAddProduct(false);
      setNewProduct({
        name: '',
        brand: 'JOOLA',
        category: 'paddles',
        price: '',
        stock: '20',
        image_url: '',
        specs: '',
      });
      showNotice('success', 'Đã thêm sản phẩm mới vào CSDL');
      const prods = await getAdminProductsApi();
      setProducts(prods);
    } catch (err: any) {
      showNotice('error', err.message || 'Không thể thêm sản phẩm');
    } finally {
      setIsSavingProduct(false);
    }
  };

  const handleToggleCourtStatus = async (c: AdminCourt) => {
    const nextStatus = c.status === 'active' ? 'maintenance' : 'active';
    try {
      await updateAdminCourtApi(c.id, {
        name: c.name,
        type: c.type,
        price_per_hour: c.price_per_hour,
        status: nextStatus,
      });
      setCourts((prev) => prev.map((item) => (item.id === c.id ? { ...item, status: nextStatus } : item)));
      showNotice(
        'success',
        nextStatus === 'active' ? `Đã mở lại "${c.name}"` : `Đã chuyển "${c.name}" sang bảo trì`
      );
    } catch (err: any) {
      showNotice('error', err.message || 'Không thể cập nhật trạng thái sân');
    }
  };

  const handleQuickUpdateCourtPrice = async (c: AdminCourt) => {
    const raw = window.prompt(`Nhập giá thuê / giờ mới (VND) cho "${c.name}":`, String(c.price_per_hour));
    if (raw === null) return;
    const nextPrice = Number(raw.replace(/[^\d]/g, ''));
    if (Number.isNaN(nextPrice) || nextPrice <= 0) {
      showNotice('error', 'Giá thuê không hợp lệ');
      return;
    }
    try {
      await updateAdminCourtApi(c.id, {
        name: c.name,
        type: c.type,
        price_per_hour: nextPrice,
        status: c.status,
      });
      setCourts((prev) =>
        prev.map((item) => (item.id === c.id ? { ...item, price_per_hour: nextPrice } : item))
      );
      showNotice('success', `Đã cập nhật giá ${formatCurrency(nextPrice)}/h cho "${c.name}"`);
    } catch (err: any) {
      showNotice('error', err.message || 'Lỗi cập nhật giá sân');
    }
  };

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (orderStatusFilter !== 'all' && o.status !== orderStatusFilter) return false;
      if (orderSearch.trim()) {
        const q = orderSearch.trim().toLowerCase();
        return (
          o.order_code.toLowerCase().includes(q) ||
          o.customer_name.toLowerCase().includes(q) ||
          o.customer_phone.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [orders, orderStatusFilter, orderSearch]);

  const filteredBookings = useMemo(() => {
    return bookings.filter((b) => {
      if (bookingStatusFilter !== 'all' && b.status !== bookingStatusFilter) return false;
      return true;
    });
  }, [bookings, bookingStatusFilter]);

  const filteredProducts = useMemo(() => {
    if (!productSearch.trim()) return products;
    const q = productSearch.trim().toLowerCase();
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
    );
  }, [products, productSearch]);

  const filteredCustomers = useMemo(() => {
    const list = overview?.customers || [];
    if (customerSegmentFilter === 'all') return list;
    return list.filter((c) => c.potential_segment === customerSegmentFilter);
  }, [overview, customerSegmentFilter]);

  // Guard: chưa đăng nhập hoặc không phải admin
  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-[#fbfbfb] text-[#111111] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white border border-neutral-300 p-8 space-y-5 text-center">
          <ShieldAlert className="w-10 h-10 text-neutral-900 mx-auto" />
          <div className="space-y-2">
            <span className="font-mono text-[10px] uppercase tracking-widest text-neutral-400 block">
              [ ACCESS RESTRICTED · 403 ]
            </span>
            <h1 className="text-xl font-extrabold uppercase tracking-tight">
              Khu vực Quản trị Hệ thống
            </h1>
            <p className="text-xs text-neutral-600">
              {!isAuthenticated
                ? 'Vui lòng đăng nhập bằng tài khoản Quản trị viên (Admin) để truy cập Dashboard.'
                : `Tài khoản "${user?.email}" không có quyền Admin để truy cập trang này.`}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2 font-mono text-xs">
            <Link
              to="/"
              className="px-4 py-2.5 border border-neutral-300 hover:border-black uppercase tracking-wider"
            >
              [ TRANG CHỦ ]
            </Link>
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="px-5 py-2.5 bg-[#111111] text-white uppercase tracking-wider cursor-pointer"
            >
              [ ĐĂNG NHẬP ADMIN ]
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#fbfbfb] text-[#111111] font-sans overflow-x-clip">
      {/* Top Bar */}
      <header className="sticky top-0 z-40 bg-[#111111] text-white border-b border-neutral-800">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-neutral-400 hover:text-white shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">VỀ WEB</span>
            </Link>
            <span className="text-neutral-700">|</span>
            <div className="min-w-0">
              <span className="font-extrabold text-sm uppercase tracking-tight block truncate">
                STEEL ADMIN DASHBOARD
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0 font-mono text-[11px]">
            <button
              type="button"
              onClick={loadAll}
              disabled={isLoading}
              className="px-3 py-1.5 border border-neutral-700 hover:border-white text-neutral-200 uppercase cursor-pointer inline-flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">LÀM MỚI</span>
            </button>
            <button
              type="button"
              onClick={() => {
                logout();
                navigate('/');
              }}
              className="px-3 py-1.5 border border-neutral-700 hover:border-rose-400 hover:text-rose-300 text-neutral-300 uppercase cursor-pointer inline-flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">THOÁT</span>
            </button>
          </div>
        </div>
      </header>

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-sm">
          <div
            className={`px-4 py-3 border shadow-lg font-mono text-xs flex items-center gap-2 ${
              toast.type === 'success'
                ? 'bg-[#111111] text-white border-neutral-800'
                : 'bg-rose-50 text-rose-800 border-rose-300'
            }`}
          >
            {toast.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{toast.text}</span>
          </div>
        </div>
      )}

      <main className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* 4 Tab Navigation */}
        <div className="flex flex-wrap gap-2 border-b border-neutral-200 pb-4">
          {(
            [
              { id: 'overview', label: '[01] TỔNG QUAN & KHÁCH HÀNG RFM', icon: LayoutDashboard },
              {
                id: 'orders',
                label: `[02] ĐƠN HÀNG (${overview?.orders.pending || 0} CHỜ)`,
                icon: Package,
              },
              {
                id: 'bookings',
                label: `[03] LỊCH ĐẶT SÂN (${bookings.length})`,
                icon: Calendar,
              },
              {
                id: 'catalog',
                label: '[04] SẢN PHẨM & SÂN',
                icon: Store,
              },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => switchTab(t.id)}
                className={`px-4 py-2.5 border font-mono text-xs uppercase tracking-wider cursor-pointer inline-flex items-center gap-2 transition-all ${
                  active
                    ? 'bg-[#111111] text-white border-[#111111]'
                    : 'bg-white text-neutral-700 border-neutral-300 hover:border-black'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {isLoading && !overview ? (
          <div className="py-20 flex items-center justify-center gap-2 font-mono text-xs text-neutral-500">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>[ ĐANG TẢI DỮ LIỆU QUẢN TRỊ... ]</span>
          </div>
        ) : (
          <>
            {/* ===================================================== */}
            {/* TAB 1: TỔNG QUAN & XẾP HẠNG KHÁCH HÀNG TIỀM NĂNG (RFM) */}
            {/* ===================================================== */}
            {activeTab === 'overview' && overview && (
              <div className="space-y-6">
                {/* KPI Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="bg-[#111111] text-white p-6 space-y-1">
                    <span className="font-mono text-[10px] uppercase tracking-widest text-neutral-400">
                      TỔNG DOANH THU (ĐƠN + SÂN)
                    </span>
                    <div className="text-2xl font-extrabold font-sans">
                      {formatCurrency(overview.revenue.total)}
                    </div>
                    <p className="font-mono text-[11px] text-neutral-400 pt-1">
                      Shop: {formatCurrency(overview.revenue.orders)} · Sân:{' '}
                      {formatCurrency(overview.revenue.bookings)}
                    </p>
                  </div>

                  <div className="bg-white border border-neutral-200 p-6 space-y-1">
                    <span className="font-mono text-[10px] uppercase tracking-widest text-neutral-400">
                      ĐƠN HÀNG CHỜ DUYỆT
                    </span>
                    <div className="text-2xl font-extrabold text-amber-700">
                      {overview.orders.pending}
                    </div>
                    <p className="font-mono text-[11px] text-neutral-500 pt-1">
                      Tổng: {overview.orders.total} đơn · Hoàn tất: {overview.orders.completed}
                    </p>
                  </div>

                  <div className="bg-white border border-neutral-200 p-6 space-y-1">
                    <span className="font-mono text-[10px] uppercase tracking-widest text-neutral-400">
                      CA ĐẶT SÂN HỢP LỆ
                    </span>
                    <div className="text-2xl font-extrabold text-neutral-900">
                      {overview.bookings.confirmed + overview.bookings.pending}
                    </div>
                    <p className="font-mono text-[11px] text-neutral-500 pt-1">
                      Chờ xác nhận: {overview.bookings.pending} · Đã hủy: {overview.bookings.cancelled}
                    </p>
                  </div>

                  <div className="bg-white border border-neutral-200 p-6 space-y-1">
                    <span className="font-mono text-[10px] uppercase tracking-widest text-neutral-400">
                      KHÁCH HÀNG TIỀM NĂNG CAO
                    </span>
                    <div className="text-2xl font-extrabold text-emerald-700">
                      {overview.catalog.high_potential_customers} / {overview.catalog.total_customers}
                    </div>
                    <p className="font-mono text-[11px] text-neutral-500 pt-1">
                      SP hiển thị: {overview.catalog.active_products}/{overview.catalog.total_products} · Sân:{' '}
                      {overview.catalog.active_courts}/{overview.catalog.total_courts}
                    </p>
                  </div>
                </div>

                {/* Bảng xếp hạng Khách hàng theo điểm RFM & Hạng thành viên */}
                <div className="bg-white border border-neutral-200">
                  <div className="p-5 border-b border-neutral-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-start gap-2.5">
                      <Cpu className="w-5 h-5 text-neutral-900 mt-0.5 shrink-0" />
                      <div>
                        <span className="font-mono text-[10px] uppercase tracking-widest text-neutral-400 block">
                          [ PHÂN TÍCH KHÁCH HÀNG · SƯỜN MÔ HÌNH AI RFM ]
                        </span>
                        <h2 className="text-base font-bold uppercase tracking-tight">
                          Bảng xếp hạng khách hàng tiềm năng & Hạng thành viên
                        </h2>
                        <p className="text-xs text-neutral-500 mt-0.5">
                          Điểm cơ sở (0–100) tính từ Recency (lần gần nhất), Frequency (số đơn + lịch sân) và
                          Monetary (tổng chi tiêu).
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5 font-mono text-[11px]">
                      {(
                        [
                          { id: 'all', label: 'TẤT CẢ' },
                          { id: 'high_potential', label: 'TIỀM NĂNG CAO' },
                          { id: 'vip_at_risk', label: 'CẦN KÍCH HOẠT' },
                          { id: 'standard', label: 'THƯỜNG XUYÊN' },
                          { id: 'new', label: 'KHÁCH MỚI' },
                        ] as const
                      ).map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setCustomerSegmentFilter(f.id)}
                          className={`px-2.5 py-1 border uppercase cursor-pointer ${
                            customerSegmentFilter === f.id
                              ? 'bg-[#111111] text-white border-[#111111]'
                              : 'bg-white text-neutral-600 border-neutral-200 hover:border-black'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left font-mono text-xs min-w-[920px]">
                      <thead className="bg-neutral-50 border-b border-neutral-200 text-[10px] uppercase tracking-widest text-neutral-500">
                        <tr>
                          <th className="px-4 py-3">#</th>
                          <th className="px-4 py-3">Khách hàng</th>
                          <th className="px-4 py-3">Hạng / Điểm</th>
                          <th className="px-4 py-3">Điểm RFM</th>
                          <th className="px-4 py-3">Phân khúc</th>
                          <th className="px-4 py-3">Đơn / Sân</th>
                          <th className="px-4 py-3">Recency</th>
                          <th className="px-4 py-3 text-right">TB / Đơn</th>
                          <th className="px-4 py-3 text-right">Tổng chi tiêu</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100">
                        {filteredCustomers.length === 0 ? (
                          <tr>
                            <td colSpan={9} className="px-4 py-10 text-center text-neutral-400">
                              Chưa có khách hàng trong phân khúc này.
                            </td>
                          </tr>
                        ) : (
                          filteredCustomers.map((c, idx) => {
                            const seg = SEGMENT_META[c.potential_segment] || SEGMENT_META.new;
                            return (
                              <tr key={c.id} className="hover:bg-neutral-50/70">
                                <td className="px-4 py-3 text-neutral-400">{idx + 1}</td>
                                <td className="px-4 py-3">
                                  <div className="font-sans font-bold text-neutral-900">
                                    {c.full_name}
                                  </div>
                                  <div className="text-[11px] text-neutral-500">
                                    {c.email}
                                    {c.phone ? ` · ${c.phone}` : ''}
                                  </div>
                                </td>
                                <td className="px-4 py-3">
                                  <span
                                    className={`inline-block px-2 py-0.5 border text-[10px] uppercase ${
                                      TIER_BADGE[c.membership_tier] || TIER_BADGE.bronze
                                    }`}
                                  >
                                    {c.membership_tier}
                                  </span>
                                  <div className="text-[10px] text-neutral-500 mt-1">
                                    {c.loyalty_points.toLocaleString('vi-VN')} PTS
                                  </div>
                                </td>
                                <td className="px-4 py-3">
                                  <div className="font-bold text-neutral-950">
                                    {c.potential_score} / 100
                                  </div>
                                  <div className="w-20 h-1.5 bg-neutral-200 mt-1">
                                    <div
                                      className="h-full bg-[#111111]"
                                      style={{ width: `${c.potential_score}%` }}
                                    />
                                  </div>
                                </td>
                                <td className="px-4 py-3">
                                  <span className={`px-2 py-0.5 border text-[10px] uppercase ${seg.cls}`}>
                                    {seg.label}
                                  </span>
                                </td>
                                <td className="px-4 py-3 text-neutral-700">
                                  {c.valid_orders} đơn · {c.valid_bookings} ca
                                </td>
                                <td className="px-4 py-3 text-neutral-600">
                                  {c.recency_days !== null ? `${c.recency_days} ngày trước` : '—'}
                                </td>
                                <td className="px-4 py-3 text-right text-neutral-700">
                                  {formatCurrency(c.avg_order_value)}
                                </td>
                                <td className="px-4 py-3 text-right font-bold text-neutral-950">
                                  {formatCurrency(c.total_spent)}
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* ===================================================== */}
            {/* TAB 2: QUẢN LÝ ĐƠN HÀNG */}
            {/* ===================================================== */}
            {activeTab === 'orders' && (
              <div className="bg-white border border-neutral-200">
                <div className="p-5 border-b border-neutral-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="flex flex-wrap gap-1.5 font-mono text-[11px]">
                    {(['all', 'pending', 'paid', 'shipping', 'completed', 'cancelled'] as const).map(
                      (st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setOrderStatusFilter(st)}
                          className={`px-3 py-1.5 border uppercase cursor-pointer ${
                            orderStatusFilter === st
                              ? 'bg-[#111111] text-white border-[#111111]'
                              : 'bg-white text-neutral-700 border-neutral-300 hover:border-black'
                          }`}
                        >
                          {st === 'all' ? `TẤT CẢ (${orders.length})` : ORDER_STATUS_META[st].label}
                        </button>
                      )
                    )}
                  </div>

                  <div className="relative w-full lg:w-72">
                    <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={orderSearch}
                      onChange={(e) => setOrderSearch(e.target.value)}
                      placeholder="Tìm mã đơn, tên, SĐT..."
                      className="w-full pl-9 pr-3 py-2 border border-neutral-300 font-mono text-xs focus:outline-none focus:border-black"
                    />
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left font-mono text-xs min-w-[900px]">
                    <thead className="bg-neutral-50 border-b border-neutral-200 text-[10px] uppercase tracking-widest text-neutral-500">
                      <tr>
                        <th className="px-4 py-3">Mã đơn</th>
                        <th className="px-4 py-3">Khách hàng</th>
                        <th className="px-4 py-3">Sản phẩm</th>
                        <th className="px-4 py-3">Thanh toán</th>
                        <th className="px-4 py-3 text-right">Tổng tiền</th>
                        <th className="px-4 py-3">Trạng thái</th>
                        <th className="px-4 py-3">Đổi trạng thái</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100">
                      {filteredOrders.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="px-4 py-10 text-center text-neutral-400">
                            Không có đơn hàng nào khớp bộ lọc.
                          </td>
                        </tr>
                      ) : (
                        filteredOrders.map((o) => {
                          const meta = ORDER_STATUS_META[o.status];
                          return (
                            <tr key={o.id} className="hover:bg-neutral-50/70 align-top">
                              <td className="px-4 py-3">
                                <span className="font-bold text-neutral-950">{o.order_code}</span>
                                <div className="text-[10px] text-neutral-400 mt-1">
                                  {formatDateTime(o.created_at)}
                                </div>
                              </td>
                              <td className="px-4 py-3">
                                <div className="font-sans font-semibold text-neutral-900">
                                  {o.customer_name}
                                </div>
                                <div className="text-[11px] text-neutral-500">{o.customer_phone}</div>
                                <div className="text-[10px] text-neutral-400 max-w-[200px] truncate mt-0.5">
                                  {o.shipping_address}
                                </div>
                              </td>
                              <td className="px-4 py-3 max-w-[240px]">
                                {o.items.map((it) => (
                                  <div key={it.id} className="text-[11px] text-neutral-700 truncate">
                                    {it.quantity}× {it.product_name}
                                  </div>
                                ))}
                              </td>
                              <td className="px-4 py-3 uppercase text-[11px] text-neutral-600">
                                {o.payment_method}
                              </td>
                              <td className="px-4 py-3 text-right font-bold text-neutral-950">
                                {formatCurrency(o.total_amount)}
                              </td>
                              <td className="px-4 py-3">
                                <span
                                  className={`inline-block px-2 py-0.5 border text-[10px] uppercase ${meta.cls}`}
                                >
                                  {meta.label}
                                </span>
                              </td>
                              <td className="px-4 py-3">
                                <select
                                  value={o.status}
                                  onChange={(e) =>
                                    handleOrderStatusChange(o.id, e.target.value as OrderStatus)
                                  }
                                  className="px-2 py-1.5 border border-neutral-300 bg-white text-[11px] font-mono focus:outline-none focus:border-black cursor-pointer"
                                >
                                  <option value="pending">Chờ xử lý</option>
                                  <option value="paid">Đã thanh toán</option>
                                  <option value="shipping">Đang giao</option>
                                  <option value="completed">Hoàn tất</option>
                                  <option value="cancelled">Đã hủy</option>
                                </select>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* ===================================================== */}
            {/* TAB 3: QUẢN LÝ LỊCH ĐẶT SÂN */}
            {/* ===================================================== */}
            {activeTab === 'bookings' && (
              <div className="bg-white border border-neutral-200">
                <div className="p-5 border-b border-neutral-200 flex flex-wrap gap-1.5 font-mono text-[11px]">
                  {(
                    [
                      { id: 'all', label: `TẤT CẢ (${bookings.length})` },
                      { id: 'pending', label: 'CHỜ XÁC NHẬN' },
                      { id: 'confirmed', label: 'ĐÃ XÁC NHẬN' },
                      { id: 'cancelled', label: 'ĐÃ HỦY' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setBookingStatusFilter(f.id)}
                      className={`px-3 py-1.5 border uppercase cursor-pointer ${
                        bookingStatusFilter === f.id
                          ? 'bg-[#111111] text-white border-[#111111]'
                          : 'bg-white text-neutral-700 border-neutral-300 hover:border-black'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left font-mono text-xs min-w-[900px]">
                    <thead className="bg-neutral-50 border-b border-neutral-200 text-[10px] uppercase tracking-widest text-neutral-500">
                      <tr>
                        <th className="px-4 py-3">Mã Booking</th>
                        <th className="px-4 py-3">Sân</th>
                        <th className="px-4 py-3">Khách đặt</th>
                        <th className="px-4 py-3">Ngày & Giờ</th>
                        <th className="px-4 py-3 text-right">Tổng tiền</th>
                        <th className="px-4 py-3">Thanh toán</th>
                        <th className="px-4 py-3">Trạng thái ca</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100">
                      {filteredBookings.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="px-4 py-10 text-center text-neutral-400">
                            Chưa có lịch đặt sân nào.
                          </td>
                        </tr>
                      ) : (
                        filteredBookings.map((b) => (
                          <tr key={b.id} className="hover:bg-neutral-50/70">
                            <td className="px-4 py-3">
                              <span className="font-bold text-neutral-950">
                                {b.booking_code || `BKG-#${b.id}`}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <div className="font-sans font-semibold text-neutral-900">
                                {b.court_name || `Sân #${b.court_id}`}
                              </div>
                              <div className="text-[10px] text-neutral-500">
                                {b.court_type} · {b.court_district || 'TP.HCM'}
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <div className="font-sans text-neutral-900">
                                {b.user_name || `User #${b.user_id}`}
                              </div>
                              <div className="text-[10px] text-neutral-500">
                                {b.user_phone || b.user_email || ''}
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <div className="font-bold text-neutral-900">
                                {String(b.booking_date).slice(0, 10)}
                              </div>
                              <div className="text-[11px] text-neutral-600">
                                {String(b.start_time).slice(0, 5)} – {String(b.end_time).slice(0, 5)}
                              </div>
                            </td>
                            <td className="px-4 py-3 text-right font-bold text-neutral-950">
                              {formatCurrency(b.total_price)}
                            </td>
                            <td className="px-4 py-3">
                              <button
                                type="button"
                                onClick={() =>
                                  handleBookingUpdate(b.id, {
                                    payment_status: b.payment_status === 'paid' ? 'unpaid' : 'paid',
                                  })
                                }
                                className={`px-2.5 py-1 border text-[10px] uppercase cursor-pointer ${
                                  b.payment_status === 'paid'
                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                    : 'bg-white text-neutral-600 border-neutral-300 hover:border-black'
                                }`}
                              >
                                {b.payment_status === 'paid' ? 'ĐÃ THU TIỀN' : 'CHƯA THU'}
                              </button>
                            </td>
                            <td className="px-4 py-3">
                              <select
                                value={b.status}
                                onChange={(e) =>
                                  handleBookingUpdate(b.id, {
                                    status: e.target.value as BookingStatus,
                                  })
                                }
                                className="px-2 py-1.5 border border-neutral-300 bg-white text-[11px] font-mono focus:outline-none focus:border-black cursor-pointer"
                              >
                                <option value="pending">Chờ xác nhận</option>
                                <option value="confirmed">Đã xác nhận</option>
                                <option value="cancelled">Đã hủy</option>
                              </select>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* ===================================================== */}
            {/* TAB 4: QUẢN LÝ SẢN PHẨM & SÂN */}
            {/* ===================================================== */}
            {activeTab === 'catalog' && (
              <div className="space-y-4">
                <div className="bg-white border border-neutral-200 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex gap-2 font-mono text-xs">
                    <button
                      type="button"
                      onClick={() => setCatalogSubTab('products')}
                      className={`px-4 py-2 border uppercase cursor-pointer ${
                        catalogSubTab === 'products'
                          ? 'bg-[#111111] text-white border-[#111111]'
                          : 'bg-white text-neutral-700 border-neutral-300 hover:border-black'
                      }`}
                    >
                      SẢN PHẨM ({products.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setCatalogSubTab('courts')}
                      className={`px-4 py-2 border uppercase cursor-pointer ${
                        catalogSubTab === 'courts'
                          ? 'bg-[#111111] text-white border-[#111111]'
                          : 'bg-white text-neutral-700 border-neutral-300 hover:border-black'
                      }`}
                    >
                      SÂN THI ĐẤU ({courts.length})
                    </button>
                  </div>

                  {catalogSubTab === 'products' && (
                    <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                      <div className="relative flex-1 sm:w-64">
                        <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={productSearch}
                          onChange={(e) => setProductSearch(e.target.value)}
                          placeholder="Tìm tên, hãng..."
                          className="w-full pl-9 pr-3 py-2 border border-neutral-300 font-mono text-xs focus:outline-none focus:border-black"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowAddProduct(true)}
                        className="px-4 py-2 bg-[#111111] text-white font-mono text-xs uppercase cursor-pointer inline-flex items-center gap-1.5"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>THÊM SP</span>
                      </button>
                    </div>
                  )}
                </div>

                {catalogSubTab === 'products' ? (
                  <div className="bg-white border border-neutral-200 overflow-x-auto">
                    <table className="w-full text-left font-mono text-xs min-w-[820px]">
                      <thead className="bg-neutral-50 border-b border-neutral-200 text-[10px] uppercase tracking-widest text-neutral-500">
                        <tr>
                          <th className="px-4 py-3">ID</th>
                          <th className="px-4 py-3">Sản phẩm</th>
                          <th className="px-4 py-3">Hãng / Loại</th>
                          <th className="px-4 py-3 text-right">Giá bán</th>
                          <th className="px-4 py-3 text-right">Tồn</th>
                          <th className="px-4 py-3">Trạng thái</th>
                          <th className="px-4 py-3 text-right">Thao tác</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100">
                        {filteredProducts.slice(0, 60).map((p) => (
                          <tr key={p.id} className="hover:bg-neutral-50/70">
                            <td className="px-4 py-2.5 text-neutral-400">#{p.id}</td>
                            <td className="px-4 py-2.5">
                              <div className="flex items-center gap-2.5">
                                {p.image_url && (
                                  <img
                                    src={p.image_url}
                                    alt={p.name}
                                    className="w-9 h-9 object-contain border border-neutral-200 bg-white shrink-0"
                                  />
                                )}
                                <span className="font-sans font-semibold text-neutral-900 line-clamp-1 max-w-[280px]">
                                  {p.name}
                                </span>
                              </div>
                            </td>
                            <td className="px-4 py-2.5">
                              <span className="font-bold">{p.brand}</span>
                              <div className="text-[10px] text-neutral-500 uppercase">{p.category}</div>
                            </td>
                            <td className="px-4 py-2.5 text-right font-bold">
                              {p.price > 0 ? formatCurrency(p.price) : 'Liên hệ'}
                            </td>
                            <td className="px-4 py-2.5 text-right">{p.stock}</td>
                            <td className="px-4 py-2.5">
                              <span
                                className={`px-2 py-0.5 border text-[10px] uppercase ${
                                  p.status === 'active'
                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                    : 'bg-neutral-100 text-neutral-500 border-neutral-300'
                                }`}
                              >
                                {p.status === 'active' ? 'ĐANG BÁN' : 'ĐANG ẨN'}
                              </span>
                            </td>
                            <td className="px-4 py-2.5 text-right space-x-2 whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => handleQuickUpdateProductPrice(p)}
                                className="px-2.5 py-1 border border-neutral-300 hover:border-black text-[10px] uppercase cursor-pointer"
                              >
                                SỬA GIÁ
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleProductStatus(p)}
                                className="px-2.5 py-1 border border-neutral-300 hover:border-black text-[10px] uppercase cursor-pointer"
                              >
                                {p.status === 'active' ? 'ẨN' : 'HIỆN'}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {filteredProducts.length > 60 && (
                      <div className="p-3 text-center font-mono text-[11px] text-neutral-500 border-t border-neutral-100">
                        Hiển thị 60 / {filteredProducts.length} sản phẩm. Dùng ô tìm kiếm để lọc nhanh.
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="bg-white border border-neutral-200 overflow-x-auto">
                    <table className="w-full text-left font-mono text-xs min-w-[760px]">
                      <thead className="bg-neutral-50 border-b border-neutral-200 text-[10px] uppercase tracking-widest text-neutral-500">
                        <tr>
                          <th className="px-4 py-3">ID</th>
                          <th className="px-4 py-3">Tên sân</th>
                          <th className="px-4 py-3">Loại</th>
                          <th className="px-4 py-3">Khu vực</th>
                          <th className="px-4 py-3 text-right">Giá / giờ</th>
                          <th className="px-4 py-3">Trạng thái</th>
                          <th className="px-4 py-3 text-right">Thao tác</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100">
                        {courts.map((c) => (
                          <tr key={c.id} className="hover:bg-neutral-50/70">
                            <td className="px-4 py-3 text-neutral-400">#{c.id}</td>
                            <td className="px-4 py-3 font-sans font-semibold text-neutral-900">
                              {c.name}
                            </td>
                            <td className="px-4 py-3 uppercase text-[11px]">{c.type}</td>
                            <td className="px-4 py-3 text-neutral-600">{c.district || 'TP.HCM'}</td>
                            <td className="px-4 py-3 text-right font-bold">
                              {formatCurrency(c.price_per_hour)}
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`px-2 py-0.5 border text-[10px] uppercase ${
                                  c.status === 'active'
                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                    : 'bg-amber-50 text-amber-800 border-amber-200'
                                }`}
                              >
                                {c.status === 'active' ? 'HOẠT ĐỘNG' : 'BẢO TRÌ'}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => handleQuickUpdateCourtPrice(c)}
                                className="px-2.5 py-1 border border-neutral-300 hover:border-black text-[10px] uppercase cursor-pointer"
                              >
                                SỬA GIÁ
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleCourtStatus(c)}
                                className="px-2.5 py-1 border border-neutral-300 hover:border-black text-[10px] uppercase cursor-pointer"
                              >
                                {c.status === 'active' ? 'BẢO TRÌ' : 'MỞ LẠI'}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </main>

      {/* Modal thêm sản phẩm mới */}
      {showAddProduct && (
        <div className="fixed inset-0 z-50 bg-[#111111]/70 flex items-center justify-center p-4">
          <div className="bg-white border border-neutral-300 max-w-lg w-full shadow-2xl">
            <div className="px-5 py-4 bg-[#111111] text-white flex items-center justify-between">
              <span className="font-mono text-xs uppercase tracking-widest">
                [ THÊM SẢN PHẨM MỚI ]
              </span>
              <button
                type="button"
                onClick={() => setShowAddProduct(false)}
                className="text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateProduct} className="p-5 space-y-4 font-mono text-xs">
              <div>
                <label className="block text-neutral-500 uppercase mb-1">Tên sản phẩm *</label>
                <input
                  type="text"
                  required
                  value={newProduct.name}
                  onChange={(e) => setNewProduct((p) => ({ ...p, name: e.target.value }))}
                  className="w-full px-3 py-2 border border-neutral-300 focus:outline-none focus:border-black"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-neutral-500 uppercase mb-1">Thương hiệu</label>
                  <input
                    type="text"
                    value={newProduct.brand}
                    onChange={(e) => setNewProduct((p) => ({ ...p, brand: e.target.value }))}
                    className="w-full px-3 py-2 border border-neutral-300 focus:outline-none focus:border-black"
                  />
                </div>
                <div>
                  <label className="block text-neutral-500 uppercase mb-1">Danh mục</label>
                  <select
                    value={newProduct.category}
                    onChange={(e) =>
                      setNewProduct((p) => ({ ...p, category: e.target.value as ProductCategory }))
                    }
                    className="w-full px-3 py-2 border border-neutral-300 bg-white focus:outline-none focus:border-black"
                  >
                    {CATEGORY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-neutral-500 uppercase mb-1">Giá bán (VND)</label>
                  <input
                    type="number"
                    min="0"
                    value={newProduct.price}
                    onChange={(e) => setNewProduct((p) => ({ ...p, price: e.target.value }))}
                    className="w-full px-3 py-2 border border-neutral-300 focus:outline-none focus:border-black"
                  />
                </div>
                <div>
                  <label className="block text-neutral-500 uppercase mb-1">Tồn kho</label>
                  <input
                    type="number"
                    min="0"
                    value={newProduct.stock}
                    onChange={(e) => setNewProduct((p) => ({ ...p, stock: e.target.value }))}
                    className="w-full px-3 py-2 border border-neutral-300 focus:outline-none focus:border-black"
                  />
                </div>
              </div>
              <div>
                <label className="block text-neutral-500 uppercase mb-1">Link ảnh (URL)</label>
                <input
                  type="url"
                  value={newProduct.image_url}
                  onChange={(e) => setNewProduct((p) => ({ ...p, image_url: e.target.value }))}
                  placeholder="https://..."
                  className="w-full px-3 py-2 border border-neutral-300 focus:outline-none focus:border-black"
                />
              </div>
              <div>
                <label className="block text-neutral-500 uppercase mb-1">Thông số ngắn</label>
                <input
                  type="text"
                  value={newProduct.specs}
                  onChange={(e) => setNewProduct((p) => ({ ...p, specs: e.target.value }))}
                  placeholder="VD: Trọng lượng 226g · 16mm · Carbon T700"
                  className="w-full px-3 py-2 border border-neutral-300 focus:outline-none focus:border-black"
                />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddProduct(false)}
                  className="px-4 py-2 border border-neutral-300 uppercase cursor-pointer"
                >
                  HỦY
                </button>
                <button
                  type="submit"
                  disabled={isSavingProduct}
                  className="px-5 py-2 bg-[#111111] text-white uppercase cursor-pointer disabled:opacity-50"
                >
                  {isSavingProduct ? 'ĐANG LƯU...' : 'LƯU SẢN PHẨM'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
