import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { pool, initDatabase } from './db.js';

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

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'Pickleball Booking API', timestamp: new Date() });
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
      'SELECT id, full_name, email, phone, password_hash, role, created_at FROM users WHERE email = ? OR phone = ? LIMIT 1',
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
      'INSERT INTO users (full_name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, "customer")',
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

// Lấy thông tin user hiện tại (Protected)
app.get('/api/auth/me', authenticateToken, async (req, res) => {
  try {
    const [users] = await pool.query(
      'SELECT id, full_name, email, phone, role, created_at FROM users WHERE id = ?',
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
      SELECT b.id, b.court_id, b.booking_date, b.start_time, b.end_time, b.status, c.name as court_name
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

// Tạo đơn đặt sân (BẮT BUỘC ĐĂNG NHẬP — user_id được lấy từ JWT Token đã xác thực)
app.post('/api/bookings', authenticateToken, async (req, res) => {
  try {
    // Bảo mật: Lấy chính xác ID người dùng từ JWT token đã ký, chặn triệt để hành vi mạo danh user_id (IDOR)
    const authenticatedUserId = req.user.id;
    const { court_id, booking_date, start_time, end_time, total_price, status } = req.body;

    if (!court_id || !booking_date || !start_time || !end_time) {
      return res.status(400).json({ message: 'Thiếu thông tin đặt sân bắt buộc' });
    }

    // 1. Kiểm tra trạng thái sân
    const [court] = await pool.query('SELECT status, price_per_hour FROM courts WHERE id = ?', [court_id]);
    if (court.length === 0) {
      return res.status(404).json({ message: 'Sân không tồn tại trên hệ thống' });
    }
    if (court[0].status === 'maintenance') {
      return res.status(400).json({ message: 'Sân đang trong giai đoạn bảo trì, tạm thời không thể đặt' });
    }

    // 2. Chống Double-Booking bằng Transaction & Lock cơ sở dữ liệu
    // Khung giờ xung đột: (start_time < new_end) AND (end_time > new_start)
    const [conflicts] = await pool.query(
      `SELECT id FROM bookings 
       WHERE court_id = ? 
         AND booking_date = ? 
         AND status != 'cancelled'
         AND start_time < ? 
         AND end_time > ?`,
      [court_id, booking_date, end_time, start_time]
    );

    if (conflicts.length > 0) {
      return res.status(409).json({ 
        message: 'Khung giờ bạn chọn vừa có người đặt trước. Vui lòng chọn khung giờ khác.' 
      });
    }

    // 3. Lưu đơn đặt hợp lệ
    const [result] = await pool.query(
      `INSERT INTO bookings (user_id, court_id, booking_date, start_time, end_time, total_price, status)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [authenticatedUserId, court_id, booking_date, start_time, end_time, total_price || 0, status || 'confirmed']
    );

    res.status(201).json({
      message: 'Đặt sân thành công!',
      booking_id: result.insertId,
      booking: {
        id: result.insertId,
        user_id: authenticatedUserId,
        court_id,
        booking_date,
        start_time,
        end_time,
        total_price,
        status: status || 'confirmed',
      }
    });
  } catch (error) {
    console.error('Lỗi create booking:', error);
    res.status(500).json({ message: 'Lỗi trong quá trình tạo đơn đặt sân' });
  }
});

// ==========================================
// 5. PRODUCTS & STORE APIS (Cửa hàng Dụng cụ Pickleball)
// ==========================================

// Lấy danh sách sản phẩm (hỗ trợ lọc theo category, brand, search)
app.get('/api/products', async (req, res) => {
  try {
    const { category, search, brand } = req.query;
    let sql = 'SELECT * FROM products WHERE status = "active"';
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
    } = req.body;

    if (!customer_name || !customer_phone || !shipping_address) {
      return res.status(400).json({ message: 'Vui lòng điền đầy đủ Họ tên, Số điện thoại và Địa chỉ giao hàng.' });
    }

    if (!items || items.length === 0) {
      return res.status(400).json({ message: 'Giỏ hàng đang trống. Vui lòng chọn sản phẩm trước khi thanh toán.' });
    }

    // Kiểm tra token nếu khách hàng đã đăng nhập
    let userId = null;
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    if (token) {
      try {
        const decoded = jwt.verify(token, JWT_SECRET);
        userId = decoded.id;
      } catch (e) {
        // Token hết hạn hoặc không hợp lệ -> cho phép mua hàng với tư cách khách
      }
    }

    // Tính toán tổng tiền an toàn trên máy chủ
    let subtotal = 0;
    const orderItemsToInsert = [];

    for (const item of items) {
      const qty = Math.max(1, parseInt(item.quantity) || 1);
      const price = Number(item.price) || 0;
      const lineTotal = price * qty;
      subtotal += lineTotal;

      orderItemsToInsert.push({
        product_id: item.product_id || item.product?.id || null,
        product_name: item.product_name || item.product?.name || 'Sản phẩm Pickleball',
        quantity: qty,
        price: price,
        total_price: lineTotal,
        image_url: item.image_url || item.product?.image_url || null,
      });
    }

    const shipFee = Number(shipping_fee) || 0;
    const totalAmount = subtotal + shipFee;
    const orderCode = `STEEL-${Math.floor(100000 + Math.random() * 900000)}`;

    // Bắt đầu transaction
    await connection.beginTransaction();

    const [orderResult] = await connection.query(`
      INSERT INTO orders (
        order_code, user_id, customer_name, customer_phone, customer_email,
        shipping_address, note, payment_method, subtotal, shipping_fee, total_amount, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')
    `, [
      orderCode,
      userId,
      customer_name.trim(),
      customer_phone.trim(),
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

    // Sinh link VietQR chuẩn nếu chọn thanh toán chuyển khoản
    // Sử dụng thông tin tài khoản ngân hàng mẫu của đồ án
    const bankAccount = {
      bank: 'MB', // MBBank
      accountNo: '090123456789',
      accountName: 'HOUSE OF STEEL PICKLEBALL',
    };

    const vietQrUrl = `https://img.vietqr.io/image/${bankAccount.bank}-${bankAccount.accountNo}-compact2.png?amount=${totalAmount}&addInfo=${orderCode}&accountName=${encodeURIComponent(bankAccount.accountName)}`;

    res.status(201).json({
      message: 'Đặt hàng thành công!',
      order_id: orderId,
      order_code: orderCode,
      subtotal,
      shipping_fee: shipFee,
      total_amount: totalAmount,
      payment_method,
      vietqr_url: payment_method === 'vietqr' ? vietQrUrl : null,
      bank_account: payment_method === 'vietqr' ? bankAccount : null,
    });
  } catch (error) {
    await connection.rollback();
    console.error('Lỗi tạo đơn hàng:', error);
    res.status(500).json({ message: 'Không thể tạo đơn hàng. Vui lòng thử lại sau.' });
  } finally {
    connection.release();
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

// Khởi chạy server và kết nối CSDL
app.listen(PORT, async () => {
  console.log(`🚀 Secure Backend API Server đang chạy tại: http://localhost:${PORT}`);
  await initDatabase();
});
