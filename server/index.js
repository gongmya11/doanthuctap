import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { pool, initDatabase } from './db.js';
import { buildAndSyncCustomerInsights } from './services/customerInsights.js';
import { processChatMessage } from './chatbot/llmService.js';
import { getHourlyWeather } from './chatbot/weatherService.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'pickleball_super_secret_jwt_key_2026_secure';

app.use(cors());
app.use(express.json());

// ==========================================
// SECURITY MIDDLEWARES
// ==========================================

// Middleware xác thực JWT token
export function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer <token>

  if (!token) {
    return res.status(401).json({ message: 'Vui lòng đăng nhập để thực hiện thao tác này' });
  }

  jwt.verify(token, JWT_SECRET, (err, decoded) => {
    if (err) {
      return res.status(403).json({ message: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn' });
    }
    req.user = decoded; // { id, email, role }
    next();
  });
}

// Middleware kiểm tra quyền Quản trị viên (Admin)
export function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Bạn không có quyền thực hiện thao tác quản trị này' });
  }
  next();
}

// ==========================================
// 1. HEALTH CHECK & PUBLIC APIS
// ==========================================

function getVnpayConfig() {
  const tmnCode = String(process.env.VNP_TMN_CODE || process.env.VNP_TMNCODE || '').trim();
  const secretKey = String(process.env.VNP_HASH_SECRET || process.env.VNP_HASHSECRET || '').trim();
  const vnpUrl = String(process.env.VNP_URL || 'https://sandbox.vnpaytest.vn/paymentv2/vpcpay.html').trim();
  const returnUrl = String(process.env.VNP_RETURN_URL || 'http://localhost:5000/api/vnpay/return').trim();
  return { tmnCode, secretKey, vnpUrl, returnUrl, configured: Boolean(tmnCode && secretKey) };
}

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'Pickleball Booking API',
    vnpay_configured: getVnpayConfig().configured,
    timestamp: new Date(),
  });
});

// ==========================================
// 2. AUTHENTICATION APIS (Bảo mật bằng BCrypt & JWT)
// ==========================================

// Đăng nhập
app.post('/api/auth/login', async (req, res) => {
  try {
    const { account, email, phone, password } = req.body;
    const loginIdentifier = (account || email || phone || '').trim();

    if (!loginIdentifier || !password) {
      return res.status(400).json({ message: 'Vui lòng cung cấp đầy đủ thông tin đăng nhập' });
    }

    // Truy vấn theo Email hoặc Số điện thoại bằng Parameterized Query chống SQL Injection
    const [users] = await pool.query(
      `SELECT id, full_name, email, phone, password_hash, role,
              default_address, preferred_district, skill_level, play_frequency,
              loyalty_points, membership_tier, created_at
       FROM users WHERE email = ? OR phone = ? LIMIT 1`,
      [loginIdentifier, loginIdentifier]
    );

    if (users.length === 0) {
      return res.status(401).json({ message: 'Thông tin tài khoản hoặc mật khẩu không chính xác' });
    }

    const user = users[0];

    // Xác thực mật khẩu thông qua Bcrypt so khớp Hash
    const isPasswordValid = await bcrypt.compare(password, user.password_hash);
    if (!isPasswordValid) {
      return res.status(401).json({ message: 'Thông tin tài khoản hoặc mật khẩu không chính xác' });
    }

    // Tạo JWT token chuẩn thời hạn 7 ngày
    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    // Không bao giờ trả mật khẩu ra client
    delete user.password_hash;

    res.json({
      message: 'Đăng nhập thành công',
      user,
      token,
    });
  } catch (error) {
    console.error('Lỗi login:', error);
    res.status(500).json({ message: 'Lỗi máy chủ nội bộ. Vui lòng thử lại sau.' });
  }
});

// Đăng ký
app.post('/api/auth/register', async (req, res) => {
  try {
    const { full_name, email, phone, password } = req.body;

    if (!full_name || !email || !password) {
      return res.status(400).json({ message: 'Vui lòng điền đầy đủ các thông tin bắt buộc' });
    }

    if (password.length < 6) {
      return res.status(400).json({ message: 'Mật khẩu phải có độ dài tối thiểu 6 ký tự' });
    }

    // Kiểm tra trùng Email hoặc Phone
    const [existing] = await pool.query(
      'SELECT id FROM users WHERE email = ? OR (phone IS NOT NULL AND phone = ?) LIMIT 1',
      [email.trim(), phone ? phone.trim() : '']
    );

    if (existing.length > 0) {
      return res.status(409).json({ message: 'Email hoặc Số điện thoại này đã được sử dụng' });
    }

    // Băm mật khẩu bằng Bcrypt salt 10 rounds
    const passwordHash = await bcrypt.hash(password, 10);

    const [result] = await pool.query(
      "INSERT INTO users (full_name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, 'customer')",
      [full_name.trim(), email.trim(), phone ? phone.trim() : null, passwordHash]
    );

    const newUserId = result.insertId;
    const token = jwt.sign(
      { id: newUserId, email: email.trim(), role: 'customer' },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.status(201).json({
      message: 'Đăng ký tài khoản thành công',
      user: {
        id: newUserId,
        full_name: full_name.trim(),
        email: email.trim(),
        phone: phone ? phone.trim() : null,
        role: 'customer',
      },
      token,
    });
  } catch (error) {
    console.error('Lỗi register:', error);
    res.status(500).json({ message: 'Không thể tạo tài khoản. Vui lòng thử lại sau.' });
  }
});

// Đăng nhập / Đăng ký bằng Google OAuth
app.post('/api/auth/google', async (req, res) => {
  try {
    const { access_token } = req.body;
    if (!access_token) {
      return res.status(400).json({ message: 'Thiếu access_token từ Google' });
    }

    const googleRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${access_token}` },
    });

    if (!googleRes.ok) {
      return res.status(401).json({ message: 'Token Google không hợp lệ hoặc đã hết hạn' });
    }

    const googleUser = await googleRes.json();
    const email = (googleUser.email || '').trim().toLowerCase();
    const googleId = googleUser.sub;
    const fullName = (googleUser.name || email.split('@')[0] || 'Hội viên Google').trim();

    if (!email || !googleId) {
      return res.status(400).json({ message: 'Không lấy được thông tin email từ tài khoản Google' });
    }

    const [existingUsers] = await pool.query(
      `SELECT id, full_name, email, phone, role, google_id,
              default_address, preferred_district, skill_level, play_frequency,
              loyalty_points, membership_tier, created_at
       FROM users WHERE email = ? OR google_id = ? LIMIT 1`,
      [email, googleId]
    );

    let user;
    if (existingUsers.length > 0) {
      user = existingUsers[0];
      if (!user.google_id) {
        await pool.query('UPDATE users SET google_id = ? WHERE id = ?', [googleId, user.id]);
      }
    } else {
      const randomSecret = `${googleId}_${Date.now()}_${Math.random()}`;
      const passwordHash = await bcrypt.hash(randomSecret, 10);

      const [result] = await pool.query(
        'INSERT INTO users (full_name, email, password_hash, role, google_id) VALUES (?, ?, ?, ?, ?)',
        [fullName, email, passwordHash, 'customer', googleId]
      );

      const [newUsers] = await pool.query(
        `SELECT id, full_name, email, phone, role,
                default_address, preferred_district, skill_level, play_frequency,
                loyalty_points, membership_tier, created_at
         FROM users WHERE id = ?`,
        [result.insertId]
      );
      user = newUsers[0];
    }

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    delete user.google_id;

    res.json({
      message: 'Đăng nhập Google thành công',
      user,
      token,
    });
  } catch (error) {
    console.error('Lỗi Google OAuth:', error);
    res.status(500).json({ message: 'Không thể xác thực tài khoản Google. Vui lòng thử lại sau.' });
  }
});

// Lấy thông tin user hiện tại (Protected)
app.get('/api/auth/me', authenticateToken, async (req, res) => {
  try {
    const [users] = await pool.query(
      `SELECT id, full_name, email, phone, role,
              default_address, preferred_district, skill_level, play_frequency,
              loyalty_points, membership_tier, potential_score, potential_segment, created_at
       FROM users WHERE id = ?`,
      [req.user.id]
    );
    if (users.length === 0) {
      return res.status(404).json({ message: 'Người dùng không tồn tại' });
    }
    res.json(users[0]);
  } catch (error) {
    res.status(500).json({ message: 'Lỗi server' });
  }
});

// ==========================================
// 2B. CUSTOMER ACCOUNT, MEMBERSHIP & ORDER TRACKING APIS
// ==========================================

// Tổng quan hồ sơ khách hàng, hạng thành viên & sườn dữ liệu AI
app.get('/api/account/overview', authenticateToken, async (req, res) => {
  try {
    const [users] = await pool.query(
      `SELECT id, full_name, email, phone, role,
              default_address, preferred_district, skill_level, play_frequency,
              loyalty_points, membership_tier, potential_score, potential_segment,
              last_active_at, created_at
       FROM users WHERE id = ?`,
      [req.user.id]
    );

    if (users.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy tài khoản' });
    }

    const user = users[0];
    const insights = await buildAndSyncCustomerInsights(pool, user.id, user.email);

    user.loyalty_points = insights.membership.loyalty_points;
    user.membership_tier = insights.membership.current_tier;
    user.potential_score = insights.ai_profile.potential_score;
    user.potential_segment = insights.ai_profile.potential_segment;

    res.json({
      user,
      membership: insights.membership,
      stats: insights.stats,
      ai_profile: insights.ai_profile,
    });
  } catch (error) {
    console.error('Lỗi account overview:', error);
    res.status(500).json({ message: 'Không thể tải thông tin tài khoản' });
  }
});

// Cập nhật thông tin cá nhân khách hàng
app.put('/api/account/profile', authenticateToken, async (req, res) => {
  try {
    const {
      full_name,
      phone,
      default_address,
      preferred_district,
      skill_level,
      play_frequency,
    } = req.body;

    const cleanName = (full_name || '').trim();
    if (cleanName.length < 2) {
      return res.status(400).json({ message: 'Họ và tên phải có ít nhất 2 ký tự' });
    }

    const cleanPhone = phone ? String(phone).trim() : null;
    if (cleanPhone && !/^[0-9+\-\s]{8,20}$/.test(cleanPhone)) {
      return res.status(400).json({ message: 'Số điện thoại không đúng định dạng' });
    }

    if (cleanPhone) {
      const [dup] = await pool.query(
        'SELECT id FROM users WHERE phone = ? AND id != ? LIMIT 1',
        [cleanPhone, req.user.id]
      );
      if (dup.length > 0) {
        return res.status(409).json({ message: 'Số điện thoại này đã được tài khoản khác sử dụng' });
      }
    }

    const allowedSkills = ['newbie', 'intermediate', 'advanced'];
    const validSkill = allowedSkills.includes(skill_level) ? skill_level : 'newbie';

    await pool.query(
      `UPDATE users
       SET full_name = ?,
           phone = ?,
           default_address = ?,
           preferred_district = ?,
           skill_level = ?,
           play_frequency = ?
       WHERE id = ?`,
      [
        cleanName,
        cleanPhone,
        default_address ? String(default_address).trim() : null,
        preferred_district ? String(preferred_district).trim() : null,
        validSkill,
        play_frequency ? String(play_frequency).trim() : null,
        req.user.id,
      ]
    );

    const [updatedRows] = await pool.query(
      `SELECT id, full_name, email, phone, role,
              default_address, preferred_district, skill_level, play_frequency,
              loyalty_points, membership_tier, potential_score, potential_segment, created_at
       FROM users WHERE id = ?`,
      [req.user.id]
    );

    res.json({
      message: 'Đã cập nhật hồ sơ thành công',
      user: updatedRows[0],
    });
  } catch (error) {
    console.error('Lỗi cập nhật profile:', error);
    res.status(500).json({ message: 'Không thể cập nhật hồ sơ cá nhân' });
  }
});

// Lấy danh sách đơn hàng của tài khoản đang đăng nhập (kèm chi tiết sản phẩm)
app.get('/api/account/orders', authenticateToken, async (req, res) => {
  try {
    const [users] = await pool.query('SELECT email FROM users WHERE id = ?', [req.user.id]);
    const userEmail = users[0]?.email || req.user.email || '';

    const [orders] = await pool.query(
      `SELECT *
       FROM orders
       WHERE user_id = ? OR (user_id IS NULL AND customer_email IS NOT NULL AND customer_email = ?)
       ORDER BY created_at DESC`,
      [req.user.id, userEmail]
    );

    if (orders.length === 0) {
      return res.json([]);
    }

    const orderIds = orders.map((o) => o.id);
    const [allItems] = await pool.query(
      'SELECT * FROM order_items WHERE order_id IN (?) ORDER BY id ASC',
      [orderIds]
    );

    const itemsByOrderId = {};
    for (const item of allItems) {
      if (!itemsByOrderId[item.order_id]) itemsByOrderId[item.order_id] = [];
      itemsByOrderId[item.order_id].push({
        ...item,
        price: Number(item.price),
        total_price: Number(item.total_price),
      });
    }

    const formatted = orders.map((o) => ({
      ...o,
      subtotal: Number(o.subtotal),
      shipping_fee: Number(o.shipping_fee),
      total_amount: Number(o.total_amount),
      items: itemsByOrderId[o.id] || [],
    }));

    res.json(formatted);
  } catch (error) {
    console.error('Lỗi lấy danh sách đơn hàng cá nhân:', error);
    res.status(500).json({ message: 'Không thể tải danh sách đơn hàng' });
  }
});

// Khách tự hủy đơn khi đơn còn ở trạng thái pending
app.patch('/api/account/orders/:code/cancel', authenticateToken, async (req, res) => {
  try {
    const { code } = req.params;
    const [users] = await pool.query('SELECT email FROM users WHERE id = ?', [req.user.id]);
    const userEmail = users[0]?.email || req.user.email || '';

    const [orders] = await pool.query(
      `SELECT id, status FROM orders
       WHERE order_code = ?
         AND (user_id = ? OR (user_id IS NULL AND customer_email IS NOT NULL AND customer_email = ?))
       LIMIT 1`,
      [code, req.user.id, userEmail]
    );

    if (orders.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy đơn hàng thuộc tài khoản của bạn' });
    }

    if (orders[0].status !== 'pending') {
      return res.status(400).json({ message: 'Chỉ có thể hủy đơn hàng đang ở trạng thái chờ xử lý' });
    }

    await pool.query("UPDATE orders SET status = 'cancelled' WHERE id = ?", [orders[0].id]);
    await buildAndSyncCustomerInsights(pool, req.user.id, userEmail);

    res.json({ message: `Đã hủy đơn hàng ${code}`, order_code: code, status: 'cancelled' });
  } catch (error) {
    console.error('Lỗi hủy đơn hàng:', error);
    res.status(500).json({ message: 'Không thể hủy đơn hàng lúc này' });
  }
});

// Lấy lịch sử đặt sân của tài khoản đang đăng nhập
app.get('/api/account/bookings', authenticateToken, async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT b.id, b.booking_code, b.court_id,
              DATE_FORMAT(b.booking_date, '%Y-%m-%d') AS booking_date,
              b.start_time, b.end_time,
              b.total_price, b.note, b.payment_method, b.payment_status, b.status, b.created_at,
              c.name AS court_name, c.type AS court_type, c.address AS court_address, c.district AS court_district
       FROM bookings b
       LEFT JOIN courts c ON b.court_id = c.id
       WHERE b.user_id = ?
       ORDER BY b.booking_date DESC, b.start_time DESC`,
      [req.user.id]
    );

    res.json(
      rows.map((r) => ({
        ...r,
        total_price: Number(r.total_price),
      }))
    );
  } catch (error) {
    console.error('Lỗi lấy lịch đặt sân cá nhân:', error);
    res.status(500).json({ message: 'Không thể tải lịch đặt sân' });
  }
});

// Khách tự hủy lịch đặt sân trước giờ chơi
app.patch('/api/account/bookings/:id/cancel', authenticateToken, async (req, res) => {
  try {
    const bookingId = Number(req.params.id);
    if (!bookingId) {
      return res.status(400).json({ message: 'Mã lịch đặt sân không hợp lệ' });
    }

    const [rows] = await pool.query(
      'SELECT id, booking_date, start_time, status FROM bookings WHERE id = ? AND user_id = ? LIMIT 1',
      [bookingId, req.user.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy lịch đặt sân thuộc tài khoản của bạn' });
    }

    const booking = rows[0];
    if (booking.status === 'cancelled') {
      return res.status(400).json({ message: 'Lịch đặt sân này đã được hủy trước đó' });
    }

    // Kiểm tra theo giờ Việt Nam (UTC+7): không cho hủy lịch đã qua giờ bắt đầu
    const nowVn = new Date(Date.now() + 7 * 60 * 60 * 1000);
    const todayVn = nowVn.toISOString().slice(0, 10);
    const nowTimeVn = nowVn.toISOString().slice(11, 19);
    const bDateStr =
      booking.booking_date instanceof Date
        ? `${booking.booking_date.getFullYear()}-${String(booking.booking_date.getMonth() + 1).padStart(2, '0')}-${String(
            booking.booking_date.getDate()
          ).padStart(2, '0')}`
        : String(booking.booking_date).slice(0, 10);

    if (bDateStr < todayVn || (bDateStr === todayVn && String(booking.start_time) <= nowTimeVn)) {
      return res.status(400).json({ message: 'Không thể hủy lịch đã đến hoặc đã qua giờ thi đấu' });
    }

    await pool.query("UPDATE bookings SET status = 'cancelled' WHERE id = ?", [bookingId]);
    try {
      await buildAndSyncCustomerInsights(pool, req.user.id, req.user.email || '');
    } catch (e) { /* Non-blocking */ }

    res.json({ message: 'Đã hủy lịch đặt sân thành công', id: bookingId, status: 'cancelled' });
  } catch (error) {
    console.error('Lỗi hủy lịch đặt sân:', error);
    res.status(500).json({ message: 'Không thể hủy lịch đặt sân lúc này' });
  }
});

// ==========================================
// 3. COURTS APIS
// ==========================================

// Lấy danh sách toàn bộ sân (Public)
app.get('/api/courts', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM courts ORDER BY id ASC');
    const formatted = rows.map((c) => ({
      ...c,
      price_per_hour: Number(c.price_per_hour),
    }));
    res.json(formatted);
  } catch (error) {
    res.status(500).json({ message: 'Lỗi truy vấn danh sách sân' });
  }
});

// Lấy chi tiết sân (Public)
app.get('/api/courts/:id', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM courts WHERE id = ?', [req.params.id]);
    if (rows.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy sân' });
    }
    const court = rows[0];
    court.price_per_hour = Number(court.price_per_hour);
    res.json(court);
  } catch (error) {
    res.status(500).json({ message: 'Lỗi truy vấn chi tiết sân' });
  }
});

// Thêm sân mới (Bảo vệ bằng quyền Admin)
app.post('/api/courts', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { name, type, price_per_hour, status } = req.body;
    const [result] = await pool.query(
      'INSERT INTO courts (name, type, price_per_hour, status) VALUES (?, ?, ?, ?)',
      [name, type || 'Outdoor', price_per_hour, status || 'active']
    );
    res.status(201).json({ id: result.insertId, name, type, price_per_hour, status });
  } catch (error) {
    res.status(500).json({ message: 'Lỗi thêm sân mới' });
  }
});

// Cập nhật sân (Bảo vệ bằng quyền Admin)
app.put('/api/courts/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { name, type, price_per_hour, status } = req.body;
    await pool.query(
      'UPDATE courts SET name = ?, type = ?, price_per_hour = ?, status = ? WHERE id = ?',
      [name, type, price_per_hour, status, req.params.id]
    );
    res.json({ message: 'Cập nhật thành công', id: req.params.id });
  } catch (error) {
    res.status(500).json({ message: 'Lỗi cập nhật sân' });
  }
});

// ==========================================
// 4. BOOKINGS APIS (Kiểm soát bảo mật và chống Double-Booking)
// ==========================================

// Lấy danh sách booking (Public lịch trống)
app.get('/api/bookings', async (req, res) => {
  try {
    const { court_id, booking_date } = req.query;
    let sql = `
      SELECT b.id, b.booking_code, b.court_id,
             DATE_FORMAT(b.booking_date, '%Y-%m-%d') AS booking_date,
             b.start_time, b.end_time, b.status, c.name as court_name
      FROM bookings b
      LEFT JOIN courts c ON b.court_id = c.id
      WHERE 1=1
    `;
    const params = [];

    if (court_id) {
      sql += ' AND b.court_id = ?';
      params.push(court_id);
    }
    if (booking_date) {
      sql += ' AND b.booking_date = ?';
      params.push(booking_date);
    }

    sql += ' ORDER BY b.booking_date DESC, b.start_time ASC';
    const [rows] = await pool.query(sql, params);
    res.json(rows);
  } catch (error) {
    res.status(500).json({ message: 'Lỗi truy vấn lịch đặt sân' });
  }
});

// Helper gom nhóm các slot liên tiếp và tự tính giá (bao gồm phụ phí Giờ vàng 17:00 - 21:00 +20%)
const PEAK_START_HOURS = new Set([17, 18, 19, 20]);

function buildContiguousRangesFromSlots(slots, basePricePerHour) {
  const uniqueHours = [...new Set(
    slots
      .map((s) => {
        const h = parseInt(String(s).split(':')[0], 10);
        return Number.isInteger(h) ? h : null;
      })
      .filter((h) => h !== null && h >= 6 && h <= 21)
  )].sort((a, b) => a - b);

  if (uniqueHours.length === 0) return [];

  const groups = [];
  let currentGroup = [uniqueHours[0]];
  for (let i = 1; i < uniqueHours.length; i++) {
    if (uniqueHours[i] === uniqueHours[i - 1] + 1) {
      currentGroup.push(uniqueHours[i]);
    } else {
      groups.push(currentGroup);
      currentGroup = [uniqueHours[i]];
    }
  }
  groups.push(currentGroup);

  return groups.map((hours) => {
    const startH = hours[0];
    const endH = hours[hours.length - 1] + 1;
    const totalPrice = hours.reduce((sum, h) => {
      const multiplier = PEAK_START_HOURS.has(h) ? 1.2 : 1;
      return sum + Math.round(basePricePerHour * multiplier);
    }, 0);

    return {
      start_time: `${String(startH).padStart(2, '0')}:00:00`,
      end_time: `${String(endH).padStart(2, '0')}:00:00`,
      total_price: totalPrice,
    };
  });
}

// Tạo đơn đặt sân (BẮT BUỘC ĐĂNG NHẬP — user_id lấy từ JWT Token, server tự tính giá & Transaction chống trùng)
app.post('/api/bookings', authenticateToken, async (req, res) => {
  const connection = await pool.getConnection();
  try {
    const authenticatedUserId = req.user.id;
    const {
      court_id,
      booking_date,
      slots,
      start_time,
      end_time,
      note,
      payment_method = 'pay_at_court',
    } = req.body;

    if (!court_id || !booking_date) {
      return res.status(400).json({ message: 'Thiếu thông tin sân hoặc ngày thi đấu' });
    }

    // 1. Kiểm tra ngày/giờ không nằm trong quá khứ (theo giờ Việt Nam UTC+7)
    const nowVn = new Date(Date.now() + 7 * 60 * 60 * 1000);
    const todayVn = nowVn.toISOString().slice(0, 10);
    const nowTimeVn = nowVn.toISOString().slice(11, 19);

    if (booking_date < todayVn) {
      return res.status(400).json({ message: 'Không thể đặt lịch cho ngày đã qua' });
    }

    // 2. Kiểm tra trạng thái sân
    const [courtRows] = await connection.query(
      'SELECT id, name, status, price_per_hour FROM courts WHERE id = ?',
      [court_id]
    );
    if (courtRows.length === 0) {
      return res.status(404).json({ message: 'Sân không tồn tại trên hệ thống' });
    }
    const court = courtRows[0];
    if (court.status === 'maintenance') {
      return res.status(400).json({ message: 'Sân đang trong giai đoạn bảo trì, tạm thời không thể đặt' });
    }

    const basePrice = Number(court.price_per_hour) || 150000;

    // 3. Chuẩn hóa các khung giờ đặt (ưu tiên mảng slots để tách đúng các cụm liên tiếp)
    let ranges = [];
    if (Array.isArray(slots) && slots.length > 0) {
      ranges = buildContiguousRangesFromSlots(slots, basePrice);
    } else if (start_time && end_time) {
      const startH = parseInt(String(start_time).split(':')[0], 10);
      const endH = parseInt(String(end_time).split(':')[0], 10);
      if (Number.isInteger(startH) && Number.isInteger(endH) && endH > startH) {
        const expandedSlots = [];
        for (let h = startH; h < endH; h++) {
          expandedSlots.push(`${String(h).padStart(2, '0')}:00`);
        }
        ranges = buildContiguousRangesFromSlots(expandedSlots, basePrice);
      }
    }

    if (ranges.length === 0) {
      return res.status(400).json({ message: 'Vui lòng chọn ít nhất 1 khung giờ thi đấu hợp lệ' });
    }

    // Chặn các ca đã trôi qua trong ngày hôm nay
    if (booking_date === todayVn) {
      const hasPastSlot = ranges.some((r) => r.start_time <= nowTimeVn);
      if (hasPastSlot) {
        return res.status(400).json({ message: 'Không thể đặt khung giờ đã trôi qua trong ngày hôm nay' });
      }
    }

    const validPaymentMethod = ['pay_at_court', 'vietqr', 'vnpay'].includes(payment_method)
      ? payment_method
      : 'pay_at_court';
    const initialStatus = validPaymentMethod === 'vietqr' ? 'pending' : 'confirmed';
    const cleanNote = note ? String(note).trim() : null;

    // 4. Bắt đầu Transaction & Row-level Lock chống Double-Booking
    await connection.beginTransaction();

    const createdBookings = [];
    let grandTotal = 0;

    for (const r of ranges) {
      const [conflicts] = await connection.query(
        `SELECT id FROM bookings
         WHERE court_id = ?
           AND booking_date = ?
           AND status != 'cancelled'
           AND start_time < ?
           AND end_time > ?
         FOR UPDATE`,
        [court_id, booking_date, r.end_time, r.start_time]
      );

      if (conflicts.length > 0) {
        await connection.rollback();
        return res.status(409).json({
          message: `Khung giờ ${r.start_time.slice(0, 5)} – ${r.end_time.slice(0, 5)} vừa có người đặt trước. Vui lòng chọn ca khác.`,
        });
      }

      const bookingCode = `BKG-${Math.floor(100000 + Math.random() * 900000)}`;
      const [result] = await connection.query(
        `INSERT INTO bookings (booking_code, user_id, court_id, booking_date, start_time, end_time, total_price, note, payment_method, payment_status, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'unpaid', ?)`,
        [
          bookingCode,
          authenticatedUserId,
          court_id,
          booking_date,
          r.start_time,
          r.end_time,
          r.total_price,
          cleanNote,
          validPaymentMethod,
          initialStatus,
        ]
      );

      grandTotal += r.total_price;
      createdBookings.push({
        id: result.insertId,
        booking_code: bookingCode,
        user_id: authenticatedUserId,
        court_id,
        booking_date,
        start_time: r.start_time,
        end_time: r.end_time,
        total_price: r.total_price,
        note: cleanNote,
        payment_method: validPaymentMethod,
        payment_status: 'unpaid',
        status: initialStatus,
      });
    }

    await connection.commit();

    try {
      await buildAndSyncCustomerInsights(pool, authenticatedUserId, req.user.email || '');
    } catch (e) { /* Non-blocking insight sync */ }

    const bankAccount = {
      bank: 'TPBank',
      accountNo: '090123456789',
      accountName: 'HOUSE OF STEEL PICKLEBALL',
    };
    const primaryCode = createdBookings.map((b) => b.booking_code).join(' ');
    const vietQrUrl =
      validPaymentMethod === 'vietqr'
        ? `https://img.vietqr.io/image/${bankAccount.bank}-${bankAccount.accountNo}-compact2.png?amount=${grandTotal}&addInfo=${encodeURIComponent(primaryCode)}&accountName=${encodeURIComponent(bankAccount.accountName)}`
        : null;

    res.status(201).json({
      message:
        createdBookings.length > 1
          ? `Đã tách và đặt thành công ${createdBookings.length} khung giờ!`
          : 'Đặt sân thành công!',
      booking_id: createdBookings[0].id,
      booking_code: createdBookings[0].booking_code,
      total_amount: grandTotal,
      booking: createdBookings[0],
      bookings: createdBookings,
      vietqr_url: vietQrUrl,
      bank_account: validPaymentMethod === 'vietqr' ? bankAccount : null,
    });
  } catch (error) {
    try {
      await connection.rollback();
    } catch { /* ignore */ }
    console.error('Lỗi create booking:', error);
    res.status(500).json({ message: 'Lỗi trong quá trình tạo đơn đặt sân' });
  } finally {
    connection.release();
  }
});

// ==========================================
// 5. PRODUCTS & STORE APIS (Cửa hàng Dụng cụ Pickleball)
// ==========================================

// Lấy danh sách sản phẩm (hỗ trợ lọc theo category, brand, search)
app.get('/api/products', async (req, res) => {
  try {
    const { category, search, brand } = req.query;
    let sql = "SELECT * FROM products WHERE status = 'active'";
    const params = [];

    if (category && category !== 'all') {
      sql += ' AND category = ?';
      params.push(category);
    }

    if (brand && brand !== 'all') {
      sql += ' AND brand = ?';
      params.push(brand);
    }

    if (search) {
      sql += ' AND (name LIKE ? OR brand LIKE ?)';
      params.push(`%${search.trim()}%`, `%${search.trim()}%`);
    }

    sql += ' ORDER BY id ASC';
    const [rows] = await pool.query(sql, params);

    const formatted = rows.map((p) => ({
      ...p,
      price: Number(p.price),
      original_price: p.original_price ? Number(p.original_price) : null,
    }));

    res.json(formatted);
  } catch (error) {
    console.error('Lỗi lấy danh sách sản phẩm:', error);
    res.status(500).json({ message: 'Không thể tải danh sách sản phẩm' });
  }
});

// Lấy chi tiết một sản phẩm
app.get('/api/products/:id', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM products WHERE id = ?', [req.params.id]);
    if (rows.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy sản phẩm' });
    }
    const product = rows[0];
    product.price = Number(product.price);
    product.original_price = product.original_price ? Number(product.original_price) : null;
    res.json(product);
  } catch (error) {
    res.status(500).json({ message: 'Lỗi truy vấn chi tiết sản phẩm' });
  }
});

// ==========================================
// 6. ORDERS & CHECKOUT APIS (Đặt hàng & Thanh toán)
// ==========================================

// Helper VNPay Sandbox v2.1.0
function sortAndEncodeVnpParams(obj) {
  const sorted = {};
  const keys = Object.keys(obj)
    .filter((k) => obj[k] !== undefined && obj[k] !== null && obj[k] !== '')
    .sort();
  for (const key of keys) {
    sorted[encodeURIComponent(key)] = encodeURIComponent(String(obj[key])).replace(/%20/g, '+');
  }
  return sorted;
}

function buildVnpayQueryString(sortedEncodedObj) {
  return Object.keys(sortedEncodedObj)
    .map((key) => `${key}=${sortedEncodedObj[key]}`)
    .join('&');
}

function formatVietnamDate(date = new Date()) {
  const vnTime = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  const pad = (n) => String(n).padStart(2, '0');
  return (
    vnTime.getUTCFullYear().toString() +
    pad(vnTime.getUTCMonth() + 1) +
    pad(vnTime.getUTCDate()) +
    pad(vnTime.getUTCHours()) +
    pad(vnTime.getUTCMinutes()) +
    pad(vnTime.getUTCSeconds())
  );
}

function createVnpayPaymentUrl({ orderCode, totalAmount, ipAddr, orderInfo }) {
  const { tmnCode, secretKey, vnpUrl, returnUrl, configured } = getVnpayConfig();

  if (!configured) {
    throw new Error('Thiếu cấu hình VNP_TMN_CODE hoặc VNP_HASH_SECRET trên máy chủ.');
  }

  const vnpParams = {
    vnp_Version: '2.1.0',
    vnp_Command: 'pay',
    vnp_TmnCode: tmnCode,
    vnp_Locale: 'vn',
    vnp_CurrCode: 'VND',
    vnp_TxnRef: orderCode,
    vnp_OrderInfo: orderInfo || `Thanh toan don hang ${orderCode}`,
    vnp_OrderType: 'other',
    vnp_Amount: Math.round(Number(totalAmount) * 100),
    vnp_ReturnUrl: returnUrl,
    vnp_IpAddr: ipAddr || '127.0.0.1',
    vnp_CreateDate: formatVietnamDate(new Date()),
  };

  const sortedParams = sortAndEncodeVnpParams(vnpParams);
  const signData = buildVnpayQueryString(sortedParams);
  const hmac = crypto.createHmac('sha512', secretKey);
  const signed = hmac.update(Buffer.from(signData, 'utf-8')).digest('hex');

  return `${vnpUrl}?${signData}&vnp_SecureHash=${signed}`;
}

// Tạo đơn hàng mới
app.post('/api/orders', async (req, res) => {
  const connection = await pool.getConnection();
  try {
    const {
      customer_name,
      customer_phone,
      customer_email,
      shipping_address,
      note,
      payment_method = 'vietqr',
      items = [],
      shipping_fee = 0,
      discount_amount = 0,
    } = req.body;

    if (!customer_name || !customer_phone || !shipping_address) {
      return res.status(400).json({ message: 'Vui lòng điền đầy đủ Họ tên, Số điện thoại và Địa chỉ giao hàng.' });
    }

    const cleanPhone = String(customer_phone).replace(/\s+/g, '').trim();
    if (!/^0\d{9}$/.test(cleanPhone)) {
      return res.status(400).json({ message: 'Số điện thoại không hợp lệ (cần đúng 10 chữ số, bắt đầu bằng 0).' });
    }

    if (!items || items.length === 0) {
      return res.status(400).json({ message: 'Giỏ hàng đang trống. Vui lòng chọn sản phẩm trước khi thanh toán.' });
    }

    // Kiểm tra cấu hình VNPay TRƯỚC khi ghi đơn vào DB để tránh tạo đơn rác
    if (payment_method === 'vnpay' && !getVnpayConfig().configured) {
      return res.status(503).json({
        message: 'Thanh toán VNPay chưa được cấu hình (thiếu VNP_TMN_CODE hoặc VNP_HASH_SECRET trên server Render).',
      });
    }

    // Kiểm tra token nếu khách hàng đã đăng nhập
    let userId = null;
    let userEmailFromToken = null;
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    if (token) {
      try {
        const decoded = jwt.verify(token, JWT_SECRET);
        userId = decoded.id;
        userEmailFromToken = decoded.email || null;
      } catch (e) {
        // Token hết hạn hoặc không hợp lệ -> cho phép mua hàng với tư cách khách
      }
    }

    // Bắt đầu transaction để khóa dòng tồn kho (FOR UPDATE), kiểm tra giá gốc từ DB và trừ kho an toàn
    await connection.beginTransaction();

    let subtotal = 0;
    const orderItemsToInsert = [];

    for (const item of items) {
      const qty = Math.max(1, parseInt(item.quantity, 10) || 1);
      const productId = Number(item.product_id || item.product?.id) || null;

      if (productId) {
        const [prodRows] = await connection.query(
          'SELECT id, name, price, stock, image_url FROM products WHERE id = ? FOR UPDATE',
          [productId]
        );
        if (prodRows.length === 0) {
          await connection.rollback();
          return res.status(404).json({ message: `Không tìm thấy sản phẩm #${productId}.` });
        }

        const prod = prodRows[0];
        const dbPrice = Number(prod.price) || 0;
        const dbStock = Number(prod.stock) || 0;

        if (dbPrice <= 0) {
          await connection.rollback();
          return res.status(400).json({
            message: `Sản phẩm "${prod.name}" là hàng liên hệ, chưa hỗ trợ đặt mua trực tuyến.`,
          });
        }
        if (dbStock < qty) {
          await connection.rollback();
          return res.status(400).json({
            message: `Sản phẩm "${prod.name}" chỉ còn ${dbStock} sản phẩm trong kho.`,
          });
        }

        await connection.query('UPDATE products SET stock = stock - ? WHERE id = ?', [qty, productId]);

        const lineTotal = dbPrice * qty;
        subtotal += lineTotal;
        orderItemsToInsert.push({
          product_id: prod.id,
          product_name: prod.name,
          quantity: qty,
          price: dbPrice,
          total_price: lineTotal,
          image_url: prod.image_url || item.image_url || item.product?.image_url || null,
        });
      } else {
        const price = Number(item.price) || 0;
        const lineTotal = price * qty;
        subtotal += lineTotal;
        orderItemsToInsert.push({
          product_id: null,
          product_name: item.product_name || item.product?.name || 'Sản phẩm Pickleball',
          quantity: qty,
          price,
          total_price: lineTotal,
          image_url: item.image_url || item.product?.image_url || null,
        });
      }
    }

    const shipFee = Number(shipping_fee) || 0;
    const discountAmt = Math.max(0, Number(discount_amount) || 0);
    const totalAmount = Math.max(0, subtotal - discountAmt + shipFee);
    const orderCode = `STEEL-${Math.floor(100000 + Math.random() * 900000)}`;

    const [orderResult] = await connection.query(`
      INSERT INTO orders (
        order_code, user_id, customer_name, customer_phone, customer_email,
        shipping_address, note, payment_method, subtotal, shipping_fee, total_amount, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')
    `, [
      orderCode,
      userId,
      customer_name.trim(),
      cleanPhone,
      customer_email ? customer_email.trim() : null,
      shipping_address.trim(),
      note ? note.trim() : null,
      payment_method,
      subtotal,
      shipFee,
      totalAmount,
    ]);

    const orderId = orderResult.insertId;

    for (const oi of orderItemsToInsert) {
      await connection.query(`
        INSERT INTO order_items (order_id, product_id, product_name, quantity, price, total_price, image_url)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `, [orderId, oi.product_id, oi.product_name, oi.quantity, oi.price, oi.total_price, oi.image_url]);
    }

    await connection.commit();

    if (userId) {
      try {
        await buildAndSyncCustomerInsights(pool, userId, userEmailFromToken || customer_email || '');
      } catch (e) { /* Non-blocking insight sync */ }
    }

    // Sinh link VietQR chuẩn nếu chọn thanh toán chuyển khoản
    // Sử dụng thông tin tài khoản ngân hàng mẫu của đồ án
    const bankAccount = {
      bank: 'TPBank', // TPBank
      accountNo: '090123456789',
      accountName: 'HOUSE OF STEEL PICKLEBALL',
    };

    const vietQrUrl = `https://img.vietqr.io/image/${bankAccount.bank}-${bankAccount.accountNo}-compact2.png?amount=${totalAmount}&addInfo=${orderCode}&accountName=${encodeURIComponent(bankAccount.accountName)}`;

    let vnpayUrl = null;
    if (payment_method === 'vnpay') {
      const rawIp = req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '127.0.0.1';
      const clientIp = Array.isArray(rawIp) ? rawIp[0] : String(rawIp).split(',')[0].trim();
      const normalizedIp = clientIp === '::1' ? '127.0.0.1' : clientIp.replace('::ffff:', '');
      vnpayUrl = createVnpayPaymentUrl({
        orderCode,
        totalAmount,
        ipAddr: normalizedIp,
        orderInfo: `Thanh toan don hang ${orderCode}`,
      });
    }

    res.status(201).json({
      message: 'Đặt hàng thành công!',
      order_id: orderId,
      order_code: orderCode,
      subtotal,
      shipping_fee: shipFee,
      total_amount: totalAmount,
      payment_method,
      vietqr_url: payment_method === 'vietqr' ? vietQrUrl : null,
      vnpay_url: vnpayUrl,
      bank_account: payment_method === 'vietqr' ? bankAccount : null,
    });
  } catch (error) {
    try {
      await connection.rollback();
    } catch {
      // Bỏ qua nếu transaction chưa mở hoặc đã commit
    }
    console.error('Lỗi tạo đơn hàng:', error);
    const isEnumError =
      error?.code === 'WARN_DATA_TRUNCATED' ||
      error?.code === 'ER_TRUNCATED_WRONG_VALUE' ||
      String(error?.sqlMessage || '').includes('payment_method');
    res.status(500).json({
      message: isEnumError
        ? 'Cột payment_method trong CSDL chưa hỗ trợ giá trị vnpay. Vui lòng khởi động lại Backend để tự cập nhật.'
        : 'Không thể tạo đơn hàng. Vui lòng thử lại sau.',
    });
  } finally {
    connection.release();
  }
});

// Callback Return URL từ VNPay Sandbox
app.get('/api/vnpay/return', async (req, res) => {
  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
  try {
    const { secretKey } = getVnpayConfig();
    const vnpParams = { ...req.query };
    const secureHash = String(vnpParams.vnp_SecureHash || '');

    delete vnpParams.vnp_SecureHash;
    delete vnpParams.vnp_SecureHashType;

    const sortedParams = sortAndEncodeVnpParams(vnpParams);
    const signData = buildVnpayQueryString(sortedParams);
    const signed = crypto.createHmac('sha512', secretKey).update(Buffer.from(signData, 'utf-8')).digest('hex');

    const orderCode = String(vnpParams.vnp_TxnRef || '');
    const responseCode = String(vnpParams.vnp_ResponseCode || '99');
    const isSignatureValid = secureHash.toLowerCase() === signed.toLowerCase();

    if (isSignatureValid && responseCode === '00' && orderCode) {
      await pool.query("UPDATE orders SET status = 'paid' WHERE order_code = ?", [orderCode]);
      return res.redirect(
        `${frontendUrl}/checkout?vnpay_order=${encodeURIComponent(orderCode)}&vnpay_status=success&vnpay_code=00`
      );
    }

    return res.redirect(
      `${frontendUrl}/checkout?vnpay_order=${encodeURIComponent(orderCode)}&vnpay_status=failed&vnpay_code=${encodeURIComponent(responseCode)}`
    );
  } catch (error) {
    console.error('Lỗi VNPay return:', error);
    return res.redirect(`${frontendUrl}/checkout?vnpay_status=failed&vnpay_code=99`);
  }
});

// Tra cứu chi tiết đơn hàng theo mã đơn
app.get('/api/orders/:code', async (req, res) => {
  try {
    const { code } = req.params;
    const [orders] = await pool.query('SELECT * FROM orders WHERE order_code = ?', [code]);
    if (orders.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy đơn hàng' });
    }

    const order = orders[0];
    const [items] = await pool.query('SELECT * FROM order_items WHERE order_id = ?', [order.id]);

    order.subtotal = Number(order.subtotal);
    order.shipping_fee = Number(order.shipping_fee);
    order.total_amount = Number(order.total_amount);

    res.json({
      ...order,
      items: items.map((i) => ({
        ...i,
        price: Number(i.price),
        total_price: Number(i.total_price),
      })),
    });
  } catch (error) {
    res.status(500).json({ message: 'Lỗi tra cứu đơn hàng' });
  }
});

// ==========================================
// 7. ADMIN DASHBOARD APIS (Bảo vệ bằng JWT + Role Admin)
// ==========================================

// Tổng quan doanh thu, thống kê & bảng xếp hạng khách hàng tiềm năng (RFM)
app.get('/api/admin/overview', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const [orderStatsRows] = await pool.query(`
      SELECT
        COUNT(*) AS total_orders,
        SUM(CASE WHEN status != 'cancelled' THEN total_amount ELSE 0 END) AS orders_revenue,
        SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending_orders,
        SUM(CASE WHEN status IN ('paid', 'shipping') THEN 1 ELSE 0 END) AS processing_orders,
        SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) AS completed_orders,
        SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) AS cancelled_orders
      FROM orders
    `);

    const [bookingStatsRows] = await pool.query(`
      SELECT
        COUNT(*) AS total_bookings,
        SUM(CASE WHEN status != 'cancelled' THEN total_price ELSE 0 END) AS bookings_revenue,
        SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending_bookings,
        SUM(CASE WHEN status = 'confirmed' THEN 1 ELSE 0 END) AS confirmed_bookings,
        SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) AS cancelled_bookings
      FROM bookings
    `);

    const [productCountRows] = await pool.query(`
      SELECT
        COUNT(*) AS total_products,
        SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) AS active_products
      FROM products
    `);

    const [courtCountRows] = await pool.query(`
      SELECT
        COUNT(*) AS total_courts,
        SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) AS active_courts
      FROM courts
    `);

    const [usersRows] = await pool.query(`
      SELECT id, full_name, email, phone, role,
             preferred_district, skill_level, play_frequency,
             loyalty_points, membership_tier, potential_score, potential_segment,
             last_active_at, created_at
      FROM users
      WHERE role != 'admin'
      ORDER BY id ASC
    `);

    const [ordersAgg] = await pool.query(`
      SELECT user_id,
             COUNT(CASE WHEN status != 'cancelled' THEN 1 END) AS valid_orders,
             COUNT(CASE WHEN status = 'cancelled' THEN 1 END) AS cancelled_orders,
             COALESCE(SUM(CASE WHEN status != 'cancelled' THEN total_amount ELSE 0 END), 0) AS orders_spent,
             MAX(created_at) AS last_order_at
      FROM orders
      WHERE user_id IS NOT NULL
      GROUP BY user_id
    `);

    const [bookingsAgg] = await pool.query(`
      SELECT user_id,
             COUNT(CASE WHEN status != 'cancelled' THEN 1 END) AS valid_bookings,
             COALESCE(SUM(CASE WHEN status != 'cancelled' THEN total_price ELSE 0 END), 0) AS bookings_spent,
             MAX(created_at) AS last_booking_at
      FROM bookings
      WHERE user_id IS NOT NULL
      GROUP BY user_id
    `);

    const ordersByUser = new Map(ordersAgg.map((r) => [r.user_id, r]));
    const bookingsByUser = new Map(bookingsAgg.map((r) => [r.user_id, r]));

    const customerRankings = usersRows
      .map((u) => {
        const oa = ordersByUser.get(u.id);
        const ba = bookingsByUser.get(u.id);
        const validOrders = Number(oa?.valid_orders || 0);
        const cancelledOrders = Number(oa?.cancelled_orders || 0);
        const ordersSpent = Number(oa?.orders_spent || 0);
        const validBookings = Number(ba?.valid_bookings || 0);
        const bookingsSpent = Number(ba?.bookings_spent || 0);
        const totalSpent = ordersSpent + bookingsSpent;
        const avgOrderValue = validOrders > 0 ? Math.round(ordersSpent / validOrders) : 0;

        const dates = [oa?.last_order_at, ba?.last_booking_at, u.last_active_at]
          .filter(Boolean)
          .map((d) => new Date(d).getTime())
          .filter((ts) => !Number.isNaN(ts));
        const latestMs = dates.length > 0 ? Math.max(...dates) : null;
        const recencyDays =
          latestMs !== null ? Math.max(0, Math.floor((Date.now() - latestMs) / (1000 * 60 * 60 * 24))) : null;

        const totalInteractions = validOrders + validBookings;
        let potentialScore = 0;
        if (totalInteractions > 0) {
          const recencyScore = recencyDays === null ? 0 : recencyDays <= 7 ? 25 : recencyDays <= 30 ? 18 : 8;
          const frequencyScore = Math.min(35, validOrders * 10 + validBookings * 7);
          const monetaryScore = Math.min(40, Math.round((totalSpent / 10000000) * 40));
          potentialScore = Math.min(100, recencyScore + frequencyScore + monetaryScore);
        }

        let potentialSegment = 'new';
        if (totalInteractions === 0) {
          potentialSegment = 'new';
        } else if (potentialScore >= 70) {
          potentialSegment = 'high_potential';
        } else if (recencyDays !== null && recencyDays > 45 && totalSpent >= 2000000) {
          potentialSegment = 'vip_at_risk';
        } else {
          potentialSegment = 'standard';
        }

        let tier = 'bronze';
        if (totalSpent >= 15000000) tier = 'platinum';
        else if (totalSpent >= 7000000) tier = 'gold';
        else if (totalSpent >= 2000000) tier = 'silver';

        return {
          id: u.id,
          full_name: u.full_name,
          email: u.email,
          phone: u.phone,
          preferred_district: u.preferred_district,
          skill_level: u.skill_level || 'newbie',
          membership_tier: tier,
          loyalty_points: Math.floor(totalSpent / 10000),
          valid_orders: validOrders,
          cancelled_orders: cancelledOrders,
          valid_bookings: validBookings,
          orders_spent: ordersSpent,
          bookings_spent: bookingsSpent,
          total_spent: totalSpent,
          avg_order_value: avgOrderValue,
          recency_days: recencyDays,
          potential_score: potentialScore,
          potential_segment: potentialSegment,
          created_at: u.created_at,
        };
      })
      .sort((a, b) => b.potential_score - a.potential_score || b.total_spent - a.total_spent);

    const oStats = orderStatsRows[0] || {};
    const bStats = bookingStatsRows[0] || {};
    const pStats = productCountRows[0] || {};
    const cStats = courtCountRows[0] || {};

    const ordersRevenue = Number(oStats.orders_revenue || 0);
    const bookingsRevenue = Number(bStats.bookings_revenue || 0);

    res.json({
      revenue: {
        total: ordersRevenue + bookingsRevenue,
        orders: ordersRevenue,
        bookings: bookingsRevenue,
      },
      orders: {
        total: Number(oStats.total_orders || 0),
        pending: Number(oStats.pending_orders || 0),
        processing: Number(oStats.processing_orders || 0),
        completed: Number(oStats.completed_orders || 0),
        cancelled: Number(oStats.cancelled_orders || 0),
      },
      bookings: {
        total: Number(bStats.total_bookings || 0),
        pending: Number(bStats.pending_bookings || 0),
        confirmed: Number(bStats.confirmed_bookings || 0),
        cancelled: Number(bStats.cancelled_bookings || 0),
      },
      catalog: {
        total_products: Number(pStats.total_products || 0),
        active_products: Number(pStats.active_products || 0),
        total_courts: Number(cStats.total_courts || 0),
        active_courts: Number(cStats.active_courts || 0),
        total_customers: customerRankings.length,
        high_potential_customers: customerRankings.filter((c) => c.potential_segment === 'high_potential').length,
      },
      customers: customerRankings,
    });
  } catch (error) {
    console.error('Lỗi admin overview:', error);
    res.status(500).json({ message: 'Không thể tải dữ liệu tổng quan Admin' });
  }
});

// Lấy toàn bộ đơn hàng (kèm chi tiết sản phẩm)
app.get('/api/admin/orders', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { status, search } = req.query;
    let sql = 'SELECT * FROM orders WHERE 1=1';
    const params = [];

    if (status && status !== 'all') {
      sql += ' AND status = ?';
      params.push(status);
    }

    if (search && String(search).trim()) {
      const q = `%${String(search).trim()}%`;
      sql += ' AND (order_code LIKE ? OR customer_name LIKE ? OR customer_phone LIKE ?)';
      params.push(q, q, q);
    }

    sql += ' ORDER BY created_at DESC';
    const [orders] = await pool.query(sql, params);

    if (orders.length === 0) {
      return res.json([]);
    }

    const orderIds = orders.map((o) => o.id);
    const [allItems] = await pool.query(
      'SELECT * FROM order_items WHERE order_id IN (?) ORDER BY id ASC',
      [orderIds]
    );

    const itemsMap = {};
    for (const item of allItems) {
      if (!itemsMap[item.order_id]) itemsMap[item.order_id] = [];
      itemsMap[item.order_id].push({
        ...item,
        price: Number(item.price),
        total_price: Number(item.total_price),
      });
    }

    res.json(
      orders.map((o) => ({
        ...o,
        subtotal: Number(o.subtotal),
        shipping_fee: Number(o.shipping_fee),
        total_amount: Number(o.total_amount),
        items: itemsMap[o.id] || [],
      }))
    );
  } catch (error) {
    console.error('Lỗi admin list orders:', error);
    res.status(500).json({ message: 'Không thể tải danh sách đơn hàng' });
  }
});

// Cập nhật trạng thái đơn hàng
app.patch('/api/admin/orders/:id/status', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const orderId = Number(req.params.id);
    const { status } = req.body;
    const allowed = ['pending', 'paid', 'shipping', 'completed', 'cancelled'];

    if (!orderId || !allowed.includes(status)) {
      return res.status(400).json({ message: 'Trạng thái đơn hàng không hợp lệ' });
    }

    const [rows] = await pool.query(
      'SELECT id, order_code, user_id, customer_email FROM orders WHERE id = ? LIMIT 1',
      [orderId]
    );
    if (rows.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy đơn hàng' });
    }

    await pool.query('UPDATE orders SET status = ? WHERE id = ?', [status, orderId]);

    if (rows[0].user_id) {
      try {
        await buildAndSyncCustomerInsights(pool, rows[0].user_id, rows[0].customer_email || '');
      } catch (e) { /* Non-blocking */ }
    }

    res.json({
      message: `Đã cập nhật đơn ${rows[0].order_code} sang trạng thái ${status}`,
      id: orderId,
      status,
    });
  } catch (error) {
    console.error('Lỗi admin update order status:', error);
    res.status(500).json({ message: 'Không thể cập nhật trạng thái đơn hàng' });
  }
});

// Lấy toàn bộ lịch đặt sân
app.get('/api/admin/bookings', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { status, date } = req.query;
    let sql = `
      SELECT b.id, b.booking_code, b.user_id, b.court_id,
             DATE_FORMAT(b.booking_date, '%Y-%m-%d') AS booking_date,
             b.start_time, b.end_time, b.total_price, b.note,
             b.payment_method, b.payment_status, b.status, b.created_at,
             c.name AS court_name, c.type AS court_type, c.district AS court_district,
             u.full_name AS user_name, u.email AS user_email, u.phone AS user_phone
      FROM bookings b
      LEFT JOIN courts c ON b.court_id = c.id
      LEFT JOIN users u ON b.user_id = u.id
      WHERE 1=1
    `;
    const params = [];

    if (status && status !== 'all') {
      sql += ' AND b.status = ?';
      params.push(status);
    }
    if (date && String(date).trim()) {
      sql += ' AND b.booking_date = ?';
      params.push(String(date).trim());
    }

    sql += ' ORDER BY b.booking_date DESC, b.start_time DESC';
    const [rows] = await pool.query(sql, params);

    res.json(
      rows.map((r) => ({
        ...r,
        total_price: Number(r.total_price),
      }))
    );
  } catch (error) {
    console.error('Lỗi admin list bookings:', error);
    res.status(500).json({ message: 'Không thể tải danh sách lịch đặt sân' });
  }
});

// Cập nhật trạng thái & thanh toán lịch đặt sân
app.patch('/api/admin/bookings/:id/status', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const bookingId = Number(req.params.id);
    const { status, payment_status } = req.body;
    const allowedStatus = ['pending', 'confirmed', 'cancelled'];
    const allowedPayment = ['unpaid', 'paid'];

    if (!bookingId) {
      return res.status(400).json({ message: 'Mã lịch đặt sân không hợp lệ' });
    }

    const [rows] = await pool.query(
      'SELECT id, user_id, status, payment_status FROM bookings WHERE id = ? LIMIT 1',
      [bookingId]
    );
    if (rows.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy lịch đặt sân' });
    }

    const nextStatus = allowedStatus.includes(status) ? status : rows[0].status;
    const nextPayment = allowedPayment.includes(payment_status) ? payment_status : rows[0].payment_status;

    await pool.query('UPDATE bookings SET status = ?, payment_status = ? WHERE id = ?', [
      nextStatus,
      nextPayment,
      bookingId,
    ]);

    if (rows[0].user_id) {
      try {
        await buildAndSyncCustomerInsights(pool, rows[0].user_id, '');
      } catch (e) { /* Non-blocking */ }
    }

    res.json({
      message: 'Đã cập nhật lịch đặt sân thành công',
      id: bookingId,
      status: nextStatus,
      payment_status: nextPayment,
    });
  } catch (error) {
    console.error('Lỗi admin update booking:', error);
    res.status(500).json({ message: 'Không thể cập nhật lịch đặt sân' });
  }
});

// Lấy toàn bộ sản phẩm (kể cả đã ẩn) để quản trị
app.get('/api/admin/products', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM products ORDER BY id DESC');
    res.json(
      rows.map((p) => ({
        ...p,
        price: Number(p.price),
        original_price: p.original_price ? Number(p.original_price) : null,
      }))
    );
  } catch (error) {
    console.error('Lỗi admin list products:', error);
    res.status(500).json({ message: 'Không thể tải danh sách sản phẩm quản trị' });
  }
});

// Thêm sản phẩm mới
app.post('/api/admin/products', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { name, brand, category, price, original_price, stock, specs, description, image_url, status } = req.body;
    const cleanName = (name || '').trim();
    const allowedCats = ['paddles', 'balls', 'shoes_bags', 'bags', 'accessories'];

    if (!cleanName || !allowedCats.includes(category)) {
      return res.status(400).json({ message: 'Vui lòng nhập tên sản phẩm và danh mục hợp lệ' });
    }

    const numPrice = Math.max(0, Number(price) || 0);
    const numOrig = original_price ? Math.max(0, Number(original_price)) : null;
    const numStock = Math.max(0, parseInt(stock, 10) || 0);
    const validStatus = status === 'out_of_stock' ? 'out_of_stock' : 'active';

    const [result] = await pool.query(
      `INSERT INTO products (name, brand, category, price, original_price, stock, description, specs, image_alt, image_url, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        cleanName,
        (brand || 'PICKLEBALL').trim().toUpperCase(),
        category,
        numPrice,
        numOrig,
        numStock,
        description ? String(description).trim() : null,
        specs ? String(specs).trim() : null,
        cleanName,
        image_url ? String(image_url).trim() : null,
        validStatus,
      ]
    );

    res.status(201).json({
      message: 'Đã thêm sản phẩm mới',
      id: result.insertId,
    });
  } catch (error) {
    console.error('Lỗi admin create product:', error);
    res.status(500).json({ message: 'Không thể thêm sản phẩm mới' });
  }
});

// Cập nhật sản phẩm (giá, tồn kho, trạng thái ẩn/hiện)
app.put('/api/admin/products/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const productId = Number(req.params.id);
    const { name, brand, category, price, original_price, stock, status, image_url } = req.body;
    const [existing] = await pool.query('SELECT * FROM products WHERE id = ? LIMIT 1', [productId]);

    if (existing.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy sản phẩm' });
    }

    const cur = existing[0];
    const allowedCats = ['paddles', 'balls', 'shoes_bags', 'bags', 'accessories'];
    const nextCat = allowedCats.includes(category) ? category : cur.category;
    const nextStatus = status === 'out_of_stock' || status === 'active' ? status : cur.status;
    const nextPrice = price !== undefined ? Math.max(0, Number(price) || 0) : Number(cur.price);
    const nextOrig =
      original_price !== undefined
        ? original_price === null || original_price === ''
          ? null
          : Math.max(0, Number(original_price) || 0)
        : cur.original_price;
    const nextStock = stock !== undefined ? Math.max(0, parseInt(stock, 10) || 0) : cur.stock;

    await pool.query(
      `UPDATE products
       SET name = ?, brand = ?, category = ?, price = ?, original_price = ?, stock = ?, image_url = ?, status = ?
       WHERE id = ?`,
      [
        name !== undefined ? String(name).trim() || cur.name : cur.name,
        brand !== undefined ? String(brand).trim().toUpperCase() || cur.brand : cur.brand,
        nextCat,
        nextPrice,
        nextOrig,
        nextStock,
        image_url !== undefined ? (String(image_url).trim() || null) : cur.image_url,
        nextStatus,
        productId,
      ]
    );

    res.json({ message: 'Đã cập nhật sản phẩm', id: productId });
  } catch (error) {
    console.error('Lỗi admin update product:', error);
    res.status(500).json({ message: 'Không thể cập nhật sản phẩm' });
  }
});

// ==========================================
// 8. WEATHER & AI CHATBOT APIS
// ==========================================

app.get('/api/weather', async (req, res) => {
  try {
    const { date, district } = req.query;
    const data = await getHourlyWeather({
      date: date ? String(date).trim() : undefined,
      district: district ? String(district).trim() : undefined,
    });
    if (!data) {
      return res.status(503).json({ message: 'Không thể lấy dữ liệu thời tiết lúc này' });
    }
    res.json(data);
  } catch (error) {
    console.error('Lỗi weather API:', error);
    res.status(500).json({ message: 'Lỗi truy vấn thời tiết' });
  }
});

app.post('/api/chat', async (req, res) => {
  try {
    const { session_id, message, page_context, history = [] } = req.body || {};

    let isAuthenticated = false;
    let userContext = {};
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    if (token) {
      try {
        const decoded = jwt.verify(token, JWT_SECRET);
        isAuthenticated = true;
        if (decoded?.id) {
          const [uRows] = await pool.query('SELECT skill_level FROM users WHERE id = ? LIMIT 1', [decoded.id]);
          if (uRows.length > 0 && uRows[0].skill_level) {
            userContext.skillLevel = uRows[0].skill_level;
          }
        }
      } catch {
        isAuthenticated = false;
      }
    }

    const rawIp = req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '';
    const clientIp = Array.isArray(rawIp) ? rawIp[0] : String(rawIp).split(',')[0].trim();

    const response = await processChatMessage({
      sessionId: String(session_id || clientIp || 'anon').slice(0, 100),
      message: String(message || ''),
      pageContext: String(page_context || '/').slice(0, 200),
      history: Array.isArray(history) ? history : [],
      isAuthenticated,
      userContext,
      clientIp,
    });

    res.json(response);
  } catch (error) {
    console.error('Lỗi /api/chat:', error);
    res.status(500).json({ message: 'Trợ lý AI tạm thời bận. Vui lòng thử lại sau.' });
  }
});

// Khởi chạy server và kết nối CSDL
app.listen(PORT, async () => {
  console.log(`🚀 Secure Backend API Server đang chạy tại: http://localhost:${PORT}`);
  await initDatabase();
});
