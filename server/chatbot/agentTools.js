/**
 * Trusted Agent Tools (truy vấn dữ liệu thật từ MySQL pickleball_db + Open-Meteo Weather)
 * Nguyên tắc từ Chatbot Byecap:
 * - AI không tự bịa giá, mã đơn hay trạng thái sân.
 * - Mọi Card (product_cards, court_cards, order_card) đều do Server truy vấn DB gắn vào response.
 */

import { pool } from '../db.js';
import { searchFaqDocs, stripAccents } from './knowledgeBase.js';
import { addDaysIso, getHourlyWeather, getTodayVnIso } from './weatherService.js';

export const GEMINI_TOOLS_DECLARATIONS = [
  {
    functionDeclarations: [
      {
        name: 'search_products',
        description:
          'Tìm kiếm sản phẩm dụng cụ Pickleball thật trong CSDL (vợt, giày, balo/túi, bóng, phụ kiện).',
        parameters: {
          type: 'OBJECT',
          properties: {
            keyword: {
              type: 'STRING',
              description:
                'Từ khóa tên dòng sản phẩm hoặc thông số cụ thể (VD: Perseus, Hyperion, 16mm, Asics). KHÔNG điền từ chung chung như "vợt", "giày", "phụ kiện" vào đây — hãy dùng tham số category.',
            },
            category: {
              type: 'STRING',
              description:
                'Loại sản phẩm (ưu tiên điền đúng loại): paddles (vợt), shoes_bags (giày), bags (túi/balo), balls (bóng), accessories (phụ kiện). Nếu khách hỏi tìm/tư vấn vợt -> bắt buộc chọn paddles.',
            },
            brand: { type: 'STRING', description: 'Tên hãng (VD: JOOLA, ASICS, PASSION, SELKIRK, FRANKLIN).' },
            maxPrice: { type: 'NUMBER', description: 'Giá tối đa (VND).' },
            minPrice: { type: 'NUMBER', description: 'Giá tối thiểu (VND).' },
            playStyle: {
              type: 'STRING',
              description: 'Lối chơi hoặc ưu tiên: control (kiểm soát/êm tay), power (tấn công/lực mạnh), all_around (toàn diện).',
            },
            skillLevel: {
              type: 'STRING',
              description: 'Trình độ người chơi: newbie (mới chơi), intermediate (trung bình), pro (chuyên nghiệp).',
            },
            concern: {
              type: 'STRING',
              description: 'Vấn đề gặp phải nếu có, VD: pain_wrist (đau cổ tay/rung tay).',
            },
          },
        },
      },
      {
        name: 'find_courts_and_weather',
        description:
          'Tìm sân Pickleball còn trống theo khu vực/loại sân/ngày/giờ kèm dự báo thời tiết thực tế từ Open-Meteo.',
        parameters: {
          type: 'OBJECT',
          properties: {
            date: { type: 'STRING', description: 'Ngày YYYY-MM-DD. Mặc định hôm nay.' },
            startTime: { type: 'STRING', description: 'Giờ bắt đầu dạng HH:00 (VD: 18:00, 19:00).' },
            district: { type: 'STRING', description: 'Quận/khu vực (VD: Quận 7, Quận 1, Bình Thạnh, TP. Thủ Đức).' },
            type: { type: 'STRING', description: 'Indoor hoặc Outdoor.' },
          },
        },
      },
      {
        name: 'check_order_status',
        description: 'Tra cứu trạng thái và chi tiết đơn hàng theo mã STEEL-XXXXXX.',
        parameters: {
          type: 'OBJECT',
          properties: {
            orderCode: { type: 'STRING', description: 'Mã đơn hàng dạng STEEL-123456.' },
          },
          required: ['orderCode'],
        },
      },
      {
        name: 'search_pickleball_faq',
        description: 'Tra cứu kiến thức Pickleball, so sánh 14mm vs 16mm, chính sách đặt sân, hạng thành viên.',
        parameters: {
          type: 'OBJECT',
          properties: {
            query: { type: 'STRING', description: 'Câu hỏi FAQ cần tra.' },
          },
          required: ['query'],
        },
      },
    ],
  },
];

export function extractOrderCode(text) {
  const m = String(text || '').match(/\b(STEEL-\d{4,8})\b/i);
  return m ? m[1].toUpperCase() : null;
}

export async function searchProductsTool(args = {}, userContext = {}) {
  let { keyword, category, brand, maxPrice, minPrice, playStyle, skillLevel, concern } = args;
  const effectiveSkill = skillLevel || userContext?.skillLevel || null;

  // Chuẩn hóa keyword chung chung (VD: "vợt", "giày", "phụ kiện") -> tự map sang category và bỏ keyword
  const kwNorm = stripAccents(String(keyword || '').trim().toLowerCase());
  const genericKwCategoryMap = {
    vot: 'paddles',
    'mat vot': 'paddles',
    paddle: 'paddles',
    paddles: 'paddles',
    giay: 'shoes_bags',
    shoe: 'shoes_bags',
    shoes: 'shoes_bags',
    tui: 'bags',
    balo: 'bags',
    bag: 'bags',
    bong: 'balls',
    banh: 'balls',
    ball: 'balls',
    'phu kien': 'accessories',
    accessories: 'accessories',
  };
  if (kwNorm && genericKwCategoryMap[kwNorm]) {
    if (!category) category = genericKwCategoryMap[kwNorm];
    keyword = null;
  }

  // Nếu khách hỏi theo lối chơi/đau cổ tay/trình độ mà không nêu rõ category -> mặc định tìm vợt (paddles)
  if (!category && (playStyle || concern || skillLevel)) {
    category = 'paddles';
  }

  let sql = "SELECT id, name, brand, category, price, original_price, stock, specs, description, image_url, image_alt FROM products WHERE status = 'active'";
  const params = [];

  if (category && ['paddles', 'shoes_bags', 'bags', 'balls', 'accessories'].includes(category)) {
    sql += ' AND category = ?';
    params.push(category);
  }
  if (brand) {
    sql += ' AND UPPER(brand) = ?';
    params.push(String(brand).trim().toUpperCase());
  }
  if (maxPrice !== undefined && Number(maxPrice) > 0) {
    sql += ' AND price > 0 AND price <= ?';
    params.push(Number(maxPrice));
  }
  if (minPrice !== undefined && Number(minPrice) >= 0) {
    sql += ' AND price >= ?';
    params.push(Number(minPrice));
  }
  if (keyword && String(keyword).trim()) {
    const kw = `%${String(keyword).trim()}%`;
    sql += ' AND (name LIKE ? OR brand LIKE ? OR specs LIKE ? OR description LIKE ?)';
    params.push(kw, kw, kw, kw);
  }

  // Ưu tiên thứ tự: còn hàng có giá -> đúng thứ tự danh mục (vợt => giày => túi => bóng => phụ kiện) -> giá phù hợp ngân sách
  sql += ` ORDER BY
    (CASE WHEN price > 0 AND stock > 0 THEN 0 WHEN price > 0 THEN 1 ELSE 2 END) ASC,
    FIELD(category, 'paddles', 'shoes_bags', 'bags', 'balls', 'accessories') ASC,
    ${maxPrice ? 'price DESC' : 'price ASC'}
    LIMIT 24`;

  const [rows] = await pool.query(sql, params);
  const categoryPriorityBonus = {
    paddles: 6,
    shoes_bags: 3,
    bags: 1,
    balls: 0,
    accessories: category === 'accessories' ? 4 : -6,
  };

  const scored = rows.map((p) => {
    const price = Number(p.price);
    const stock = Number(p.stock) || 0;
    const textBlob = stripAccents(`${p.name || ''} ${p.specs || ''} ${p.description || ''}`.toLowerCase());

    let score = 78 + (categoryPriorityBonus[p.category] ?? 0);
    const reasons = [];

    if (price > 0 && stock > 0) {
      score += 4;
    } else if (stock <= 0) {
      score -= 10;
    }

    if (maxPrice && price > 0 && price <= Number(maxPrice)) {
      score += price >= Number(maxPrice) * 0.35 ? 6 : 3;
      reasons.push('Vừa ngân sách');
    }

    const is16mm = textBlob.includes('16mm') || textBlob.includes('16 mm');
    const is14mm = textBlob.includes('14mm') || textBlob.includes('14 mm');
    const prefersControl =
      playStyle === 'control' ||
      concern === 'pain_wrist' ||
      effectiveSkill === 'newbie';
    const prefersPower = playStyle === 'power' || effectiveSkill === 'pro';

    if (prefersControl) {
      if (is16mm) {
        score += 9;
        reasons.push(concern === 'pain_wrist' ? 'Lõi 16mm giảm rung, đỡ đau cổ tay' : 'Lõi 16mm dễ kiểm soát cho người mới');
      } else if (is14mm) {
        score -= 4;
        reasons.push('Lõi 14mm thiên về lực đánh');
      }
    } else if (prefersPower) {
      if (is14mm) {
        score += 9;
        reasons.push('Lõi 14mm trợ lực mạnh, phản xạ nhanh');
      } else if (is16mm) {
        score += 3;
        reasons.push('Lõi 16mm ổn định khi đánh tốc độ cao');
      }
    } else if (is16mm) {
      score += 4;
      reasons.push('Lõi 16mm cân bằng công thủ');
    } else if (is14mm) {
      score += 4;
      reasons.push('Lõi 14mm linh hoạt, trợ lực tốt');
    }

    if (brand && String(p.brand || '').toUpperCase() === String(brand).trim().toUpperCase()) {
      score += 3;
    }

    if (reasons.length === 0) {
      if (p.specs) {
        reasons.push(String(p.specs).slice(0, 65));
      } else if (stock > 0) {
        reasons.push('Chính hãng, sẵn hàng giao ngay');
      }
    }

    const matchScore = Math.max(72, Math.min(98, score));
    return {
      ...p,
      price,
      stock,
      original_price: p.original_price ? Number(p.original_price) : null,
      match_score: matchScore,
      reason: reasons.slice(0, 2).join(' · '),
    };
  });

  scored.sort((a, b) => {
    const aBuyable = a.price > 0 && a.stock > 0 ? 1 : 0;
    const bBuyable = b.price > 0 && b.stock > 0 ? 1 : 0;
    if (aBuyable !== bBuyable) return bBuyable - aBuyable;
    return b.match_score - a.match_score;
  });

  return scored.slice(0, 4);
}

export async function findCourtsAndWeatherTool(args = {}) {
  const today = getTodayVnIso();
  const targetDate = args.date && /^\d{4}-\d{2}-\d{2}$/.test(args.date) ? args.date : today;
  const startTime =
    args.startTime && /^\d{1,2}:\d{2}/.test(args.startTime)
      ? `${String(parseInt(args.startTime.split(':')[0], 10)).padStart(2, '0')}:00`
      : '18:00';
  const startHourInt = parseInt(startTime.split(':')[0], 10);
  const endTimeSql = `${String(Math.min(22, startHourInt + 1)).padStart(2, '0')}:00:00`;
  const startTimeSql = `${startTime}:00`;

  let sql = "SELECT id, name, type, price_per_hour, status, address, district, amenities, image_url FROM courts WHERE status = 'active'";
  const params = [];

  if (args.type && ['indoor', 'outdoor'].includes(String(args.type).toLowerCase())) {
    sql += ' AND LOWER(type) = ?';
    params.push(String(args.type).toLowerCase());
  }
  if (args.district && String(args.district).trim()) {
    sql += ' AND (district LIKE ? OR name LIKE ? OR address LIKE ?)';
    const d = `%${String(args.district).trim()}%`;
    params.push(d, d, d);
  }

  sql += ' ORDER BY id ASC LIMIT 6';
  let [courts] = await pool.query(sql, params);

  // Nếu lọc quận quá chặt không có sân -> fallback về danh sách sân theo loại
  if (courts.length === 0 && args.district) {
    let fallbackSql = "SELECT id, name, type, price_per_hour, status, address, district, amenities, image_url FROM courts WHERE status = 'active'";
    const fallbackParams = [];
    if (args.type && ['indoor', 'outdoor'].includes(String(args.type).toLowerCase())) {
      fallbackSql += ' AND LOWER(type) = ?';
      fallbackParams.push(String(args.type).toLowerCase());
    }
    fallbackSql += ' ORDER BY id ASC LIMIT 4';
    [courts] = await pool.query(fallbackSql, fallbackParams);
  }

  // Check booking conflicts for targetDate + startTime
  const [bookedRows] = await pool.query(
    `SELECT DISTINCT court_id FROM bookings
     WHERE booking_date = ?
       AND status != 'cancelled'
       AND start_time < ?
       AND end_time > ?`,
    [targetDate, endTimeSql, startTimeSql]
  );
  const bookedIds = new Set(bookedRows.map((r) => r.court_id));

  // Fetch weather once per unique district (parallel)
  const uniqueDistricts = [...new Set(courts.map((c) => c.district || 'TP. HCM'))];
  const weatherEntries = await Promise.all(
    uniqueDistricts.map(async (dist) => [dist, await getHourlyWeather({ date: targetDate, district: dist })])
  );
  const weatherByDistrict = Object.fromEntries(weatherEntries);

  const cards = courts.slice(0, 4).map((c) => {
    const wData = weatherByDistrict[c.district || 'TP. HCM'];
    const hourWeather = wData?.by_hour?.[startTime] || null;
    return {
      id: c.id,
      name: c.name,
      type: c.type,
      price_per_hour: Number(c.price_per_hour),
      address: c.address,
      district: c.district,
      amenities: c.amenities,
      image_url: c.image_url,
      date: targetDate,
      time_slot: `${startTime} – ${endTimeSql.slice(0, 5)}`,
      is_available: !bookedIds.has(c.id),
      weather: hourWeather,
    };
  });

  // Nếu có sân Outdoor đang mưa -> gợi ý thêm 1 sân Indoor trống
  const hasRainyOutdoor = cards.some(
    (c) => String(c.type).toLowerCase() === 'outdoor' && c.weather?.is_rainy
  );
  let indoorSuggestion = null;
  if (hasRainyOutdoor) {
    const [indoorRows] = await pool.query(
      "SELECT id, name, type, price_per_hour, district, address, amenities, image_url FROM courts WHERE status = 'active' AND LOWER(type) = 'indoor' ORDER BY id ASC LIMIT 4"
    );
    const picked = indoorRows.find((r) => !bookedIds.has(r.id)) || indoorRows[0] || null;
    if (picked) {
      let wData = weatherByDistrict[picked.district || 'TP. HCM'];
      if (!wData) {
        wData = await getHourlyWeather({ date: targetDate, district: picked.district || 'TP. HCM' });
      }
      indoorSuggestion = {
        ...picked,
        price_per_hour: Number(picked.price_per_hour),
        date: targetDate,
        time_slot: `${startTime} – ${endTimeSql.slice(0, 5)}`,
        is_available: !bookedIds.has(picked.id),
        weather: wData?.by_hour?.[startTime] || null,
      };
    }
  }

  return {
    date: targetDate,
    start_time: startTime,
    courts: cards,
    has_rainy_outdoor: hasRainyOutdoor,
    indoor_suggestion: indoorSuggestion,
  };
}

export async function checkOrderStatusTool(args = {}) {
  const code = String(args.orderCode || extractOrderCode(args.orderCode || '') || '')
    .trim()
    .toUpperCase();
  if (!code) return null;

  const [orders] = await pool.query(
    'SELECT id, order_code, customer_name, payment_method, subtotal, shipping_fee, total_amount, status, created_at FROM orders WHERE order_code = ? LIMIT 1',
    [code]
  );
  if (orders.length === 0) {
    return { found: false, order_code: code };
  }

  const order = orders[0];
  const [items] = await pool.query(
    'SELECT product_name, quantity, price, total_price FROM order_items WHERE order_id = ? ORDER BY id ASC',
    [order.id]
  );

  return {
    found: true,
    order_code: order.order_code,
    customer_name: order.customer_name,
    payment_method: order.payment_method,
    subtotal: Number(order.subtotal),
    shipping_fee: Number(order.shipping_fee),
    total_amount: Number(order.total_amount),
    status: order.status,
    created_at: order.created_at,
    items: items.map((i) => ({
      ...i,
      price: Number(i.price),
      total_price: Number(i.total_price),
    })),
  };
}

export async function executeToolByName(name, args, ctx) {
  ctx.toolsCalled.push(name);
  if (name === 'search_products') {
    const products = await searchProductsTool(args, ctx.userContext);
    ctx.productCards = products;
    return { count: products.length, products };
  }
  if (name === 'find_courts_and_weather') {
    const result = await findCourtsAndWeatherTool(args);
    ctx.courtCards = result.courts;
    ctx.indoorSuggestion = result.indoor_suggestion || null;
    return result;
  }
  if (name === 'check_order_status') {
    const order = await checkOrderStatusTool(args);
    ctx.orderCard = order;
    return order || { found: false };
  }
  if (name === 'search_pickleball_faq') {
    const docs = searchFaqDocs(args?.query || '');
    return { docs };
  }
  return { error: `Unknown tool: ${name}` };
}

/**
 * Helper phân tích ngày/giờ/quận/hãng từ câu tiếng Việt cho chế độ Local Smart Fallback
 */
export function parseNaturalQueryFilters(message) {
  const raw = String(message || '');
  const lower = raw.toLowerCase();
  const norm = stripAccents(lower);

  // Order code
  const orderCode = extractOrderCode(raw);

  // Date
  const today = getTodayVnIso();
  let date = today;
  if (norm.includes('ngay mai') || norm.includes('toi mai') || norm.includes('sang mai') || /\bmai\b/.test(norm)) {
    date = addDaysIso(today, 1);
  } else if (norm.includes('ngay kia')) {
    date = addDaysIso(today, 2);
  }

  // Time
  let startTime = '18:00';
  const timeMatch = norm.match(/\b(\d{1,2})\s*(?:h|gio|:00|:30)\b/);
  if (timeMatch) {
    const h = Math.min(21, Math.max(6, parseInt(timeMatch[1], 10)));
    startTime = `${String(h).padStart(2, '0')}:00`;
  } else if (norm.includes('sang')) {
    startTime = '08:00';
  } else if (norm.includes('trua')) {
    startTime = '12:00';
  } else if (norm.includes('chieu')) {
    startTime = '16:00';
  } else if (norm.includes('toi')) {
    startTime = '19:00';
  }

  // District
  const districtMap = [
    ['quan 10', 'Quận 10'],
    ['quan 1', 'Quận 1'],
    ['quan 3', 'Quận 3'],
    ['quan 6', 'Quận 6'],
    ['quan 7', 'Quận 7'],
    ['quan 8', 'Quận 8'],
    ['q10', 'Quận 10'],
    ['q1', 'Quận 1'],
    ['q3', 'Quận 3'],
    ['q6', 'Quận 6'],
    ['q7', 'Quận 7'],
    ['q8', 'Quận 8'],
    ['binh thanh', 'Bình Thạnh'],
    ['tan binh', 'Tân Bình'],
    ['phu nhuan', 'Phú Nhuận'],
    ['go vap', 'Gò Vấp'],
    ['binh tan', 'Bình Tân'],
    ['tan phu', 'Tân Phú'],
    ['thu duc', 'TP. Thủ Đức'],
  ];
  let district = null;
  for (const [kw, label] of districtMap) {
    if (norm.includes(kw)) {
      district = label;
      break;
    }
  }

  // Court type
  let courtType = null;
  if (norm.includes('indoor') || norm.includes('trong nha') || norm.includes('mai che')) {
    courtType = 'Indoor';
  } else if (norm.includes('outdoor') || norm.includes('ngoai troi')) {
    courtType = 'Outdoor';
  }

  // Product category
  let category = null;
  if (norm.includes('vot') || norm.includes('paddle') || norm.includes('14mm') || norm.includes('16mm')) {
    category = 'paddles';
  } else if (norm.includes('giay') || norm.includes('shoe')) {
    category = 'shoes_bags';
  } else if (norm.includes('balo') || norm.includes('tui') || norm.includes('bag')) {
    category = 'bags';
  } else if (norm.includes('bong') || norm.includes('banh') || norm.includes('ball')) {
    category = 'balls';
  } else if (norm.includes('phu kien') || norm.includes('cuon can') || norm.includes('quan can') || norm.includes('bang')) {
    category = 'accessories';
  }

  // Brand
  const brands = ['JOOLA', 'ASICS', 'PASSION', 'YONEX', 'WILSON', 'NIKE', 'ADIDAS', 'BABOLAT', 'SELKIRK', 'KAMITO', 'SYPIK', 'MCDAVID', 'FRANKLIN', 'CRBN'];
  const brand = brands.find((b) => norm.includes(b.toLowerCase())) || null;

  // Max price ("dưới 5 triệu", "tầm 3tr", "dưới 500k")
  let maxPrice = null;
  const priceMatchTrieu = norm.match(/(?:duoi|tam|khoang|<=?)\s*(\d+(?:[.,]\d+)?)\s*(?:trieu|tr)\b/);
  const priceMatchK = norm.match(/(?:duoi|tam|khoang|<=?)\s*(\d+)\s*k\b/);
  if (priceMatchTrieu) {
    maxPrice = Math.round(parseFloat(priceMatchTrieu[1].replace(',', '.')) * 1_000_000);
  } else if (priceMatchK) {
    maxPrice = parseInt(priceMatchK[1], 10) * 1000;
  }

  // Keyword extraction (14mm/16mm/model)
  let keyword = null;
  const mmMatch = norm.match(/\b(14mm|16mm|12mm)\b/);
  if (mmMatch) keyword = mmMatch[1];

  // Play style / Skill level / Wrist concern
  let playStyle = null;
  if (
    norm.includes('kiem soat') ||
    norm.includes('em tay') ||
    norm.includes('de danh') ||
    norm.includes('on dinh')
  ) {
    playStyle = 'control';
  } else if (
    norm.includes('tan cong') ||
    norm.includes('luc manh') ||
    norm.includes('dap bong') ||
    norm.includes('power')
  ) {
    playStyle = 'power';
  }

  let skillLevel = null;
  if (norm.includes('moi choi') || norm.includes('nguoi moi') || norm.includes('newbie')) {
    skillLevel = 'newbie';
  } else if (norm.includes('trung binh')) {
    skillLevel = 'intermediate';
  } else if (norm.includes('chuyen nghiep') || norm.includes('nang cao')) {
    skillLevel = 'pro';
  }

  let concern = null;
  if (norm.includes('dau co tay') || norm.includes('rung tay') || norm.includes('moi tay')) {
    concern = 'pain_wrist';
  }

  return {
    orderCode,
    date,
    startTime,
    district,
    courtType,
    category,
    brand,
    maxPrice,
    keyword,
    playStyle,
    skillLevel,
    concern,
  };
}
