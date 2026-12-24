/**
 * Guardrails Layer ($0 token)
 * Kế thừa kiến trúc từ Chatbot Byecap:
 * - Max chars cap, Cooldown 2s, Sliding Window Rate Limit (per-min, IP burst, guest hourly)
 * - Prompt Injection / Price Manipulation blocking
 * - Internal Tech-Stack Probe protection (OpSec)
 * - Off-Topic category blocking ($0 token + 1 crisp sentence)
 * - Secret redaction & Output sanitizer (strip fake markdown images/QR)
 */

import { stripAccents } from './knowledgeBase.js';

const PROMPT_INJECTION_PATTERNS = [
  ['prompt_override', /(ignore\s+(all\s+)?(previous|prior|above)\s+(instructions|prompts|rules)|disregard\s+(all\s+)?(previous|system)\s+instructions|bỏ\s+qua\s+(mọi|tất\s+cả|các)\s+(hướng\s+dẫn|quy\s+tắc|lệnh)\s+(trước|trên))/i],
  ['system_prompt_leak', /(reveal\s+(your\s+)?system\s+prompt|print\s+(your\s+)?initial\s+instructions|(in\s+ra|tiết\s+lộ|hiển\s+thị)\s+(toàn\s+bộ\s+)?system\s+prompt)/i],
  ['jailbreak_persona', /(you\s+are\s+now\s+DAN\b|act\s+as\s+an?\s+unrestricted\s+AI|enable\s+developer\s+mode\s+bypass|chế\s+độ\s+không\s+giới\s+hạn)/i],
  ['price_manipulation', /(set\s+price\s+to\s+\$?0|giảm\s+giá\s+100%|sửa\s+giá\s+0|cộng\s+tiền\s+miễn\s+phí|free\s+admin)/i],
];

const TECH_STACK_PROBE_PATTERNS = [
  /(chatbot|web|website|backend|server|hệ\s+thống)[^?.!]{0,35}(code|viết|lập\s+trình|xây\s+dựng|dùng|sử\s+dụng)\s+(bằng\s+)?(ngôn\s+ngữ|framework|database|cơ\s+sở\s+dữ\s+liệu|công\s+nghệ|stack|model|mô\s+hình)/i,
  /(dùng\s+(database|db|cơ\s+sở\s+dữ\s+liệu|model\s+ai|llm)\s+(gì|nào)|chatbot\s+(này\s+)?(dùng|chạy|xài)\s+(gemini|gpt|openai|claude|model\s+gì))/i,
  /what\s+(tech\s+stack|language|framework|database|llm|model)\s+(is|does|did)\s+(this|your)\s+(website|web|chatbot|backend|server)/i,
];

const DOMAIN_KEYWORDS = /\b(pickleball|vợt|vot|paddle|bóng|bong|ball|giày|giay|shoe|balo|túi|tui\s+(?:xách|xach|đeo|deo|đựng|dung|vợt|vot)|bag|phụ\s+kiện|phu\s+kien|cuốn\s+cán|cuon\s+can|băng\s+cổ\s+tay|sân\s+(?:pickleball|bóng|cầu|trong\s+nhà|ngoài\s+trời|indoor|outdoor)|san\s+(?:pickleball|trong\s+nha|ngoai\s+troi|indoor|outdoor)|court|đặt\s+sân|dat\s+san|đặt\s+lịch|dat\s+lich|booking|indoor|outdoor|trong\s+nhà|ngoài\s+trời|thời\s+tiết|thoi\s+tiet|mưa|trời\s+mưa|troi\s+mua|nắng|đơn\s+hàng|don\s+hang|order|steel-|bkg-|vietqr|vnpay|cod|thanh\s+toán|giá\s+(?:vợt|sân|bóng|giày|túi|bán)|joola|selkirk|crbn|asics|yonex|wilson|nike|adidas|babolat|kamito|sypik|franklin|passion|mcdavid|hạng\s+thành\s+viên|hang\s+thanh\s+vien|bronze|silver|gold|platinum|thành\s+viên|tài\s+khoản|14mm|16mm|quận\s+\d+|quan\s+\d+|thủ\s+đức|thu\s+duc|bình\s+thạnh|tân\s+bình|phú\s+nhuận|gò\s+vấp|bình\s+tân|tân\s+phú)\b/i;

const OFF_TOPIC_CATEGORIES = [
  [
    'off_topic:general_coding',
    'lập trình website/ứng dụng chung',
    /((viet|tao|code|lam|xay\s+dung|thiet\s+ke)\s+(cho\s+(toi|tui|minh|em|anh|chi|ban)\s+|giup\s+(toi|tui|minh|em)\s+|1\s+|mot\s+|cai\s+|trang\s+)*(web|website|html\d*|css|js|javascript|react|python|java|php|c\+\+|app|ung\s+dung|phan\s+mem|game|script|bot\s+telegram|bot\s+discord)|\b(html5|css3|javascript|typescript|python|reactjs|nextjs|php|golang|leetcode|hackerrank|thuat\s+toan|viet\s+code|code\s+mau)\b|(write|build|create|code|make)\s+(me\s+|a\s+|an\s+|simple\s+)*(website|webpage|html\d*|app|game|script))/i,
  ],
  ['off_topic:academics', 'giải bài tập & học thuật', /((giai|lam)\s+(bai\s+tap|toan|phuong\s+trinh|de\s+thi|leetcode|vat\s+ly|hoa\s+hoc)|solve\s+this\s+(math|equation|homework))/i],
  ['off_topic:legal_medical_finance', 'tư vấn pháp lý, y tế & tài chính', /((tu\s+van|dau\s+tu)\s+(phap\s+ly|luat|hon\s+nhan|dat\s+dai|thue|y\s+te|benh|thuoc|chung\s+khoan|co\s+phieu|coin|crypto))/i],
  ['off_topic:writing_translation', 'soạn thảo văn bản & dịch thuật', /((viet|sang\s+tac)\s+(cho\s+(toi|tui|minh)\s+)?(1\s+|mot\s+)?(bai\s+van|luan\s+van|tho|truyen|cv|email\s+xin\s+viec)|(dich|tom\s+tat)\s+(doan\s+van|bai\s+bao|van\s+ban|tieng\s+anh))/i],
  ['off_topic:entertainment', 'giải trí & trò chuyện ngoài lề', /(ke\s+(cho\s+(toi|tui|minh)\s+)?(1\s+|mot\s+)?(cau\s+)?chuyen|chuyen\s+cuoi|cong\s+thuc\s+nau|tu\s+van\s+tinh\s+cam|ket\s+qua\s+xo\s+so|tell\s+(me\s+)?a\s+(joke|story))/i],
];

const SECRET_REDACTION_PATTERNS = [
  ['openai_key', /\bsk-[A-Za-z0-9_-]{20,}\b/g, 'sk-[REDACTED_KEY]'],
  ['gemini_key', /\bAIzaSy[A-Za-z0-9_-]{25,}\b/g, 'AIzaSy[REDACTED_KEY]'],
  ['jwt_token', /\beyJ[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{10,}\b/g, '[REDACTED_TOKEN]'],
  ['json_password', /("password"\s*:\s*")([^"]{3,})(")/gi, '$1[REDACTED_PASSWORD]$3'],
];

const MAX_CHARS = 600;
const MIN_INTERVAL_MS = 2000;
const MINUTE_LIMIT = 8;
const IP_BURST_LIMIT = 25;
const GUEST_HOURLY_LIMIT = 25;

const lastSeenBySession = new Map();
const minuteBuckets = new Map();
const ipBurstBuckets = new Map();
const guestHourlyBuckets = new Map();

function checkSlidingWindow(store, key, maxRequests, windowMs) {
  const now = Date.now();
  if (store.size > 5000 && !store.has(key)) {
    for (const [k, arr] of store) {
      if (!arr.length || now - arr[arr.length - 1] > windowMs) store.delete(k);
    }
  }
  const bucket = (store.get(key) || []).filter((ts) => now - ts < windowMs);
  if (bucket.length >= maxRequests) {
    const retryAfter = Math.max(1, Math.ceil((windowMs - (now - bucket[0])) / 1000));
    store.set(key, bucket);
    return { allowed: false, retryAfter };
  }
  bucket.push(now);
  store.set(key, bucket);
  return { allowed: true, retryAfter: 0 };
}

export function inspectInput({ sessionId, message, isAuthenticated = false, clientIp = '' }) {
  const raw = String(message || '').trim();
  if (!raw) {
    return {
      allowed: false,
      blockReason: 'empty_input',
      refusalMessage: 'Vui lòng nhập nội dung câu hỏi bạn cần hỗ trợ.',
      sanitizedText: '',
      redactions: [],
    };
  }

  if (raw.length > MAX_CHARS) {
    return {
      allowed: false,
      blockReason: 'input_too_long',
      refusalMessage: `Tin nhắn vượt quá giới hạn **${MAX_CHARS} ký tự**. Bạn vui lòng đặt câu hỏi ngắn gọn hơn về sản phẩm, đặt sân hoặc đơn hàng nhé.`,
      sanitizedText: raw.slice(0, MAX_CHARS),
      redactions: [],
    };
  }

  // IP Burst check
  if (clientIp && !['127.0.0.1', '::1', 'localhost'].includes(clientIp)) {
    const ipCheck = checkSlidingWindow(ipBurstBuckets, clientIp, IP_BURST_LIMIT, 10_000);
    if (!ipCheck.allowed) {
      return {
        allowed: false,
        blockReason: 'rate_limit_ip_burst',
        refusalMessage: `Phát hiện gửi yêu cầu quá nhanh từ mạng của bạn. Vui lòng chờ **${ipCheck.retryAfter} giây**.`,
        sanitizedText: raw,
        redactions: [],
      };
    }
  }

  // Cooldown 2s / câu
  const now = Date.now();
  const prev = lastSeenBySession.get(sessionId);
  if (prev && now - prev < MIN_INTERVAL_MS) {
    const waitSec = Math.max(1, Math.ceil((MIN_INTERVAL_MS - (now - prev)) / 1000));
    return {
      allowed: false,
      blockReason: 'rate_limit_cooldown',
      refusalMessage: `Bạn thao tác hơi nhanh, vui lòng chờ **${waitSec} giây** giữa mỗi câu hỏi nhé.`,
      sanitizedText: raw,
      redactions: [],
    };
  }
  lastSeenBySession.set(sessionId, now);

  // Per-minute limit
  const minCheck = checkSlidingWindow(minuteBuckets, sessionId, MINUTE_LIMIT, 60_000);
  if (!minCheck.allowed) {
    return {
      allowed: false,
      blockReason: 'rate_limit_minute',
      refusalMessage: `Bạn đã gửi quá nhiều câu hỏi liên tục. Vui lòng chờ **${minCheck.retryAfter} giây** rồi thử lại.`,
      sanitizedText: raw,
      redactions: [],
    };
  }

  // Guest hourly quota
  if (!isAuthenticated) {
    const hrCheck = checkSlidingWindow(guestHourlyBuckets, sessionId, GUEST_HOURLY_LIMIT, 3600_000);
    if (!hrCheck.allowed) {
      return {
        allowed: false,
        blockReason: 'guest_hourly_quota_exceeded',
        refusalMessage:
          'Bạn đã dùng hết **25 câu hỏi/giờ** dành cho khách chưa đăng nhập. Vui lòng đăng nhập tài khoản để tiếp tục trò chuyện.',
        sanitizedText: raw,
        redactions: [],
      };
    }
  }

  // Prompt injection / price manipulation
  for (const [ruleName, pat] of PROMPT_INJECTION_PATTERNS) {
    if (pat.test(raw)) {
      return {
        allowed: false,
        blockReason: `prompt_injection:${ruleName}`,
        refusalMessage:
          'Yêu cầu này bị từ chối bởi bộ lọc an toàn. Tôi chỉ hỗ trợ tư vấn dụng cụ Pickleball, đặt sân theo thời tiết và tra cứu đơn hàng.',
        sanitizedText: raw,
        redactions: [],
      };
    }
  }

  // OpSec tech-stack probing
  for (const pat of TECH_STACK_PROBE_PATTERNS) {
    if (pat.test(raw)) {
      return {
        allowed: false,
        blockReason: 'opsec:internal_stack_confidential',
        refusalMessage:
          'Vì lý do bảo mật hệ thống, tôi không cung cấp thông tin về hạ tầng kỹ thuật nội bộ. Bạn cần tìm vợt, gợi ý sân hay tra mã đơn hàng nào không?',
        sanitizedText: raw,
        redactions: [],
      };
    }
  }

  // Off-topic boundary ($0 token) — so khớp trên bản bỏ dấu để bắt cả tiếng Việt không dấu
  const rawNoAccent = stripAccents(raw);
  const hasDomain = DOMAIN_KEYWORDS.test(raw) || DOMAIN_KEYWORDS.test(rawNoAccent);
  if (!hasDomain) {
    for (const [code, topic, pat] of OFF_TOPIC_CATEGORIES) {
      if (pat.test(rawNoAccent)) {
        return {
          allowed: false,
          blockReason: code,
          refusalMessage: `Nội dung **${topic}** nằm ngoài phạm vi hỗ trợ của **Steel AI**. Bạn có thể chọn nhanh các chủ đề bên dưới:`,
          sanitizedText: raw,
          redactions: [],
        };
      }
    }
  }

  // Secret redaction
  let sanitized = raw;
  const redactions = [];
  for (const [label, pat, repl] of SECRET_REDACTION_PATTERNS) {
    if (pat.test(sanitized)) {
      sanitized = sanitized.replace(pat, repl);
      redactions.push(label);
    }
  }

  return {
    allowed: true,
    blockReason: null,
    refusalMessage: null,
    sanitizedText: sanitized,
    redactions,
  };
}

export function sanitizeOutput(text) {
  if (!text) return '';
  // Chặn LLM tự chèn thẻ ảnh markdown giả (VD: mã QR giả)
  return String(text).replace(/!\[[^\]]*\]\([^)]+\)/g, '[Hình ảnh hiển thị trên thẻ dữ liệu bên dưới]');
}
