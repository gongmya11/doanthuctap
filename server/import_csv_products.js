import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
dotenv.config();

const rawCsv = `Vợt Pickleball Sypik Triton 5 Pro Ultimate,Giá sản phẩm: 3.700.000 ₫,https://thegioipickleball.com/wp-content/uploads/2025/10/6-2.jpg
Vợt Pickleball JOOLA Magnus 3S Dual,"Giá khuyến mãi: 
3.650.000 ₫
5.290.000 ₫
Tiết kiệm: 1.640.000 ₫",https://thegioipickleball.com/wp-content/uploads/2025/08/z6915298994099_19f59fb44ea93cf305f293f5b7995eae-1.jpg
Vợt Pickleball JOOLA Perseus 3S Dual,"Giá khuyến mãi: 
3.100.000 ₫
3.650.000 ₫
Tiết kiệm: 550.000 ₫",https://thegioipickleball.com/wp-content/uploads/2025/08/z6915298983964_13f6d36b925b893efc805f2550b4d3f4-1.jpg
Vợt Pickleball JOOLA Hyperion 3S Dual,"Giá khuyến mãi: 
3.100.000 ₫
3.650.000 ₫
Tiết kiệm: 550.000 ₫",https://thegioipickleball.com/wp-content/uploads/2025/08/z6915298991720_93197edb6be50b3c296ad17a56d784f7-1.jpg
Vợt Pickleball JOOLA Scorpeus 3S Dual,"Giá khuyến mãi: 
2.950.000 ₫
5.290.000 ₫
Tiết kiệm: 2.340.000 ₫",https://thegioipickleball.com/wp-content/uploads/2025/08/z6915299000922_07f07f6d3e834043b2bf9997b9e857b2-1.jpg
Vợt Pickleball Joola Tyson Mcguffin Magnus Pro IV – Chính Hãng,"Giá khuyến mãi: 
3.950.000 ₫
4.600.000 ₫
Tiết kiệm: 650.000 ₫",https://thegioipickleball.com/wp-content/uploads/2025/03/joola-tyson-mcguffin-magnus-pro-iv-16mm-7_720x720xcrop.jpg
Giày Pickleball ASICS Solution Speed FF 3 Midnight 1041A438-104,"Giá khuyến mãi: 
2.950.000 ₫
3.400.000 ₫
Tiết kiệm: 450.000 ₫",https://thegioipickleball.com/wp-content/uploads/2025/12/Vot-pickleball-Selkirk-VANGUARD-Pro-Invikta-2.png
Giày Asics GEL-DEDICATE 8 Nữ – Chính Hãng 1042A237-402,"Giá khuyến mãi: 
1.290.000 ₫
1.700.000 ₫
Tiết kiệm: 410.000 ₫",https://thegioipickleball.com/wp-content/uploads/2026/04/GEL-DEDICATE-8-3.jpg
Giày Asics SOLUTION SPEED FF 4 ‘Oasis Green/Light Blue’ 1042A307-300,"Giá khuyến mãi: 
2.450.000 ₫
3.435.000 ₫
Tiết kiệm: 985.000 ₫",https://thegioipickleball.com/wp-content/uploads/2026/10/SOLUTION-SPEED-FF-4.jpg
Giày ASICS GEL-RESOLUTION X Wide White/Dark Aubergine 1041A487-104,"Giá khuyến mãi: 
2.550.000 ₫
3.550.000 ₫
Tiết kiệm: 1.000.000 ₫",https://thegioipickleball.com/wp-content/uploads/2026/09/Asics-GEL-RESOLUTION-X-WhiteDark-Aubergine-1041A481-104-1.jpg
Giày Asics GEL-RESOLUTION X ‘Light Blue/Oasis Green’ 1042A279-402,"Giá khuyến mãi: 
2.450.000 ₫
3.599.000 ₫
Tiết kiệm: 1.149.000 ₫",https://thegioipickleball.com/wp-content/uploads/2026/09/Asics-GEL-RESOLUTION-X-Light-BlueOasis-Green-1042A279-402-2.jpg
Giày Asics GEL-RESOLUTION X ‘Soft Oat/Dark Aubergine’ 1042A279-250,"Giá khuyến mãi: 
2.450.000 ₫
3.599.000 ₫
Tiết kiệm: 1.149.000 ₫",https://thegioipickleball.com/wp-content/uploads/2026/09/Asics-GEL-RESOLUTION-X-Soft-Oat-Dark-Aubergine-1042A279-250-1.jpg
Giày Asics COURT FF 3 ‘Soft Oat/Dusty Mauve’ 1042A220-250,"Giá khuyến mãi: 
2.750.000 ₫
4.199.000 ₫
Tiết kiệm: 1.449.000 ₫",https://thegioipickleball.com/wp-content/uploads/2026/09/Asics-COURT-FF-3-Soft-Oat-Dusty-Mauve-1042A220-250.jpg
Giày Asics GEL-RESOLUTION X ‘Night Sky/Illuminate Mint’ 1041A481-404,"Giá khuyến mãi: 
2.750.000 ₫
3.550.000 ₫
Tiết kiệm: 800.000 ₫",https://thegioipickleball.com/wp-content/uploads/2026/09/Asics-GEL-RESOLUTION-X-Night-SkyIlluminate-Mint-1041A481-404-1.jpg
Giày ASICS GEL-RESOLUTION X White/Dark Aubergine 1041A481-104,"Giá khuyến mãi: 
2.550.000 ₫
3.550.000 ₫
Tiết kiệm: 1.000.000 ₫",https://thegioipickleball.com/wp-content/uploads/2026/09/Asics-GEL-RESOLUTION-X-WhiteDark-Aubergine-1041A481-104-1.jpg
Giày Asics COURT FF 3 ‘White/Foggy Teal’ 1041A370-107,"Giá khuyến mãi: 
2.850.000 ₫
4.100.000 ₫
Tiết kiệm: 1.250.000 ₫",https://thegioipickleball.com/wp-content/uploads/2026/09/Giay-Asics-COURT-FF-3-White-Foggy-Teal-1041A370-107-2.jpg
Giày tennis pickleball ASICS GEL-RESOLUTION X Nữ – 1042A279-105,"Giá khuyến mãi: 
2.195.000 ₫
3.060.000 ₫
Tiết kiệm: 865.000 ₫",https://thegioipickleball.com/wp-content/uploads/2026/05/Web-The-Gioi-Cau-Long-21.jpg
Giày Pickleball COURT FF 3 White/Black – 1041A370-100,"Giá khuyến mãi: 
2.850.000 ₫
3.750.000 ₫
Tiết kiệm: 900.000 ₫",https://thegioipickleball.com/wp-content/uploads/2026/05/FF31041A370-100.jpg
Vợt Pickleball Kamito Alpha X Champion Series Hanoi Crown,Giá sản phẩm: 3.700.000 ₫,https://thegioipickleball.com/wp-content/uploads/2026/05/Vot-Pickleball-Alpha-X-Champion-Series-Hanoi-Crown.jpg
Vợt Pickleball Balbon Air Power – Chính Hãng,"Giá khuyến mãi: 
1.750.000 ₫
2.300.000 ₫
Tiết kiệm: 550.000 ₫",https://thegioipickleball.com/wp-content/uploads/2026/04/Web-The-Gioi-Cau-Long-3.jpg
Vợt Pickleball Joola Pro V/Gen 5 Perseus Simone Jardim Breeze Blue 16mm,"Giá khuyến mãi: 
5.750.000 ₫
7.890.000 ₫
Tiết kiệm: 2.140.000 ₫",https://thegioipickleball.com/wp-content/uploads/2026/03/San-pham-Pickleball-chinh-hang-20.png
Vợt Pickleball Joola Pro V/Gen 5 Graf Steffi Graf Seaside Green 16mm,"Giá khuyến mãi: 
5.750.000 ₫
7.890.000 ₫
Tiết kiệm: 2.140.000 ₫",https://thegioipickleball.com/wp-content/uploads/2026/03/San-pham-Pickleball-chinh-hang-15.png
Vợt Pickleball Joola Pro V/Gen 5 Kosmos Surge Green,"Giá khuyến mãi: 
5.750.000 ₫
7.890.000 ₫
Tiết kiệm: 2.140.000 ₫",https://thegioipickleball.com/wp-content/uploads/2026/03/San-pham-Pickleball-chinh-hang-5.png
Vợt Pickleball Balbon Nexus Max – Chính Hãng,"Giá khuyến mãi: 
1.990.000 ₫
2.500.000 ₫
Tiết kiệm: 510.000 ₫",https://thegioipickleball.com/wp-content/uploads/2026/08/Vot-Pickleball-Balbon-Nexus-Max-2.jpg
Vợt Pickleball Kamito Radiant,Giá sản phẩm: 350.000 ₫,https://thegioipickleball.com/wp-content/uploads/2026/07/Vot-Pickleball-Kamito-Radiant.jpg
Vợt Pickleball Leopard Wave X Pro,"Giá khuyến mãi: 
1.700.000 ₫
1.950.000 ₫
Tiết kiệm: 250.000 ₫",https://thegioipickleball.com/wp-content/uploads/2026/07/VP-LEOPARD-WAVEX-PRO-2.jpg
Vợt Pickleball Sypik Triton 5 Pro Ultimate New Color,"Giá khuyến mãi: 
3.700.000 ₫
4.300.000 ₫
Tiết kiệm: 600.000 ₫",https://thegioipickleball.com/wp-content/uploads/2026/07/SYPIK-TRITON-5-PRO-ULTIMATE-5.jpg
Vợt Pickleball Leopard Wave X Chính Hãng 2026,"Giá khuyến mãi: 
1.700.000 ₫
2.350.000 ₫
Tiết kiệm: 650.000 ₫",https://thegioipickleball.com/wp-content/uploads/2026/04/Web-The-Gioi-Cau-Long-8.jpg
Vợt Pickleball Prova Ultimate Pro 2026 – Chính Hãng,"Giá khuyến mãi: 
950.000 ₫
1.190.000 ₫
Tiết kiệm: 240.000 ₫",https://thegioipickleball.com/wp-content/uploads/2026/04/Web-The-Gioi-Cau-Long-6.jpg
Vợt Pickleball HighPicks Xprime – Chính Hãng,"Giá khuyến mãi: 
1.750.000 ₫
2.200.000 ₫
Tiết kiệm: 450.000 ₫",https://thegioipickleball.com/wp-content/uploads/2026/04/HighPickss-Xprime-1.jpg
Chai xịt vệ sinh mặt vợt PICKLEBALL HASO PRO 100ML,"Giá khuyến mãi: 
115.000 ₫
150.000 ₫
Tiết kiệm: 35.000 ₫",https://thegioipickleball.com/wp-content/uploads/2026/04/Chai-xit-ve-sinh-vot-Pickleball-Haso-Pro.png
Chai vệ sinh mặt vợt Pickleball – PIKLE FOAMING CLEANER,"Giá khuyến mãi: 
135.000 ₫
199.000 ₫
Tiết kiệm: 64.000 ₫",https://thegioipickleball.com/wp-content/uploads/2025/10/20260121_1UaAkVE8CN.png
Vòng Tay CHRIO Titan D-Series Exceed 18,"Giá khuyến mãi: 
6.600.000 ₫
7.800.000 ₫
Tiết kiệm: 1.200.000 ₫",https://thegioipickleball.com/wp-content/uploads/2025/08/7_000000000037-1.jpg
Vòng năng lượng Yonex V4 Neo Plus YOX00024 chính hãng,Giá sản phẩm: 3.900.000 ₫,https://thegioipickleball.com/wp-content/uploads/2025/08/Vong-co-NL.2-scaled-1.jpg
Túi bảo vệ mặt Vợt Pickleball Legendtek – Sự Bảo Vệ Hoàn Hảo Cho Vợt Của Bạn,Liên hệ,https://thegioipickleball.com/wp-content/uploads/2025/01/bao-vot.jpg
"Bó đầu gối McDavid M4193 – Hỗ trợ chuyên nghiệp, nhập khẩu chính hãng từ Nhật Bản",580.000 ₫,https://thegioipickleball.com/wp-content/uploads/2024/11/bo-dau-goi-mcdavid-m4193-2.jpg
"Bó mắt cá chân McDavid M437L – Hỗ trợ tối ưu, nhập khẩu chính hãng từ Nhật Bản",Giá sản phẩm: 580.000 ₫,https://thegioipickleball.com/wp-content/uploads/2024/11/bo-mat-ca-chan-mcdavid-M437L-2.jpg
"Bó đầu gối McDavid M4201 – Bảo vệ tối đa, nhập khẩu chính hãng từ Nhật Bản",1.000.000 ₫,https://thegioipickleball.com/wp-content/uploads/2024/11/bo-dau-goi-mcDavid-M4201-4.jpg
Vợt Pickleball Highpicks X Pro 2.0,"Giá khuyến mãi: 
2.150.000 ₫
2.500.000 ₫
Tiết kiệm: 350.000 ₫",https://thegioipickleball.com/wp-content/uploads/2025/09/1-20250607134250-pi11c.jpg
Giày Asics Court FF 3 Grey Blue/White 1041A370-404 Chính Hãng,"Giá khuyến mãi: 
2.850.000 ₫
3.750.000 ₫
Tiết kiệm: 900.000 ₫",https://thegioipickleball.com/wp-content/uploads/2026/04/Web-The-Gioi-Cau-Long-1.jpg
Giày Asics GEL-RESOLUTION X ‘BlackAurora Green’ 1041A481-003,"Giá khuyến mãi: 
2.450.000 ₫
3.060.000 ₫
Tiết kiệm: 610.000 ₫",https://thegioipickleball.com/wp-content/uploads/2026/04/Giay-Asics-GEL-RESOLUTION-X-‘BlackAurora-Green-1041A481-003-1.jpeg
Vợt Pickleball Joola Pro V/Gen 5 Perseus Ben Johns Blaze Red,"Giá khuyến mãi: 
5.750.000 ₫
7.890.000 ₫
Tiết kiệm: 2.140.000 ₫",https://thegioipickleball.com/wp-content/uploads/2026/03/San-pham-Pickleball-chinh-hang.png`;

function parseProducts(csvText) {
  const lines = csvText.split('\n');
  const products = [];
  const seenNames = new Set();

  let currentBlock = '';
  let inQuotes = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!currentBlock) {
      currentBlock = line;
    } else {
      currentBlock += '\n' + line;
    }

    // Check count of unescaped quotes
    const quoteCount = (currentBlock.match(/"/g) || []).length;
    if (quoteCount % 2 === 0) {
      // Complete record
      processRecord(currentBlock);
      currentBlock = '';
    }
  }

  function processRecord(recordStr) {
    if (!recordStr.trim()) return;
    
    // Split by comma taking quotes into account
    const parts = [];
    let cur = '';
    let quote = false;
    for (let c = 0; c < recordStr.length; c++) {
      const char = recordStr[c];
      if (char === '"') {
        quote = !quote;
      } else if (char === ',' && !quote) {
        parts.push(cur.trim());
        cur = '';
      } else {
        cur += char;
      }
    }
    parts.push(cur.trim());

    if (parts.length < 3) return;

    let rawName = parts[0].replace(/^"|"$/g, '').trim();
    let rawPrice = parts[1].replace(/^"|"$/g, '').trim();
    let rawImg = parts[2].replace(/^"|"$/g, '').trim();

    if (seenNames.has(rawName)) return;
    seenNames.add(rawName);

    // Extract numbers from price string
    const numbers = [];
    const matches = rawPrice.match(/([0-9]{1,3}(?:\.[0-9]{3})+)/g);
    if (matches) {
      for (const m of matches) {
        const val = parseInt(m.replace(/\./g, ''), 10);
        if (!isNaN(val) && val > 0 && !numbers.includes(val)) {
          numbers.push(val);
        }
      }
    }

    let price = 0;
    let originalPrice = null;

    if (numbers.length === 1) {
      price = numbers[0];
    } else if (numbers.length >= 2) {
      // Promo price format: first is promo, second is original, third is discount
      price = Math.min(numbers[0], numbers[1]);
      originalPrice = Math.max(numbers[0], numbers[1]);
    } else {
      price = 250000; // fallback if "Liên hệ"
    }

    // Detect Brand
    let brand = 'PICKLEBALL';
    const upperName = rawName.toUpperCase();
    if (upperName.includes('JOOLA')) brand = 'JOOLA';
    else if (upperName.includes('ASICS')) brand = 'ASICS';
    else if (upperName.includes('SYPIK')) brand = 'SYPIK';
    else if (upperName.includes('KAMITO')) brand = 'KAMITO';
    else if (upperName.includes('BALBON')) brand = 'BALBON';
    else if (upperName.includes('LEOPARD')) brand = 'LEOPARD';
    else if (upperName.includes('PROVA')) brand = 'PROVA';
    else if (upperName.includes('HIGHPICKS')) brand = 'HIGHPICKS';
    else if (upperName.includes('MCDAVID')) brand = 'MCDAVID';
    else if (upperName.includes('CHRIO')) brand = 'CHRIO';
    else if (upperName.includes('YONEX')) brand = 'YONEX';
    else if (upperName.includes('SELKIRK')) brand = 'SELKIRK';
    else if (upperName.includes('FRANKLIN')) brand = 'FRANKLIN';
    else if (upperName.includes('HASO')) brand = 'HASO';

    // Detect Category
    let category = 'accessories';
    if (upperName.startsWith('VỢT') || upperName.includes('VỢT PICKLEBALL')) {
      category = 'paddles';
    } else if (upperName.startsWith('GIÀY') || upperName.includes('GIÀY TENNIS') || upperName.includes('BALO')) {
      category = 'shoes_bags';
    } else if (upperName.includes('BÓNG')) {
      category = 'balls';
    }

    let specs = '';
    if (category === 'paddles') {
      specs = 'Mặt Carbon chuyên dụng · Lõi Polymer Honeycomb · Chuẩn thi đấu';
    } else if (category === 'shoes_bags') {
      specs = 'Đế cao su chuyên dụng sân cứng · Công nghệ Gel bảo vệ gót';
    } else {
      specs = 'Phụ kiện chính hãng chất lượng cao';
    }

    products.push({
      name: rawName,
      brand,
      category,
      price,
      original_price: originalPrice,
      image_url: rawImg,
      specs,
      image_alt: rawName,
      description: `Sản phẩm ${rawName} nhập khẩu chính hãng, chất lượng đạt chuẩn thi đấu chuyên nghiệp.`
    });
  }

  return products;
}

async function run() {
  const pool = mysql.createPool({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'pickleball_db',
  });

  console.log('Connecting to database...');
  const conn = await pool.getConnection();

  // Add image_url column if not exists
  try {
    await conn.query('ALTER TABLE products ADD COLUMN image_url VARCHAR(500) NULL AFTER image_alt');
    console.log('Added column image_url to products table');
  } catch (err) {
    // Already exists
  }

  const parsed = parseProducts(rawCsv);
  console.log(`Parsed ${parsed.length} unique products from CSV.`);

  // Clear existing products and insert parsed
  await conn.query('TRUNCATE TABLE products');
  
  for (const p of parsed) {
    await conn.query(`
      INSERT INTO products (name, brand, category, price, original_price, stock, description, specs, image_alt, image_url, status)
      VALUES (?, ?, ?, ?, ?, 50, ?, ?, ?, ?, 'active')
    `, [p.name, p.brand, p.category, p.price, p.original_price, p.description, p.specs, p.image_alt, p.image_url]);
  }

  // Also re-add balls category sample so the Balls filter has items
  await conn.query(`
    INSERT INTO products (name, brand, category, price, original_price, stock, description, specs, image_alt, image_url, status) VALUES
    ('Hộp 3 Quả Bóng Franklin X-40 Outdoor (USAPA)', 'FRANKLIN', 'balls', 165000.00, 190000.00, 120, 'Bóng thi đấu chính thức ngoài trời với 40 lỗ khoan máy chính xác, độ nảy chuẩn và bền bỉ trong gió.', 'Đường kính 74mm · 40 lỗ chuẩn · Màu vàng Neon', 'Hộp bóng Franklin X-40 thi đấu ngoài trời', 'https://thegioipickleball.com/wp-content/uploads/2026/04/Bong-Franklin-X-40.jpg', 'active'),
    ('Thùng 12 Quả Bóng Dura Fast 40 Outdoor', 'DURA', 'balls', 680000.00, 750000.00, 45, 'Quả bóng tiêu chuẩn tốc độ cao được sử dụng trong các giải đấu chuyên nghiệp PPA Tour.', 'Vỏ đúc liền khối nguyên bản · Tốc độ cao', 'Thùng 12 quả bóng Dura Fast 40 cao cấp', 'https://thegioipickleball.com/wp-content/uploads/2026/04/Dura-Fast-40.jpg', 'active')
  `);

  console.log('Successfully inserted all products into database!');
  conn.release();
  await pool.end();
}

run().catch(console.error);

