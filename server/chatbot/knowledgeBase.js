/**
 * Knowledge Base & Vietnamese Bilingual Text Normalization
 * Học từ kiến trúc Chatbot Byecap: strip_accents + tokenize_bilingual
 */

export function stripAccents(text) {
  if (!text) return '';
  return String(text)
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function normalizeText(text) {
  return stripAccents(String(text || '').toLowerCase())
    .replace(/[^\w\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function tokenizeBilingual(text) {
  const lower = String(text || '').toLowerCase();
  const rawTokens =
    lower.match(/[a-z0-9_àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]+/g) || [];
  const expanded = [];
  for (const tok of rawTokens) {
    if (tok.length < 2) continue;
    expanded.push(tok);
    const unacc = stripAccents(tok);
    if (unacc !== tok && unacc.length >= 2) {
      expanded.push(unacc);
    }
  }
  return expanded;
}

export const PICKLEBALL_FAQ_DOCS = [
  {
    id: 'faq_paddle_thickness',
    title: 'So sánh vợt 14mm và 16mm',
    tags: 'vot 14mm 16mm chon vot nguoi moi do day control power spin',
    content:
      'Vợt **16mm** cho khả năng **kiểm soát bóng (Control)**, đỡ bóng êm và điểm ngọt rộng — rất phù hợp cho người mới chơi hoặc lối đánh bền (dink/reset). Vợt **14mm** nhẹ và bật bóng nhanh hơn, tối ưu **lực đánh (Power)** và tốc độ vung vợt cho người thiên về tấn công/drive.',
  },
  {
    id: 'faq_booking_policy',
    title: 'Chính sách đặt sân, giờ vàng và hủy lịch',
    tags: 'dat san gio vang huy lich chinh sach doi lich 17h 21h',
    content:
      'Hệ thống mở đặt lịch **06:00 – 22:00** mỗi ngày (tự động khóa các ca đã qua và chống trùng lịch). Khung **Giờ vàng (17:00 – 21:00)** phụ thu **+20%**. Bạn có thể tự hủy lịch trước giờ thi đấu tại mục **Tài khoản → Lịch đặt sân** (`/account?tab=bookings`).',
  },
  {
    id: 'faq_payment_methods',
    title: 'Phương thức thanh toán & vận chuyển',
    tags: 'thanh toan vietqr vnpay cod ship van chuyen phi ship',
    content:
      'Cửa hàng hỗ trợ 3 phương thức thanh toán: **VietQR** (chuyển khoản quét mã), **VNPay** (cổng thanh toán Sandbox) và **COD** (trả tiền khi nhận hàng). Đặt sân hỗ trợ **Trả tại sân** hoặc **Chuyển khoản VietQR** giữ chỗ.',
  },
  {
    id: 'faq_membership_tiers',
    title: 'Hạng thành viên & tích điểm thưởng',
    tags: 'hang thanh vien bronze silver gold platinum diem thuong uu dai giam gia',
    content:
      'Mỗi **10.000₫** chi tiêu hợp lệ (mua hàng hoặc đặt sân) tích lũy **1 điểm thưởng**. 4 cấp hạng: **Bronze** (0₫), **Silver** (từ 2.000.000₫, giảm 3%), **Gold** (từ 7.000.000₫, giảm 5%) và **Platinum** (từ 15.000.000₫, giảm 8%). Xem chi tiết tại `/account`.',
  },
  {
    id: 'faq_pickleball_rules',
    title: 'Luật chơi Pickleball cơ bản',
    tags: 'luat choi pickleball kitchen non volley zone giao bong tinh diem',
    content:
      'Pickleball thi đấu chạm **11 điểm** (cách biệt 2 điểm). Chỉ bên **giao bóng** mới được tính điểm. Giao bóng dưới tay chéo sân và bắt buộc để bóng nảy 1 lần ở mỗi bên (quy tắc 2 lần nảy). Khu vực **Kitchen (Non-Volley Zone)** cách lưới 2,13m không được đứng vô-lê bóng trên không.',
  },
  {
    id: 'faq_outdoor_vs_indoor',
    title: 'Nên chọn sân Indoor hay Outdoor và bóng nào?',
    tags: 'indoor outdoor trong nha ngoai troi bong franklin dura mua nang thoi tiet',
    content:
      'Sân **Indoor (trong nhà / có mái che)** ổn định không bị ảnh hưởng bởi gió hay mưa. Sân **Outdoor (ngoài trời)** thoáng mát nhưng nên xem trước dự báo mưa. Khi đánh ngoài trời, nên chọn bóng **40 lỗ** bền và nặng hơn để chịu gió tốt.',
  },
  {
    id: 'faq_opening_hours',
    title: 'Giờ mở cửa & khu vực hoạt động',
    tags: 'gio mo cua dia chi quan khu vuc tp hcm lien he',
    content:
      'House of Steel Pickleball kết nối **20 cụm sân** khắp TP. HCM (Quận 1, Quận 3, Quận 6, Quận 7, Quận 8, Quận 10, Bình Thạnh, Tân Bình, Phú Nhuận, Gò Vấp, Bình Tân, Tân Phú, TP. Thủ Đức). Khung giờ đặt trực tuyến: **06:00 – 22:00**.',
  },
];

export function searchFaqDocs(query, topK = 2) {
  const qTokens = new Set(tokenizeBilingual(query));
  if (qTokens.size === 0) return [];

  const scored = PICKLEBALL_FAQ_DOCS.map((doc) => {
    const docTokens = tokenizeBilingual(`${doc.title} ${doc.title} ${doc.tags} ${doc.tags} ${doc.content}`);
    let score = 0;
    for (const dt of docTokens) {
      if (qTokens.has(dt)) score += 1;
    }
    return { doc, score };
  })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);

  return scored.map((s) => ({
    id: s.doc.id,
    title: s.doc.title,
    content: s.doc.content,
    score: s.score,
  }));
}
