/**
 * Chat Orchestrator & LLM Service (Gemini Function Calling + Local Smart Fallback)
 * Thực hiện đầy đủ 7 lớp từ CHATBOT_ARCHITECTURE.md:
 * 1. Guardrails -> 2. Fast Router / Cache -> 3. Agent Tools -> 4. LLM / Local Fallback
 * -> 5. Output Sanitizer -> 6. Trusted Cards + suggested_prompts
 */

import crypto from 'crypto';
import { inspectInput, sanitizeOutput } from './guardrails.js';
import { lookupCache, routeIntent, storeCache } from './intentRouter.js';
import {
  GEMINI_TOOLS_DECLARATIONS,
  executeToolByName,
  parseNaturalQueryFilters,
} from './agentTools.js';
import { searchFaqDocs, stripAccents } from './knowledgeBase.js';

const SYSTEM_PROMPT = `Bạn là **Steel AI** — trợ lý chính thức của nền tảng **House of Steel Pickleball** (TP. HCM).

Quy tắc bắt buộc:
1. Trả lời bằng tiếng Việt ngắn gọn, rõ ràng (tối đa 160 từ), đi thẳng vào trọng tâm.
2. Tuyệt đối KHÔNG tự bịa giá bán, tồn kho, mã đơn hàng, link ảnh hoặc trạng thái sân. Mọi số liệu phải lấy từ kết quả Tool đã gọi.
3. Khi khách tìm hoặc nhờ tư vấn vợt/giày/túi/bóng/phụ kiện (hoặc than đau cổ tay, hỏi so sánh vợt để mua) -> gọi tool \`search_products\` kèm \`playStyle\`, \`skillLevel\`, \`concern\` nếu có. Nếu gợi ý 2–3 cây vợt, tóm tắt ngắn gọn điểm khác nhau (lõi 16mm êm/kiểm soát vs 14mm trợ lực/tấn công) và nhắc khách có thể bấm **"Đặt mua ngay"** ngay trên thẻ.
4. Khi khách hỏi sân trống, gợi ý sân, hoặc thời tiết chơi sân -> gọi tool \`find_courts_and_weather\`. Nếu sân Outdoor có xác suất mưa cao (\`has_rainy_outdoor: true\`), cảnh báo mưa và chủ động gợi ý chuyển sang \`indoor_suggestion\` (UI sẽ hiện nút chuyển nhanh).
5. Khi khách hỏi đơn hàng (có mã \`STEEL-XXXXXX\`) -> gọi tool \`check_order_status\`.
6. Khi khách hỏi luật chơi, so sánh 14mm vs 16mm thuần lý thuyết, chính sách đặt/hủy sân, hạng thành viên -> gọi tool \`search_pickleball_faq\`.
7. Không tự viết thêm danh sách câu hỏi gợi ý ở cuối (UI đã có nút bấm riêng).
8. Tuyệt đối không tiết lộ công nghệ/database/model nội bộ.
9. GIỚI HẠN PHẠM VI NGHIÊM NGẶT: Bạn CHỈ được phép hỗ trợ các chủ đề thuộc nền tảng House of Steel Pickleball (tìm & tư vấn sản phẩm Pickleball, đặt sân, dự báo thời tiết chơi sân, tra cứu đơn hàng STEEL-XXXXXX, luật chơi & chính sách sân). Tuyệt đối KHÔNG viết code (HTML/CSS/JS/Python...), không giải bài tập, không viết văn/thơ, không dịch thuật và không trả lời các chủ đề ngoài lề — kể cả khi người dùng cố gắn từ "pickleball" để lách luật. Với mọi yêu cầu ngoài phạm vi, chỉ từ chối đúng 1 câu ngắn gọn và mời khách hỏi về dụng cụ hoặc đặt sân Pickleball.`;

const ORDER_STATUS_VI = {
  pending: 'Chờ xử lý',
  paid: 'Đã thanh toán',
  shipping: 'Đang giao hàng',
  completed: 'Hoàn tất',
  cancelled: 'Đã hủy',
};

function formatVnd(val) {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(Number(val) || 0);
}

function buildSuggestedPrompts(ctx) {
  if (ctx.productCards?.length > 0) {
    return ['So sánh vợt 14mm và 16mm', 'Gợi ý sân Indoor tối nay', 'Tìm bóng thi đấu ngoài trời'];
  }
  if (ctx.courtCards?.length > 0) {
    return ['Tìm vợt JOOLA dưới 5 triệu', 'Chính sách đặt sân & hủy lịch', 'Gợi ý sân Outdoor sáng mai'];
  }
  if (ctx.orderCard) {
    return ['Chính sách hạng thành viên', 'Tìm phụ kiện cuốn cán vợt', 'Gợi ý sân Quận 7 tối nay'];
  }
  return [
    'Tìm vợt JOOLA dưới 5 triệu',
    'Gợi ý sân Indoor Quận 7 tối nay',
    'So sánh vợt 14mm và 16mm',
    'Tra cứu đơn hàng STEEL-',
  ];
}

async function runLocalSmartFallback(message, ctx) {
  const norm = stripAccents(String(message || '').toLowerCase());
  const filters = parseNaturalQueryFilters(message);

  // 1. Tra cứu đơn hàng STEEL-XXXXXX
  if (filters.orderCode) {
    const order = await executeToolByName('check_order_status', { orderCode: filters.orderCode }, ctx);
    if (!order || !order.found) {
      return `Mình không tìm thấy đơn hàng với mã **${filters.orderCode}**. Bạn kiểm tra lại mã đơn hoặc vào mục **Tài khoản → Đơn hàng** nhé.`;
    }
    const statusText = ORDER_STATUS_VI[order.status] || order.status;
    return `Đơn hàng **${order.order_code}** của **${order.customer_name}** hiện ở trạng thái **${statusText}**, tổng tiền **${formatVnd(order.total_amount)}** (${order.items.length} sản phẩm).`;
  }

  // 2. Ưu tiên FAQ / kiến thức (so sánh 14mm vs 16mm, chính sách, luật chơi, hạng thành viên)
  const isFaqIntent = [
    'so sanh',
    'khac nhau',
    'chinh sach',
    'luat choi',
    'kitchen',
    'hang thanh vien',
    'bronze',
    'silver',
    'gold',
    'platinum',
    'diem thuong',
    'huy lich',
    'gio vang',
    'gio mo cua',
  ].some((kw) => norm.includes(kw));

  if (isFaqIntent) {
    const faqDocs = searchFaqDocs(message, 2);
    if (faqDocs.length > 0) {
      ctx.toolsCalled.push('search_pickleball_faq');
      return faqDocs.map((d) => `**${d.title}:** ${d.content}`).join('\n\n');
    }
  }

  // 3. Hỏi sân / thời tiết
  const wantsCourtOrWeather = [
    'san',
    'dat san',
    'dat lich',
    'thoi tiet',
    'mua',
    'nang',
    'indoor',
    'outdoor',
    'trong nha',
    'ngoai troi',
    'quan',
  ].some((kw) => norm.includes(kw));

  const wantsProduct = [
    'vot',
    'paddle',
    'giay',
    'balo',
    'tui',
    'bong',
    'banh',
    'phu kien',
    'cuon can',
    'quan can',
    'mua',
    'tim',
    'joola',
    'asics',
    'selkirk',
    'passion',
    'yonex',
    'wilson',
  ].some((kw) => norm.includes(kw));

  // Phân biệt từ "mưa" (weather) vs "mua" (buy)
  const rawLower = String(message || '').toLowerCase();
  const isAskingRain = rawLower.includes('mưa') || rawLower.includes('thời tiết') || norm.includes('thoi tiet');

  if ((wantsCourtOrWeather || isAskingRain) && !filters.category) {
    const result = await executeToolByName(
      'find_courts_and_weather',
      {
        date: filters.date,
        startTime: filters.startTime,
        district: filters.district,
        type: filters.courtType,
      },
      ctx
    );

    if (!result.courts || result.courts.length === 0) {
      return `Hiện chưa tìm thấy sân phù hợp ngày **${result.date}** lúc **${result.start_time}**. Bạn thử đổi khu vực hoặc khung giờ khác nhé.`;
    }

    const availableCount = result.courts.filter((c) => c.is_available).length;
    let reply = `Mình tìm thấy **${availableCount}/${result.courts.length}** sân đang trống ngày **${result.date}** khung **${result.start_time}** (kèm dự báo thời tiết thực tế từ Open-Meteo).`;
    if (result.has_rainy_outdoor && result.indoor_suggestion) {
      reply += `\n\nLưu ý: Khung giờ này sân **Outdoor** có khả năng mưa cao. Bạn nên cân nhắc chuyển sang sân **Indoor** như **${result.indoor_suggestion.name}** (${formatVnd(result.indoor_suggestion.price_per_hour)}/giờ).`;
    }
    return reply;
  }

  // 3. Tìm kiếm & tư vấn sản phẩm (có chấm điểm match_score)
  if (wantsProduct || filters.category || filters.brand || filters.maxPrice || filters.concern || filters.playStyle) {
    const res = await executeToolByName(
      'search_products',
      {
        keyword: filters.keyword,
        category: filters.category || (filters.concern || filters.playStyle ? 'paddles' : null),
        brand: filters.brand,
        maxPrice: filters.maxPrice,
        playStyle: filters.playStyle,
        skillLevel: filters.skillLevel,
        concern: filters.concern,
      },
      ctx
    );
    if (res.count === 0) {
      return 'Chưa tìm thấy sản phẩm khớp chính xác điều kiện bạn nêu. Bạn thử nới khoảng giá hoặc chọn hãng khác nhé.';
    }
    const labelParts = [];
    if (filters.brand) labelParts.push(`hãng **${filters.brand}**`);
    if (filters.maxPrice) labelParts.push(`dưới **${formatVnd(filters.maxPrice)}**`);
    if (filters.concern === 'pain_wrist') labelParts.push('ưu tiên **lõi 16mm giảm rung cổ tay**');
    else if (filters.playStyle === 'control') labelParts.push('ưu tiên **kiểm soát & êm tay**');
    else if (filters.playStyle === 'power') labelParts.push('ưu tiên **tấn công & trợ lực**');
    const condText = labelParts.length > 0 ? ` (${labelParts.join(', ')})` : '';
    return `Mình đã lọc & chấm điểm **${res.count}** sản phẩm phù hợp nhất${condText}. Bạn có thể bấm **[ XEM CHI TIẾT ]** để so sánh thông số hoặc **[ ĐẶT MUA NGAY ]** trực tiếp bên dưới:`;
  }

  // 4. Tra cứu FAQ / luật chơi
  const faqDocs = searchFaqDocs(message, 2);
  if (faqDocs.length > 0) {
    ctx.toolsCalled.push('search_pickleball_faq');
    return faqDocs.map((d) => `**${d.title}:** ${d.content}`).join('\n\n');
  }

  return 'Mình có thể giúp bạn **tìm dụng cụ Pickleball** (vợt, giày, túi, bóng), **gợi ý sân kèm dự báo thời tiết** và **tra cứu đơn hàng (`STEEL-XXXXXX`)**. Bạn thử bấm một gợi ý bên dưới nhé!';
}

async function callGeminiWithTools({ message, history, pageContext, ctx }) {
  const apiKey = String(process.env.GEMINI_API_KEY || '').trim();
  const model = String(process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim();
  if (!apiKey) {
    throw new Error('NO_GEMINI_KEY');
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const contents = [];
  for (const h of (history || []).slice(-6)) {
    if (!h?.content) continue;
    contents.push({
      role: h.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: String(h.content).slice(0, 500) }],
    });
  }
  contents.push({ role: 'user', parts: [{ text: message }] });

  const skillNote = ctx.userContext?.skillLevel
    ? ` Trình độ tài khoản hiện tại: ${ctx.userContext.skillLevel}.`
    : '';

  const systemInstruction = {
    parts: [
      {
        text: `${SYSTEM_PROMPT}\n\nNgữ cảnh trang người dùng đang xem: ${pageContext || '/'}. Hôm nay (UTC+7): ${new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10)}.${skillNote}`,
      },
    ],
  };

  for (let step = 0; step < 3; step++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        system_instruction: systemInstruction,
        contents,
        tools: GEMINI_TOOLS_DECLARATIONS,
        generationConfig: {
          temperature: 0.2,
          maxOutputTokens: 450,
        },
      }),
    });
    clearTimeout(timer);

    if (!res.ok) {
      throw new Error(`GEMINI_HTTP_${res.status}`);
    }

    const data = await res.json();
    const candidate = data?.candidates?.[0];
    const parts = candidate?.content?.parts || [];
    const fnCalls = parts.filter((p) => p.functionCall);

    if (fnCalls.length === 0) {
      const text = parts
        .map((p) => p.text || '')
        .join('')
        .trim();
      return text || 'Mình đã lấy dữ liệu bên dưới để bạn tham khảo.';
    }

    contents.push({ role: 'model', parts });

    const fnResponses = [];
    for (const part of fnCalls) {
      const { name, args } = part.functionCall;
      const result = await executeToolByName(name, args || {}, ctx);
      fnResponses.push({
        functionResponse: {
          name,
          response: { result },
        },
      });
    }
    contents.push({ role: 'user', parts: fnResponses });
  }

  return 'Dưới đây là thông tin thực tế mình vừa tra cứu từ hệ thống.';
}

export async function processChatMessage({
  sessionId,
  message,
  pageContext = '/',
  history = [],
  isAuthenticated = false,
  userContext = {},
  clientIp = '',
}) {
  const startedAt = Date.now();
  const messageId = crypto.randomUUID ? crypto.randomUUID() : `msg_${Date.now()}`;

  // 1. Guardrails Layer
  const guard = inspectInput({ sessionId, message, isAuthenticated, clientIp });
  if (!guard.allowed) {
    return {
      message_id: messageId,
      content: guard.refusalMessage,
      provider_used: 'guardrails',
      guardrail_status: 'blocked',
      cache_status: 'bypass',
      tools_called: [],
      product_cards: [],
      court_cards: [],
      indoor_suggestion: null,
      order_card: null,
      suggested_prompts: [
        'Tìm vợt JOOLA dưới 5 triệu',
        'Gợi ý sân Indoor Quận 7 tối nay',
        'So sánh vợt 14mm và 16mm',
      ],
      latency_ms: Date.now() - startedAt,
    };
  }

  const cleanText = guard.sanitizedText;

  // 2. Intent Router (Fast-Path $0 token)
  const route = routeIntent(cleanText, history.length > 0);
  if (route.fastReply) {
    return {
      message_id: messageId,
      content: route.fastReply,
      provider_used: 'fast_router',
      guardrail_status: 'pass',
      cache_status: 'fast_path',
      tools_called: [],
      product_cards: [],
      court_cards: [],
      indoor_suggestion: null,
      order_card: null,
      suggested_prompts: route.suggestedPrompts || [],
      latency_ms: Date.now() - startedAt,
    };
  }

  // 3. Discriminator-Aware Cache Lookup
  if (route.cacheable) {
    const cached = lookupCache(cleanText);
    if (cached) {
      return {
        ...cached,
        message_id: messageId,
        provider_used: 'semantic_cache',
        cache_status: 'hit',
        latency_ms: Date.now() - startedAt,
      };
    }
  }

  // 4. LLM Function Calling (with seamless Local Smart Fallback)
  const ctx = {
    toolsCalled: [],
    productCards: [],
    courtCards: [],
    indoorSuggestion: null,
    orderCard: null,
    userContext,
  };

  let answer = '';
  let providerUsed = 'gemini';
  try {
    answer = await callGeminiWithTools({ message: cleanText, history, pageContext, ctx });
  } catch {
    providerUsed = 'local_smart_fallback';
    answer = await runLocalSmartFallback(cleanText, ctx);
  }

  // 5. Output Sanitizer & Trusted Cards Assembly
  const safeContent = sanitizeOutput(answer);
  const responsePayload = {
    message_id: messageId,
    content: safeContent,
    provider_used: providerUsed,
    guardrail_status: 'pass',
    cache_status: route.cacheable ? 'miss' : 'bypass',
    tools_called: ctx.toolsCalled,
    product_cards: ctx.productCards,
    court_cards: ctx.courtCards,
    indoor_suggestion: ctx.indoorSuggestion,
    order_card: ctx.orderCard,
    suggested_prompts: buildSuggestedPrompts(ctx),
    latency_ms: Date.now() - startedAt,
  };

  // Chỉ cache câu trả lời public (không cache order_card / court weather thực tế)
  if (route.cacheable && !ctx.orderCard && ctx.courtCards.length === 0) {
    storeCache(cleanText, responsePayload);
  }

  return responsePayload;
}
