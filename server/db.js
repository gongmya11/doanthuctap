import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';

dotenv.config();

export const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'pickleball_db',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

export async function initDatabase() {
  try {
    const conn = await pool.getConnection();
    console.log('✅ Kết nối MySQL thành công tới database:', process.env.DB_NAME || 'pickleball_db');
    
    // Đảm bảo cột phone, google_id và các trường hồ sơ / hạng thành viên / sườn AI tồn tại trong users
    const extraUserColumns = [
      'phone VARCHAR(20) NULL AFTER email',
      'google_id VARCHAR(255) NULL AFTER role',
      'default_address VARCHAR(255) NULL AFTER google_id',
      'preferred_district VARCHAR(100) NULL AFTER default_address',
      "skill_level ENUM('newbie', 'intermediate', 'advanced') DEFAULT 'newbie' AFTER preferred_district",
      'play_frequency VARCHAR(50) NULL AFTER skill_level',
      'loyalty_points INT NOT NULL DEFAULT 0 AFTER play_frequency',
      "membership_tier ENUM('bronze', 'silver', 'gold', 'platinum') DEFAULT 'bronze' AFTER loyalty_points",
      'potential_score DECIMAL(5,2) NOT NULL DEFAULT 0 AFTER membership_tier',
      "potential_segment ENUM('new', 'standard', 'high_potential', 'vip_at_risk') DEFAULT 'new' AFTER potential_score",
      'last_active_at TIMESTAMP NULL AFTER potential_segment',
    ];
    for (const colDef of extraUserColumns) {
      try {
        await conn.query(`ALTER TABLE users ADD COLUMN ${colDef}`);
      } catch (err) {
        // Ignored if column already exists
      }
    }

    // Seed/Update initial users with secure bcrypt hashes
    const defaultPasswordHash = await bcrypt.hash('Admin@2026!', 10);
    const customerPasswordHash = await bcrypt.hash('User@2026!', 10);

    const [userRows] = await conn.query('SELECT COUNT(*) as count FROM users');
    if (userRows[0].count === 0) {
      console.log('🌱 Đang chèn tài khoản mẫu ban đầu với mật khẩu mã hóa bcrypt...');
      await conn.query(`
        INSERT INTO users (full_name, email, phone, password_hash, role) VALUES
        ('Quản Trị Viên', 'admin@pickleball.vn', '0901234567', ?, 'admin'),
        ('Nguyễn Văn A', 'khachhang@gmail.com', '0987654321', ?, 'customer')
      `, [defaultPasswordHash, customerPasswordHash]);
    } else {
      // Đảm bảo mật khẩu hiện tại trong DB được mã hóa bằng bcrypt hợp lệ
      const [existingUsers] = await conn.query('SELECT id, password_hash FROM users');
      for (const u of existingUsers) {
        if (!u.password_hash || !u.password_hash.startsWith('$2')) {
          const newHash = await bcrypt.hash('123456', 10);
          await conn.query('UPDATE users SET password_hash = ? WHERE id = ?', [newHash, u.id]);
        }
      }
    }

    // Đảm bảo các cột mở rộng tồn tại trong courts
    try {
      await conn.query('ALTER TABLE courts MODIFY COLUMN name VARCHAR(255) NOT NULL');
    } catch (err) { /* Ignored */ }
    try {
      await conn.query('ALTER TABLE courts ADD COLUMN address VARCHAR(255) NULL AFTER status');
    } catch (err) { /* Ignored if column already exists */ }
    try {
      await conn.query('ALTER TABLE courts ADD COLUMN district VARCHAR(100) NULL AFTER address');
    } catch (err) { /* Ignored if column already exists */ }
    const extraCourtColumns = [
      'area VARCHAR(150) NULL AFTER district',
      'amenities VARCHAR(255) NULL AFTER area',
      'description TEXT NULL AFTER amenities',
      'scale_hours VARCHAR(150) NULL AFTER description',
      'price_range VARCHAR(100) NULL AFTER scale_hours',
      'note TEXT NULL AFTER price_range',
      'image_url VARCHAR(500) NULL AFTER note',
    ];
    for (const colDef of extraCourtColumns) {
      try {
        await conn.query(`ALTER TABLE courts ADD COLUMN ${colDef}`);
      } catch (err) { /* Ignored if column already exists */ }
    }

    // Seed initial courts if empty
    const [courtRows] = await conn.query('SELECT COUNT(*) as count FROM courts');
    if (courtRows[0].count === 0) {
      console.log('🌱 Đang chèn dữ liệu mẫu cho bảng courts...');
      await conn.query(`
        INSERT INTO courts (name, type, price_per_hour, status, address, district) VALUES
        ('Sân Pickleball VIP 1 (Trong nhà)', 'Indoor', 200000.00, 'active', '45 Nguyễn Thị Thập, Tân Phong', 'Quận 7'),
        ('Sân Pickleball VIP 2 (Trong nhà)', 'Indoor', 250000.00, 'active', '12 Võ Văn Tần, Phường 6', 'Quận 3'),
        ('Sân Tiêu Chuẩn 3 (Ngoài trời)', 'Outdoor', 150000.00, 'active', '88 Xa lộ Hà Nội, Hiệp Phú', 'TP. Thủ Đức'),
        ('Sân Tiêu Chuẩn 4 (Ngoài trời)', 'Outdoor', 150000.00, 'maintenance', '200 Điện Biên Phủ, Phường 7', 'Quận Bình Thạnh'),
        ('Sân Premium 5 (Trong nhà)', 'Indoor', 280000.00, 'active', '10 Nguyễn Huệ, Bến Nghé', 'Quận 1'),
        ('Sân Standard 6 (Ngoài trời)', 'Outdoor', 120000.00, 'active', '55 Phan Xích Long, Phường 2', 'Quận Phú Nhuận')
      `);
    } else {
      // Cập nhật address/district cho các sân cũ chưa có
      const [existingCourts] = await conn.query('SELECT id, address FROM courts WHERE address IS NULL');
      const defaultAddresses = [
        { address: '45 Nguyễn Thị Thập, Tân Phong', district: 'Quận 7' },
        { address: '12 Võ Văn Tần, Phường 6', district: 'Quận 3' },
        { address: '88 Xa lộ Hà Nội, Hiệp Phú', district: 'TP. Thủ Đức' },
        { address: '200 Điện Biên Phủ, Phường 7', district: 'Quận Bình Thạnh' },
      ];
      for (let i = 0; i < existingCourts.length; i++) {
        const addr = defaultAddresses[i % defaultAddresses.length];
        await conn.query('UPDATE courts SET address = ?, district = ? WHERE id = ?', [addr.address, addr.district, existingCourts[i].id]);
      }
    }

    // Tạo bảng products phục vụ Cửa hàng dụng cụ Pickleball
    await conn.query(`
      CREATE TABLE IF NOT EXISTS products (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        brand VARCHAR(100) NOT NULL,
        category ENUM('paddles', 'balls', 'shoes_bags', 'bags', 'accessories') NOT NULL,
        price DECIMAL(10, 2) NOT NULL,
        original_price DECIMAL(10, 2) NULL,
        stock INT DEFAULT 50,
        description TEXT NULL,
        specs VARCHAR(255) NULL,
        image_alt VARCHAR(255) NULL,
        image_url VARCHAR(500) NULL,
        status ENUM('active', 'out_of_stock') DEFAULT 'active',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    try {
      await conn.query(
        "ALTER TABLE products MODIFY COLUMN category ENUM('paddles', 'balls', 'shoes_bags', 'bags', 'accessories') NOT NULL"
      );
    } catch (err) { /* Ignored */ }

    // Bổ sung các cột chuẩn hóa nghiệp vụ đặt sân cho bảng bookings
    const extraBookingColumns = [
      'booking_code VARCHAR(30) UNIQUE NULL AFTER id',
      'note TEXT NULL AFTER total_price',
      "payment_method ENUM('pay_at_court', 'vietqr', 'vnpay') DEFAULT 'pay_at_court' AFTER note",
      "payment_status ENUM('unpaid', 'paid') DEFAULT 'unpaid' AFTER payment_method",
    ];
    for (const colDef of extraBookingColumns) {
      try {
        await conn.query(`ALTER TABLE bookings ADD COLUMN ${colDef}`);
      } catch (err) { /* Ignored if column already exists */ }
    }

    // Tạo bảng orders (Đơn đặt mua dụng cụ)
    await conn.query(`
      CREATE TABLE IF NOT EXISTS orders (
        id INT AUTO_INCREMENT PRIMARY KEY,
        order_code VARCHAR(50) UNIQUE NOT NULL,
        user_id INT NULL,
        customer_name VARCHAR(150) NOT NULL,
        customer_phone VARCHAR(20) NOT NULL,
        customer_email VARCHAR(150) NULL,
        shipping_address TEXT NOT NULL,
        note TEXT NULL,
        payment_method ENUM('vietqr', 'cod', 'vnpay') DEFAULT 'vietqr',
        subtotal DECIMAL(12, 2) NOT NULL,
        shipping_fee DECIMAL(12, 2) DEFAULT 0,
        total_amount DECIMAL(12, 2) NOT NULL,
        status ENUM('pending', 'paid', 'shipping', 'completed', 'cancelled') DEFAULT 'pending',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    try {
      await conn.query("ALTER TABLE orders MODIFY COLUMN payment_method ENUM('vietqr', 'cod', 'vnpay') DEFAULT 'vietqr'");
    } catch (err) { /* Ignored */ }

    // Tạo bảng order_items (Chi tiết từng món trong đơn hàng)
    await conn.query(`
      CREATE TABLE IF NOT EXISTS order_items (
        id INT AUTO_INCREMENT PRIMARY KEY,
        order_id INT NOT NULL,
        product_id INT NULL,
        product_name VARCHAR(255) NOT NULL,
        quantity INT NOT NULL DEFAULT 1,
        price DECIMAL(12, 2) NOT NULL,
        total_price DECIMAL(12, 2) NOT NULL,
        image_url VARCHAR(500) NULL,
        FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // Seed sản phẩm mẫu nếu bảng trống
    const [productRows] = await conn.query('SELECT COUNT(*) as count FROM products');
    if (productRows[0].count === 0) {
      console.log('🌱 Đang chèn danh mục dụng cụ Pickleball mẫu vào CSDL...');
      await conn.query(`
        INSERT INTO products (name, brand, category, price, original_price, stock, description, specs, image_alt, status) VALUES
        ('Vợt JOOLA Ben Johns Perseus CFS 16', 'JOOLA', 'paddles', 5890000.00, 6200000.00, 25, 'Vợt thi đấu đỉnh cao với bề mặt Carbon Friction Surface và lõi Reactive Honeycomb Polymer.', 'Trọng lượng: 226g · Độ dày: 16mm · Carbon T700', 'Vợt JOOLA Ben Johns Perseus CFS 16 Carbon T700', 'active'),
        ('Vợt Selkirk Vanguard Power Air Invikta', 'SELKIRK', 'paddles', 5450000.00, 5800000.00, 18, 'Thiết kế khí động học Air Dynamic Throat cho tốc độ vung vợt tối đa và khả năng tạo xoáy vượt trội.', 'Trọng lượng: 220g · QuadFlex 4 lớp · Air Throat', 'Vợt Selkirk Vanguard Power Air Invikta Pro', 'active'),
        ('Vợt CRBN 1X Power Series 16mm', 'CRBN', 'paddles', 4950000.00, NULL, 30, 'Dòng vợt thân dài gia tăng lực đánh và độ bám bóng, tối ưu cho những cú smash và drive uy lực.', 'Trọng lượng: 230g · Mặt Carbon thô Toray T700', 'Vợt CRBN 1X Power Series thân dài', 'active'),
        ('Hộp 3 Quả Bóng Franklin X-40 Outdoor (USAPA)', 'FRANKLIN', 'balls', 165000.00, 190000.00, 120, 'Bóng thi đấu chính thức ngoài trời với 40 lỗ khoan máy chính xác, độ nảy chuẩn và bền bỉ trong gió.', 'Đường kính 74mm · 40 lỗ chuẩn · Màu vàng Neon', 'Hộp bóng Franklin X-40 thi đấu ngoài trời', 'active'),
        ('Thùng 12 Quả Bóng Dura Fast 40 Outdoor', 'DURA', 'balls', 680000.00, 750000.00, 45, 'Quả bóng tiêu chuẩn tốc độ cao được sử dụng trong các giải đấu chuyên nghiệp PPA Tour.', 'Vỏ đúc liền khối nguyên bản · Tốc độ cao', 'Thùng 12 quả bóng Dura Fast 40 cao cấp', 'active'),
        ('Balo Đựng Vợt Pickleball JOOLA Tour Elite Bag', 'JOOLA', 'shoes_bags', 2490000.00, 2800000.00, 15, 'Sức chứa lên tới 4 vợt, ngăn cách nhiệt bảo vệ mặt vợt, ngăn đựng giày riêng biệt và quai đeo êm ái.', 'Dung tích 40L · Ngăn giày thông gió · Vải chống thấm', 'Balo thể thao JOOLA Tour Elite chuyên dụng', 'active'),
        ('Giày Thi Đấu Sân Cứng Asics Gel-Resolution 9', 'ASICS', 'shoes_bags', 3290000.00, 3600000.00, 20, 'Đế cao su AharPlus siêu bám sân, công nghệ Dynawall và Gel giảm chấn bảo vệ cổ chân khi đổi hướng nhanh.', 'Đế cao su chuyên dụng sân cứng · Trọng lượng nhẹ', 'Giày thi đấu Pickleball Asics Gel Resolution 9', 'active'),
        ('Set 3 Cuốn Cán Vợt Tourna Mega Tac (Siêu Dính)', 'TOURNA', 'accessories', 145000.00, NULL, 80, 'Khả năng bám dính siêu việt, chống trơn trượt mồ hôi tay tuyệt đối trong điều kiện thời tiết nóng ẩm.', 'Độ dày 0.5mm · Chống trượt · Độ bám bền', 'Bộ cuốn cán Tourna Mega Tac chính hãng', 'active'),
        ('Băng Bảo Vệ Cổ Tay Thể Thao Steel Edition', 'STEEL', 'accessories', 180000.00, 220000.00, 60, 'Chất liệu cotton dệt co giãn thấm hút mồ hôi nhanh, hạn chế chấn thương cổ tay khi đập bóng cường độ cao.', 'Chất liệu: Cotton Elastic · Logo thêu tinh tế', 'Băng bảo vệ cổ tay thể thao cao cấp', 'active')
      `);
    }

    conn.release();
    console.log('✅ Khởi tạo và bảo mật Database hoàn tất.');
  } catch (error) {
    console.error('❌ Lỗi kết nối MySQL:', error.message);
  }
}
