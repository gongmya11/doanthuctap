import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const CSV_PATH = path.resolve(__dirname, '../productsA.csv');

function parseCSV(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(field.trim());
        field = '';
      } else if (ch === '\r' && next === '\n') {
        row.push(field.trim());
        rows.push(row);
        row = [];
        field = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        row.push(field.trim());
        rows.push(row);
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    rows.push(row);
  }

  return rows.filter((r) => r.some((cell) => cell !== ''));
}

function escapeCSV(val) {
  const str = String(val ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function parsePrice(str) {
  if (!str) return 0;
  const digits = str.replace(/[^\d]/g, '');
  return digits ? Number(digits) : 0;
}

function extractImageUrl(rawUrl) {
  if (!rawUrl) return '';
  if (rawUrl.includes('/_next/image') && rawUrl.includes('url=')) {
    try {
      const match = rawUrl.match(/[?&]url=([^&]+)/);
      if (match && match[1]) {
        return decodeURIComponent(match[1]);
      }
    } catch {
      // Fallback below
    }
  }
  if (rawUrl.startsWith('/')) {
    return `https://thegioipickleball.com${rawUrl}`;
  }
  return rawUrl;
}

function detectBrand(name) {
  const upper = name.toUpperCase();
  const brandRules = [
    ['BREAD & BUTTER', 'BREAD & BUTTER'],
    ['JOOLA', 'JOOLA'],
    ['ASICS', 'ASICS'],
    ['YONEX', 'YONEX'],
    ['WILSON', 'WILSON'],
    ['NIKE', 'NIKE'],
    ['ADIDAS', 'ADIDAS'],
    ['BABOLAT', 'BABOLAT'],
    ['SELKIRK', 'SELKIRK'],
    ['SYPIK', 'SYPIK'],
    ['KAMITO', 'KAMITO'],
    ['LEOPARD', 'LEOPARD'],
    ['LEOPIK', 'LEOPIK'],
    ['HIGHPICKS', 'HIGHPICKS'],
    ['FANG', 'FANG'],
    ['KALOVI', 'KALOVI'],
    ['MCDAVID', 'MCDAVID'],
    ['FRANKLIN', 'FRANKLIN'],
    ['ON THE ROGER', 'ON'],
  ];

  for (const [keyword, label] of brandRules) {
    if (upper.includes(keyword)) return label;
  }
  return 'PICKLEBALL';
}

function detectCategory(name) {
  const upper = name.toUpperCase();
  if (upper.startsWith('VỢT') || upper.includes('VỢT PICKLEBALL')) {
    return 'paddles';
  }
  if (upper.startsWith('GIÀY') || upper.includes('BALO')) {
    return 'shoes_bags';
  }
  if (upper.includes('BÓNG')) {
    return 'balls';
  }
  return 'accessories';
}

function buildSpecs(category, name) {
  if (category === 'paddles') {
    const mmMatch = name.match(/\b(\d{2}mm)\b/i);
    const thickness = mmMatch ? `Độ dày: ${mmMatch[1]} · ` : '';
    return `${thickness}Mặt Carbon chuyên dụng · Lõi Polymer Honeycomb · Chuẩn thi đấu`;
  }
  if (category === 'shoes_bags') {
    return 'Đế bám sân cứng chuyên dụng · Hỗ trợ di chuyển ngang & giảm chấn';
  }
  if (category === 'balls') {
    return 'Chuẩn thi đấu USAPA · Độ nảy ổn định';
  }
  return 'Phụ kiện Pickleball chính hãng chất lượng cao';
}

async function run() {
  const raw = fs.readFileSync(CSV_PATH, 'utf8').replace(/^\uFEFF/, '');
  const rows = parseCSV(raw);

  if (rows.length < 2) {
    throw new Error('File productsA.csv không có dữ liệu hợp lệ.');
  }

  const dataRows = rows.slice(1);
  const seen = new Set();
  const parsedProducts = [];

  for (const cols of dataRows) {
    const [rawName = '', rawPrice = '', rawOriginalPrice = '', rawDiscount = '', rawImg = '', rawLink = ''] = cols;
    const name = rawName.trim();
    if (!name || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());

    const price = parsePrice(rawPrice);
    const orig = parsePrice(rawOriginalPrice);
    const original_price = orig > price ? orig : null;
    const discountPct = original_price ? `-${Math.round(((original_price - price) / original_price) * 100)}%` : '0%';
    const image_url = extractImageUrl(rawImg.trim());
    const brand = detectBrand(name);
    const category = detectCategory(name);
    const specs = buildSpecs(category, name);

    parsedProducts.push({
      name,
      brand,
      category,
      price,
      original_price,
      discountPct,
      image_url,
      product_url: rawLink.trim(),
      specs,
      image_alt: name,
      description: `Sản phẩm ${name} nhập khẩu chính hãng, chất lượng đạt chuẩn thi đấu chuyên nghiệp.`,
    });
  }

  // Format lại file productsA.csv sạch đẹp với link ảnh trực tiếp & cột giảm giá chuẩn
  const cleanHeader = ['TenSanPham', 'ThuongHieu', 'DanhMuc', 'GiaBan', 'GiaGoc', 'GiamGia', 'LinkAnh', 'LinkSanPham'];
  const cleanLines = [
    cleanHeader.join(','),
    ...parsedProducts.map((p) =>
      [
        p.name,
        p.brand,
        p.category,
        p.price,
        p.original_price ?? p.price,
        p.discountPct,
        p.image_url,
        p.product_url,
      ]
        .map(escapeCSV)
        .join(',')
    ),
  ];
  fs.writeFileSync(CSV_PATH, '\uFEFF' + cleanLines.join('\n') + '\n', 'utf8');
  console.log(`✅ Đã format lại file productsA.csv (${parsedProducts.length} sản phẩm).`);

  const pool = mysql.createPool({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'pickleball_db',
  });

  const conn = await pool.getConnection();
  try {
    try {
      await conn.query('ALTER TABLE products ADD COLUMN image_url VARCHAR(500) NULL AFTER image_alt');
    } catch {
      // Đã có cột image_url
    }

    await conn.query('TRUNCATE TABLE products');

    for (const p of parsedProducts) {
      await conn.query(
        `INSERT INTO products (name, brand, category, price, original_price, stock, description, specs, image_alt, image_url, status)
         VALUES (?, ?, ?, ?, ?, 50, ?, ?, ?, ?, 'active')`,
        [p.name, p.brand, p.category, p.price, p.original_price, p.description, p.specs, p.image_alt, p.image_url]
      );
    }

    // Giữ 2 mẫu bóng thi đấu chuẩn USAPA để danh mục Bóng luôn có sản phẩm
    await conn.query(`
      INSERT INTO products (name, brand, category, price, original_price, stock, description, specs, image_alt, image_url, status) VALUES
      ('Hộp 3 Quả Bóng Franklin X-40 Outdoor (USAPA)', 'FRANKLIN', 'balls', 165000.00, 190000.00, 120, 'Bóng thi đấu chính thức ngoài trời với 40 lỗ khoan máy chính xác, độ nảy chuẩn và bền bỉ trong gió.', 'Đường kính 74mm · 40 lỗ chuẩn · Màu vàng Neon', 'Hộp bóng Franklin X-40 thi đấu ngoài trời', 'https://thegioipickleball.com/wp-content/uploads/2026/04/Bong-Franklin-X-40.jpg', 'active'),
      ('Thùng 12 Quả Bóng Dura Fast 40 Outdoor', 'DURA', 'balls', 680000.00, 750000.00, 45, 'Quả bóng tiêu chuẩn tốc độ cao được sử dụng trong các giải đấu chuyên nghiệp PPA Tour.', 'Vỏ đúc liền khối nguyên bản · Tốc độ cao', 'Thùng 12 quả bóng Dura Fast 40 cao cấp', 'https://thegioipickleball.com/wp-content/uploads/2026/04/Dura-Fast-40.jpg', 'active')
    `);

    console.log(`✅ Đã đồng bộ ${parsedProducts.length + 2} sản phẩm vào bảng MySQL products!`);
  } finally {
    conn.release();
    await pool.end();
  }
}

run().catch((err) => {
  console.error('❌ Lỗi import productsA.csv:', err);
  process.exit(1);
});
