/**
 * Fast Intent Router & Discriminator-Aware Cache ($0 token)
 * - Fast-Path cho chào hỏi / cảm ơn
 * - Tuyệt đối không cache truy vấn cá nhân / đơn hàng / lịch sân thực tế
 * - Cache câu hỏi public kèm kiểm tra số & tên riêng (discriminator) để không trả nhầm vợt 3tr thành 5tr
 */

import { normalizeText } from './knowledgeBase.js';

const GREETING_EXACT = new Set([
  'hi',
  'hello',
  'hey',
  'xin chao',
  'chao',
  'chao shop',
  'chao ad',
  'chao ban',
  'chao bot',
  'alo',
  'ping',
]);

const THANKS_EXACT = new Set([
  'cam on',
  'thank',
  'thanks',
  'thank you',
  'ok cam on',
  'tuyet voi',
  'ok shop',
]);

const HUMAN_KEYWORDS = [
  'gap nhan vien',
  'nhan vien ho tro',
  'nguoi that',
  'gap admin',
  'live chat',
  'lien he admin',
];

const PERSONAL_KEYWORDS = [
  'steel-',
  'bkg-',
  'don hang',
  'tra don',
  'kiem tra don',
  'don cua toi',
  'lich cua toi',
  'thoi tiet',
  'mua khong',
  'con trong',
  'san trong',
  'hom nay',
  'ngay mai',
  'toi nay',
  'toi mai',
];

const DISCRIMINATOR_WORDS = [
  'joola',
  'selkirk',
  'crbn',
  'asics',
  'yonex',
  'wilson',
  'nike',
  'adidas',
  'babolat',
  'kamito',
  'sypik',
  'franklin',
  'passion',
  'mcdavid',
  'indoor',
  'outdoor',
  '14mm',
  '16mm',
  'giay',
  'balo',
  'tui',
  'bong',
  'vot',
];

const CACHE_TTL_MS = 30 * 60 * 1000;
const MAX_CACHE_ENTRIES = 200;
const cacheStore = new Map();

function extractDiscriminators(text) {
  const norm = normalizeText(text);
  const nums = norm.match(/\b\d+[km]?\b/g) || [];
  const words = DISCRIMINATOR_WORDS.filter((w) => norm.includes(w));
  return [...new Set([...nums, ...words])].sort().join('|');
}

export function routeIntent(message, hasHistory = false) {
  const norm = normalizeText(message);

  if (GREETING_EXACT.has(norm)) {
    return {
      intent: 'greeting_smalltalk',
      cacheable: false,
      fastReply:
        'Xin chào! Tôi là **Steel AI** — trợ lý tìm dụng cụ Pickleball, gợi ý sân kèm thời tiết và tra cứu đơn hàng (`STEEL-XXXXXX`). Bạn đang cần hỗ trợ gì hôm nay?',
      suggestedPrompts: [
        'Tìm vợt JOOLA dưới 5 triệu',
        'Gợi ý sân Indoor Quận 7 tối nay',
        'So sánh vợt 14mm và 16mm',
        'Tra cứu đơn hàng STEEL-',
      ],
    };
  }

  if (THANKS_EXACT.has(norm)) {
    return {
      intent: 'greeting_smalltalk',
      cacheable: false,
      fastReply: 'Rất vui được hỗ trợ bạn! Cần tìm vợt, kiểm tra thời tiết sân hay tra mã đơn hàng thì cứ nhắn mình nhé.',
      suggestedPrompts: [
        'Xem bóng thi đấu ngoài trời',
        'Gợi ý sân Outdoor ngày mai',
      ],
    };
  }

  if (HUMAN_KEYWORDS.some((kw) => norm.includes(kw))) {
    return {
      intent: 'human_escalation',
      cacheable: false,
      fastReply:
        'Bạn có thể gửi thông tin hỗ trợ hoặc liên hệ trực tiếp quản trị viên qua mục **Tài khoản** (`/account`). Nếu cần kiểm tra tiến độ đơn hàng ngay, bạn nhập mã `STEEL-XXXXXX` để mình tra trực tiếp trong hệ thống nhé!',
      suggestedPrompts: [
        'Chính sách đặt sân & hủy lịch',
        'Tìm vợt cho người mới chơi',
      ],
    };
  }

  if (PERSONAL_KEYWORDS.some((kw) => norm.includes(kw))) {
    return { intent: 'personal_transactional', cacheable: false };
  }

  const isContextFollowUp =
    hasHistory &&
    norm.split(' ').length <= 5 &&
    ['con ', 'vay con', 'loai khac', 'no ', 'cay do', 'mau do'].some((w) => norm.includes(w));

  return {
    intent: 'public_knowledge_or_sales',
    cacheable: !isContextFollowUp,
  };
}

function makeCacheKey(message) {
  return `${normalizeText(message)}::${extractDiscriminators(message)}`;
}

export function lookupCache(message) {
  const key = makeCacheKey(message);
  const entry = cacheStore.get(key);
  if (!entry) return null;
  if (Date.now() - entry.storedAt > CACHE_TTL_MS) {
    cacheStore.delete(key);
    return null;
  }
  return entry.payload;
}

export function storeCache(message, payload) {
  if (cacheStore.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = cacheStore.keys().next().value;
    if (oldestKey) cacheStore.delete(oldestKey);
  }
  cacheStore.set(makeCacheKey(message), {
    storedAt: Date.now(),
    payload,
  });
}
