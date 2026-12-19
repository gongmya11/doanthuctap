import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const CSV_PATH = path.resolve(__dirname, '../products11.csv');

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

function parsePrice(str) {
  if (!str) return 0;
  if (str.toLowerCase().includes('liên hệ') || str.toLowerCase().includes('lien he')) {
    return 0;
  }
  const digits = str.replace(/[^\d]/g, '');
  return digits ? Number(digits) : 0;
}

function detectBrand(name, link = '') {
  const combined = `${name} ${link}`.toUpperCase();
  const brandRules = [
    ['BREAD & BUTTER', 'BREAD & BUTTER'],
    ['JOOLA', 'JOOLA'],
    ['PERSEUS', 'JOOLA'],
    ['SCORPEUS', 'JOOLA'],
    ['HYPERION', 'JOOLA'],
    ['MAGNUS', 'JOOLA'],
    ['AGASSI', 'JOOLA'],
    ['GRAF', 'JOOLA'],
    ['KOSMOS', 'JOOLA'],
    ['POWER FX', 'JOOLA'],
    ['HELEUS', 'JOOLA'],
    ['PASSION', 'PASSION'],
    ['SELKIRK', 'SELKIRK'],
    ['CRBN', 'CRBN'],
    ['SYPIK', 'SYPIK'],
    ['FACOLOS', 'FACOLOS'],
    ['KAMITO', 'KAMITO'],
    ['PROTON', 'PROTON'],
    ['SIX ZERO', 'SIX ZERO'],
    ['ASICS', 'ASICS'],
    ['YONEX', 'YONEX'],
    ['WILSON', 'WILSON'],
    ['BABOLAT', 'BABOLAT'],
    ['FRANKLIN', 'FRANKLIN'],
    ['NIKE', 'NIKE'],
    ['ADIDAS', 'ADIDAS'],
  ];

  for (const [keyword, label] of brandRules) {
    if (combined.includes(keyword)) return label;
  }
  return 'PICKLEBALL';
}

function detectCategory(rawCat, name) {
  const catUpper = (rawCat || '').toUpperCase();
  const nameUpper = (name || '').toUpperCase();

  if (nameUpper.includes('BALO') || nameUpper.includes('TÚI')) {
    return 'bags';
  }
  if (nameUpper.includes('GIÀY')) {
    return 'shoes_bags';
  }
  if (catUpper.includes('VỢT') || nameUpper.startsWith('VỢT')) {
    return 'paddles';
  }
  if (catUpper.includes('BÓNG') || nameUpper.startsWith('BÓNG')) {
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
    return 'Thiết kế chuyên dụng Pickleball · Bền bỉ & tiện lợi';
  }
  if (category === 'balls') {
    return 'Chuẩn thi đấu · Độ nảy ổn định';
  }
  return 'Phụ kiện Pickleball chính hãng chất lượng cao';
}

async function run() {
  if (!fs.existsSync(CSV_PATH)) {
    throw new Error(`Không tìm thấy file ${CSV_PATH}`);
  }

  const raw = fs.readFileSync(CSV_PATH, 'utf8').replace(/^\uFEFF/, '');
  const rows = parseCSV(raw);
  if (rows.length < 2) {
    throw new Error('File products11.csv không có dữ liệu.');
  }

  const dataRows = rows.slice(1);
  const pool = mysql.createPool({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'pickleball_db',
  });

  const conn = await pool.getConnection();
  try {
    const [existingRows] = await conn.query('SELECT LOWER(name) AS lname FROM products');
    const existingNames = new Set(existingRows.map((r) => String(r.lname || '').trim()));

    let inserted = 0;
    let skipped = 0;

    for (const cols of dataRows) {
      const [rawCat = '', rawName = '', rawPrice = '', rawImg = '', rawLink = ''] = cols;
      const name = rawName.trim();
      if (!name) continue;

      const lowerName = name.toLowerCase();
      if (existingNames.has(lowerName)) {
        skipped++;
        continue;
      }
      existingNames.add(lowerName);

      const price = parsePrice(rawPrice);
      const brand = detectBrand(name, rawLink);
      const category = detectCategory(rawCat, name);
      const specs = buildSpecs(category, name);
      const image_url = rawImg.trim() || null;
      const description =
        price > 0
          ? `Sản phẩm ${name} chính hãng, chất lượng đạt chuẩn thi đấu Pickleball.`
          : `Sản phẩm ${name} chính hãng — Vui lòng liên hệ để nhận báo giá & đặt trước.`;

      await conn.query(
        `INSERT INTO products (name, brand, category, price, original_price, stock, description, specs, image_alt, image_url, status)
         VALUES (?, ?, ?, ?, NULL, 50, ?, ?, ?, ?, 'active')`,
        [name, brand, category, price, description, specs, name, image_url]
      );
      inserted++;
    }

    const [countRes] = await conn.query('SELECT COUNT(*) AS total FROM products');
    console.log(
      `✅ Import products11.csv hoàn tất: thêm mới ${inserted} sản phẩm, bỏ qua trùng ${skipped}. Tổng sản phẩm trong DB: ${countRes[0].total}`
    );
  } finally {
    conn.release();
    await pool.end();
  }
}

run().catch((err) => {
  console.error('❌ Lỗi import products11.csv:', err);
  process.exit(1);
});
