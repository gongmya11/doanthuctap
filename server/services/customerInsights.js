/**
 * Customer Insights & Membership Service
 * - Tính hạng thành viên (Bronze -> Platinum) & điểm thưởng từ dữ liệu chi tiêu thực tế.
 * - Chuẩn hóa bộ đặc trưng RFM + hành vi (sườn dữ liệu sẵn sàng cho mô hình AI dự đoán khách hàng tiềm năng).
 */

export const MEMBERSHIP_TIERS = [
  {
    key: 'bronze',
    label: 'BRONZE',
    title: 'Hội viên Đồng',
    minSpent: 0,
    discountPercent: 0,
    benefits: [
      'Tích lũy 1 điểm thưởng cho mỗi 10.000₫ chi tiêu hợp lệ',
      'Theo dõi tiến độ đơn hàng & lịch sử đặt sân trực tuyến',
      'Ưu tiên thông báo các khung giờ vàng mở mới',
    ],
  },
  {
    key: 'silver',
    label: 'SILVER',
    title: 'Hội viên Bạc',
    minSpent: 2000000,
    discountPercent: 3,
    benefits: [
      'Giảm 3% cho danh mục phụ kiện & bóng thi đấu',
      'Tích điểm nhanh x1.2 khi đặt sân vào khung giờ thường',
      'Hỗ trợ đổi lịch đặt sân linh hoạt trước 12 giờ',
    ],
  },
  {
    key: 'gold',
    label: 'GOLD',
    title: 'Hội viên Vàng',
    minSpent: 7000000,
    discountPercent: 5,
    benefits: [
      'Giảm 5% toàn bộ đơn hàng dụng cụ & phụ kiện',
      'Miễn phí vận chuyển tiêu chuẩn cho mọi đơn hàng',
      'Ưu tiên giữ sân VIP Indoor vào cuối tuần',
    ],
  },
  {
    key: 'platinum',
    label: 'PLATINUM',
    title: 'Hội viên Bạch Kim',
    minSpent: 15000000,
    discountPercent: 8,
    benefits: [
      'Giảm 8% toàn bộ cửa hàng + ưu tiên test vợt mới tại sân',
      'Tặng 01 giờ sân miễn phí vào tháng sinh nhật',
      'Đặc quyền tham gia các giải đấu giao lưu Steel Open',
    ],
  },
];

export function computeMembershipFromSpend(totalSpent) {
  const spent = Math.max(0, Number(totalSpent) || 0);
  let currentIndex = 0;

  for (let i = MEMBERSHIP_TIERS.length - 1; i >= 0; i--) {
    if (spent >= MEMBERSHIP_TIERS[i].minSpent) {
      currentIndex = i;
      break;
    }
  }

  const current = MEMBERSHIP_TIERS[currentIndex];
  const next = currentIndex < MEMBERSHIP_TIERS.length - 1 ? MEMBERSHIP_TIERS[currentIndex + 1] : null;
  const points = Math.floor(spent / 10000);

  let progressPercent = 100;
  let amountToNextTier = 0;
  if (next) {
    const tierSpan = next.minSpent - current.minSpent;
    const gainedInTier = spent - current.minSpent;
    progressPercent = Math.min(100, Math.max(0, Math.round((gainedInTier / tierSpan) * 100)));
    amountToNextTier = Math.max(0, next.minSpent - spent);
  }

  return {
    current_tier: current.key,
    tier_label: current.label,
    tier_title: current.title,
    discount_percent: current.discountPercent,
    loyalty_points: points,
    total_spent: spent,
    next_tier: next
      ? {
          key: next.key,
          label: next.label,
          title: next.title,
          min_spent: next.minSpent,
        }
      : null,
    amount_to_next_tier: amountToNextTier,
    progress_percent: progressPercent,
    benefits: current.benefits,
    all_tiers: MEMBERSHIP_TIERS.map((t) => ({
      key: t.key,
      label: t.label,
      title: t.title,
      min_spent: t.minSpent,
      discount_percent: t.discountPercent,
      benefits: t.benefits,
    })),
  };
}

/**
 * Tổng hợp hồ sơ khách hàng + chỉ số RFM (Recency, Frequency, Monetary)
 * để làm sườn đầu vào cho mô hình AI chấm điểm khách hàng tiềm năng sau này.
 */
export async function buildAndSyncCustomerInsights(pool, userId, userEmail) {
  const [orders] = await pool.query(
    `SELECT id, order_code, total_amount, status, payment_method, created_at
     FROM orders
     WHERE user_id = ? OR (user_id IS NULL AND customer_email IS NOT NULL AND customer_email = ?)
     ORDER BY created_at DESC`,
    [userId, userEmail]
  );

  const [bookings] = await pool.query(
    `SELECT b.id, b.total_price, b.status, b.booking_date, b.created_at, c.type AS court_type
     FROM bookings b
     LEFT JOIN courts c ON b.court_id = c.id
     WHERE b.user_id = ?
     ORDER BY b.created_at DESC`,
    [userId]
  );

  const [categoryStats] = await pool.query(
    `SELECT p.category, SUM(oi.quantity) AS total_qty
     FROM order_items oi
     INNER JOIN orders o ON oi.order_id = o.id
     LEFT JOIN products p ON oi.product_id = p.id
     WHERE (o.user_id = ? OR (o.user_id IS NULL AND o.customer_email IS NOT NULL AND o.customer_email = ?))
       AND o.status != 'cancelled'
       AND p.category IS NOT NULL
     GROUP BY p.category
     ORDER BY total_qty DESC
     LIMIT 1`,
    [userId, userEmail]
  );

  const validOrders = orders.filter((o) => o.status !== 'cancelled');
  const cancelledOrders = orders.filter((o) => o.status === 'cancelled');
  const validBookings = bookings.filter((b) => b.status !== 'cancelled');

  const ordersSpent = validOrders.reduce((sum, o) => sum + Number(o.total_amount || 0), 0);
  const bookingsSpent = validBookings.reduce((sum, b) => sum + Number(b.total_price || 0), 0);
  const totalSpent = ordersSpent + bookingsSpent;

  const membership = computeMembershipFromSpend(totalSpent);

  // Tính Recency (số ngày kể từ giao dịch gần nhất)
  const activityDates = [
    ...orders.map((o) => new Date(o.created_at).getTime()),
    ...bookings.map((b) => new Date(b.created_at).getTime()),
  ].filter((ts) => !Number.isNaN(ts));

  const latestActivityMs = activityDates.length > 0 ? Math.max(...activityDates) : null;
  const recencyDays =
    latestActivityMs !== null ? Math.max(0, Math.floor((Date.now() - latestActivityMs) / (1000 * 60 * 60 * 24))) : null;

  // Sân ưa thích (Indoor / Outdoor)
  const courtTypeCounts = validBookings.reduce((acc, b) => {
    const t = b.court_type || 'Outdoor';
    acc[t] = (acc[t] || 0) + 1;
    return acc;
  }, {});
  const favoriteCourtType =
    Object.keys(courtTypeCounts).sort((a, b) => courtTypeCounts[b] - courtTypeCounts[a])[0] || null;

  const favoriteCategory = categoryStats.length > 0 ? categoryStats[0].category : null;
  const avgOrderValue = validOrders.length > 0 ? Math.round(ordersSpent / validOrders.length) : 0;
  const totalInteractions = validOrders.length + validBookings.length;

  // Điểm tiềm năng sơ bộ (Baseline Heuristic) — chỗ này sau sẽ thay/bổ sung bằng mô hình AI (ML / Gemini)
  let score = 0;
  if (totalInteractions > 0) {
    const recencyScore = recencyDays === null ? 0 : recencyDays <= 7 ? 25 : recencyDays <= 30 ? 18 : 8;
    const frequencyScore = Math.min(35, validOrders.length * 10 + validBookings.length * 7);
    const monetaryScore = Math.min(40, Math.round((totalSpent / 10000000) * 40));
    score = Math.min(100, recencyScore + frequencyScore + monetaryScore);
  }

  let segment = 'new';
  if (totalInteractions === 0) {
    segment = 'new';
  } else if (score >= 70) {
    segment = 'high_potential';
  } else if (recencyDays !== null && recencyDays > 45 && totalSpent >= 2000000) {
    segment = 'vip_at_risk';
  } else {
    segment = 'standard';
  }

  const lastActiveSql = latestActivityMs ? new Date(latestActivityMs) : null;

  await pool.query(
    `UPDATE users
     SET loyalty_points = ?,
         membership_tier = ?,
         potential_score = ?,
         potential_segment = ?,
         last_active_at = COALESCE(?, last_active_at)
     WHERE id = ?`,
    [membership.loyalty_points, membership.current_tier, score, segment, lastActiveSql, userId]
  );

  return {
    membership: {
      ...membership,
      orders_spent: ordersSpent,
      bookings_spent: bookingsSpent,
    },
    stats: {
      total_orders: orders.length,
      valid_orders: validOrders.length,
      cancelled_orders: cancelledOrders.length,
      active_orders: orders.filter((o) => ['pending', 'paid', 'shipping'].includes(o.status)).length,
      total_bookings: validBookings.length,
      total_spent: totalSpent,
    },
    ai_profile: {
      model_status: 'baseline_ready', // Sẵn sàng nâng cấp lên mô hình AI dự đoán tiềm năng
      potential_score: score,
      potential_segment: segment,
      rfm_features: {
        recency_days: recencyDays,
        order_frequency: validOrders.length,
        booking_frequency: validBookings.length,
        monetary_total: totalSpent,
        avg_order_value: avgOrderValue,
        cancel_rate: orders.length > 0 ? Number((cancelledOrders.length / orders.length).toFixed(2)) : 0,
        favorite_category: favoriteCategory,
        favorite_court_type: favoriteCourtType,
      },
    },
  };
}
