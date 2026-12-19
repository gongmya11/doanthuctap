import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const CSV_PATH = path.resolve(__dirname, '../courts.csv');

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

function extractDistrict(name, address) {
  const combined = `${name} ${address}`;
  const match = combined.match(
    /(Quận\s*\d+|TP\.?\s*Thủ Đức|Thủ Đức|Bình Thạnh|Tân Bình|Phú Nhuận|Gò Vấp|Bình Tân|Tân Phú|khu Tân Hưng)/i
  );
  if (!match) return 'TP. HCM';
  const found = match[1].replace(/\s+/g, ' ').trim();
  if (/thủ đức/i.test(found)) return 'TP. Thủ Đức';
  if (/khu tân hưng/i.test(found)) return 'Quận 7';
  return found.charAt(0).toUpperCase() + found.slice(1);
}

function detectCourtType(amenities, description) {
  const text = `${amenities} ${description}`.toLowerCase();
  if (text.includes('trong nhà') || text.includes('mái che') || text.includes('indoor')) {
    return 'Indoor';
  }
  if (text.includes('ngoài trời') || text.includes('outdoor')) {
    return 'Outdoor';
  }
  return 'Indoor';
}

function parseBasePrice(priceRangeText) {
  if (!priceRangeText || /liên hệ/i.test(priceRangeText)) {
    return 150000;
  }
  const match = priceRangeText.match(/(\d{1,3}(?:\.\d{3})+|\d{5,7})/);
  if (match) {
    return Number(match[1].replace(/\./g, ''));
  }
  return 150000;
}

async function importCourts() {
  const raw = fs.readFileSync(CSV_PATH, 'utf8').replace(/^\uFEFF/, '');
  const rows = parseCSV(raw);

  if (rows.length < 2) {
    throw new Error('File courts.csv không có dữ liệu hợp lệ.');
  }

  const header = rows[0].map((h) => h.trim().toLowerCase());
  const isAlready12Cols = header.length >= 12 && header[0] === 'khuvuc' && header[1] === 'tensan';

  const dataRows = rows.slice(1);
  const formattedCourts = dataRows.map((cols) => {
    if (isAlready12Cols) {
      const [
        area = '',
        name = '',
        type = 'Indoor',
        district = '',
        amenities = '',
        description = '',
        address = '',
        scale_hours = 'Đang cập nhật',
        price_range = 'Liên hệ',
        rawBasePrice = '150000',
        note = '',
        image_url = '',
      ] = cols;

      return {
        area: area.trim(),
        name: name.trim(),
        type: type.trim() || 'Indoor',
        district: district.trim() || extractDistrict(name, address),
        address: address.trim(),
        amenities: amenities.trim(),
        description: description.trim(),
        scale_hours: scale_hours.trim() || 'Đang cập nhật',
        price_range: price_range.trim() || 'Liên hệ',
        price_per_hour: Number(String(rawBasePrice).replace(/[^\d]/g, '')) || parseBasePrice(price_range),
        note: note.trim(),
        image_url: image_url.trim(),
        status: 'active',
      };
    }

    const [
      rawArea = '',
      rawName = '',
      rawAmenities = '',
      rawDesc = '',
      rawAddress = '',
      rawScaleHours = '',
      rawPrice = '',
      rawNote = '',
      rawImage = '',
    ] = cols;

    const area = rawArea.replace(/^\d+\.\s*/, '').trim();
    const name = rawName.trim();
    const amenities = rawAmenities.trim();
    const description = rawDesc.trim();
    const address = rawAddress.replace(/^Địa chỉ(\s*đang công bố)?\s*/i, '').trim();
    const scale_hours = rawScaleHours.replace(/^Quy mô\/giờ\s*/i, '').trim() || 'Đang cập nhật';
    const price_range = rawPrice.replace(/^Giá tham khảo\s*/i, '').trim() || 'Liên hệ';
    const note = rawNote.trim();
    const image_url = rawImage.trim();
    const district = extractDistrict(name, address);
    const type = detectCourtType(amenities, description);
    const price_per_hour = parseBasePrice(price_range);

    return {
      area,
      name,
      type,
      district,
      address,
      amenities,
      description,
      scale_hours,
      price_range,
      price_per_hour,
      note,
      image_url,
      status: 'active',
    };
  });

  // Format lại file courts.csv cho sạch đẹp
  const cleanHeader = [
    'KhuVuc',
    'TenSan',
    'LoaiSan',
    'Quan',
    'TienIch',
    'MoTa',
    'DiaChi',
    'QuyMoGio',
    'GiaThamKhao',
    'GiaCoBan',
    'GhiChu',
    'LinkAnh',
  ];
  const cleanCsvLines = [
    cleanHeader.join(','),
    ...formattedCourts.map((c) =>
      [
        c.area,
        c.name,
        c.type,
        c.district,
        c.amenities,
        c.description,
        c.address,
        c.scale_hours,
        c.price_range,
        c.price_per_hour,
        c.note,
        c.image_url,
      ]
        .map(escapeCSV)
        .join(',')
    ),
  ];
  fs.writeFileSync(CSV_PATH, '\uFEFF' + cleanCsvLines.join('\n') + '\n', 'utf8');
  console.log(`✅ Đã format lại file courts.csv (${formattedCourts.length} sân).`);

  const pool = mysql.createPool({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'pickleball_db',
  });

  try {
    // Đảm bảo bảng courts có đủ cột
    await pool.query('ALTER TABLE courts MODIFY COLUMN name VARCHAR(255) NOT NULL');
    const alterCols = [
      'area VARCHAR(150) NULL AFTER district',
      'amenities VARCHAR(255) NULL AFTER area',
      'description TEXT NULL AFTER amenities',
      'scale_hours VARCHAR(150) NULL AFTER description',
      'price_range VARCHAR(100) NULL AFTER scale_hours',
      'note TEXT NULL AFTER price_range',
      'image_url VARCHAR(500) NULL AFTER note',
    ];
    for (const col of alterCols) {
      try {
        await pool.query(`ALTER TABLE courts ADD COLUMN ${col}`);
      } catch (e) {
        // Bỏ qua nếu cột đã tồn tại
      }
    }

    const [existingRows] = await pool.query('SELECT id FROM courts ORDER BY id ASC');

    for (let i = 0; i < formattedCourts.length; i++) {
      const c = formattedCourts[i];
      if (i < existingRows.length) {
        const existingId = existingRows[i].id;
        await pool.query(
          `UPDATE courts
           SET name = ?, type = ?, price_per_hour = ?, status = ?, address = ?, district = ?,
               area = ?, amenities = ?, description = ?, scale_hours = ?, price_range = ?, note = ?, image_url = ?
           WHERE id = ?`,
          [
            c.name,
            c.type,
            c.price_per_hour,
            c.status,
            c.address,
            c.district,
            c.area,
            c.amenities,
            c.description,
            c.scale_hours,
            c.price_range,
            c.note,
            c.image_url,
            existingId,
          ]
        );
      } else {
        await pool.query(
          `INSERT INTO courts
           (name, type, price_per_hour, status, address, district, area, amenities, description, scale_hours, price_range, note, image_url)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            c.name,
            c.type,
            c.price_per_hour,
            c.status,
            c.address,
            c.district,
            c.area,
            c.amenities,
            c.description,
            c.scale_hours,
            c.price_range,
            c.note,
            c.image_url,
          ]
        );
      }
    }

    console.log(`✅ Đã đồng bộ ${formattedCourts.length} sân từ courts.csv vào bảng MySQL courts!`);
  } finally {
    await pool.end();
  }
}

importCourts().catch((err) => {
  console.error('❌ Lỗi import courts.csv:', err);
  process.exit(1);
});
