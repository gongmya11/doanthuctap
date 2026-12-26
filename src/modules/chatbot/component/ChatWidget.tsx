import React, { useEffect, useRef, useState } from 'react';
import { useCartStore } from '@/modules/store/store/useCartStore';
import type { Product } from '@/modules/store/types/product';
import { sendChatMessageApi } from '../api/chatbot-api';
import type { ChatCourtCard, ChatMessage, ChatOrderSuccessData, ChatProductCard } from '../types/chatbot';
import { ChatOrderForm } from './ChatOrderForm';
import { ChatOrderSuccess } from './ChatOrderSuccess';
import {
  Bot,
  Calendar,
  ChevronDown,
  ChevronUp,
  CloudRain,
  MapPin,
  MessageSquare,
  Package,
  RotateCcw,
  Send,
  ShoppingBag,
  Sparkles,
  X,
} from 'lucide-react';

interface ChatWidgetProps {
  onSelectCourt?: (courtId: number) => void;
}

const INITIAL_PROMPTS = [
  'Tìm vợt JOOLA dưới 5 triệu',
  'Gợi ý sân Indoor Quận 7 tối nay',
  'So sánh vợt 14mm và 16mm',
  'Tra cứu đơn hàng STEEL-',
];

const ORDER_STATUS_META: Record<string, { label: string; cls: string }> = {
  pending: { label: 'CHỜ XỬ LÝ', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  paid: { label: 'ĐÃ THANH TOÁN', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  shipping: { label: 'ĐANG GIAO', cls: 'bg-sky-50 text-sky-800 border-sky-200' },
  completed: { label: 'HOÀN TẤT', cls: 'bg-neutral-900 text-white border-neutral-900' },
  cancelled: { label: 'ĐÃ HỦY', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
};

const getSessionId = () => {
  const key = 'steel_chat_session_id';
  let id = localStorage.getItem(key);
  if (!id) {
    id = `sess_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    localStorage.setItem(key, id);
  }
  return id;
};

const createWelcomeMessage = (): ChatMessage => ({
  message_id: 'welcome',
  role: 'assistant',
  content:
    'Xin chào! Tôi là **Steel AI**. Bạn có thể nhờ tôi:\n- **Tìm sản phẩm** (vợt, giày, túi, bóng) & thêm thẳng vào giỏ\n- **Gợi ý sân trống kèm dự báo thời tiết** theo quận/giờ\n- **Tra cứu đơn hàng** bằng mã `STEEL-XXXXXX`',
  provider_used: 'fast_router',
  guardrail_status: 'pass',
  cache_status: 'fast_path',
  tools_called: [],
  product_cards: [],
  court_cards: [],
  order_card: null,
  suggested_prompts: INITIAL_PROMPTS,
  latency_ms: 0,
  timestamp: Date.now(),
});

const formatCurrency = (val: number) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(val || 0);

const renderFormattedText = (text: string) => {
  const lines = String(text || '').split('\n');
  return lines.map((line, i) => {
    const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
    return (
      <p key={i} className={i > 0 ? 'mt-1.5' : ''}>
        {parts.map((part, idx) => {
          if (part.startsWith('**') && part.endsWith('**')) {
            return (
              <strong key={idx} className="font-bold">
                {part.slice(2, -2)}
              </strong>
            );
          }
          if (part.startsWith('`') && part.endsWith('`')) {
            return (
              <code
                key={idx}
                className="px-1 py-0.5 bg-neutral-100 border border-neutral-200 font-mono text-[11px]"
              >
                {part.slice(1, -1)}
              </code>
            );
          }
          return <React.Fragment key={idx}>{part}</React.Fragment>;
        })}
      </p>
    );
  });
};

export const ChatWidget: React.FC<ChatWidgetProps> = ({ onSelectCourt }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([createWelcomeMessage()]);
  const [expandedProductIds, setExpandedProductIds] = useState<Record<number, boolean>>({});
  const endRef = useRef<HTMLDivElement | null>(null);
  const addItem = useCartStore((state) => state.addItem);

  useEffect(() => {
    if (isOpen) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isLoading, isOpen]);

  const sendMessage = async (textToSend?: string) => {
    const trimmed = (textToSend ?? input).trim();
    if (!trimmed || isLoading) return;

    const userMsg: ChatMessage = {
      message_id: `u_${Date.now()}`,
      role: 'user',
      content: trimmed,
      provider_used: 'user',
      guardrail_status: 'pass',
      cache_status: 'bypass',
      tools_called: [],
      product_cards: [],
      court_cards: [],
      order_card: null,
      suggested_prompts: [],
      latency_ms: 0,
      timestamp: Date.now(),
    };

    const history = messages
      .filter((m) => m.message_id !== 'welcome')
      .slice(-6)
      .map((m) => ({ role: m.role, content: m.content }));

    setMessages((prev) => [...prev, userMsg]);
    if (!textToSend) setInput('');
    setIsLoading(true);

    try {
      const res = await sendChatMessageApi({
        session_id: getSessionId(),
        message: trimmed,
        page_context: `${window.location.pathname}${window.location.hash}`,
        history,
      });

      setMessages((prev) => [
        ...prev,
        {
          ...res,
          role: 'assistant',
          timestamp: Date.now(),
        },
      ]);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          message_id: `err_${Date.now()}`,
          role: 'assistant',
          content: err?.message || 'Không thể kết nối tới trợ lý AI lúc này. Bạn thử lại sau nhé.',
          provider_used: 'error',
          guardrail_status: 'pass',
          cache_status: 'bypass',
          tools_called: [],
          product_cards: [],
          court_cards: [],
          order_card: null,
          suggested_prompts: INITIAL_PROMPTS,
          latency_ms: 0,
          timestamp: Date.now(),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handlePromptClick = (prompt: string) => {
    if (prompt.endsWith('STEEL-')) {
      setInput('Tra cứu đơn hàng STEEL-');
      return;
    }
    sendMessage(prompt);
  };

  const handleAddProduct = (p: Product) => {
    if (p.price <= 0) return;
    addItem(p);
  };

  const handleToggleProductDetail = (productId: number) => {
    setExpandedProductIds((prev) => ({ ...prev, [productId]: !prev[productId] }));
  };

  const handleQuickOrderProduct = (p: ChatProductCard) => {
    if (p.price <= 0 || (p.stock !== undefined && p.stock <= 0)) return;
    const formMsg: ChatMessage = {
      message_id: `order_form_${p.id}_${Date.now()}`,
      role: 'assistant',
      content: `Vui lòng kiểm tra thông tin nhận hàng để đặt nhanh **${p.name}**:`,
      provider_used: 'ui_action',
      guardrail_status: 'pass',
      cache_status: 'bypass',
      tools_called: [],
      product_cards: [],
      court_cards: [],
      indoor_suggestion: null,
      order_card: null,
      order_form_product: p,
      suggested_prompts: [],
      latency_ms: 0,
      timestamp: Date.now(),
    };
    setMessages((prev) => [...prev, formMsg]);
  };

  const handleQuickOrderSuccess = (data: ChatOrderSuccessData) => {
    const successMsg: ChatMessage = {
      message_id: `order_success_${data.order_code}_${Date.now()}`,
      role: 'assistant',
      content: `Đơn hàng **#${data.order_code}** đã được ghi nhận thành công.`,
      provider_used: 'ui_action',
      guardrail_status: 'pass',
      cache_status: 'bypass',
      tools_called: [],
      product_cards: [],
      court_cards: [],
      indoor_suggestion: null,
      order_card: null,
      order_success: data,
      suggested_prompts: ['Gợi ý sân Indoor Quận 7 tối nay', 'Tìm phụ kiện cuốn cán vợt'],
      latency_ms: 0,
      timestamp: Date.now(),
    };
    setMessages((prev) => [...prev, successMsg]);
  };

  const handleBookCourtCard = (c: ChatCourtCard) => {
    if (onSelectCourt) {
      onSelectCourt(c.id);
      setIsOpen(false);
    }
  };

  return (
    <div className="fixed bottom-3 right-3 sm:bottom-6 sm:right-6 z-50 flex flex-col items-end">
      {/* Chat Panel */}
      {isOpen && (
        <div className="mb-3 w-[calc(100vw-1.5rem)] sm:w-[410px] h-[75vh] sm:h-[560px] max-h-[calc(100vh-6rem)] bg-white border border-neutral-900 shadow-2xl flex flex-col overflow-hidden">
          {/* Header */}
          <div className="px-4 py-3 bg-[#111111] text-white flex items-center justify-between border-b border-neutral-800 shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 bg-white text-[#111111] flex items-center justify-center">
                <Bot className="w-4 h-4" />
              </div>
              <div>
                <div className="font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
                  <span>STEEL AI</span>
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                </div>
                <div className="font-mono text-[10px] text-neutral-400">
                  Sản phẩm · Thời tiết sân · Đơn hàng
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                title="Làm mới hội thoại"
                onClick={() => setMessages([createWelcomeMessage()])}
                className="p-1.5 text-neutral-400 hover:text-white cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                title="Đóng"
                onClick={() => setIsOpen(false)}
                className="p-1.5 text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages List */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-4 bg-[#fbfbfb]">
            {messages.map((msg, msgIndex) => {
              const isUser = msg.role === 'user';
              const isLatest = msgIndex === messages.length - 1;

              return (
                <div key={msg.message_id} className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
                  <div
                    className={`max-w-[90%] px-3.5 py-2.5 text-xs leading-relaxed border ${
                      isUser
                        ? 'bg-[#111111] text-white border-[#111111]'
                        : msg.guardrail_status === 'blocked'
                        ? 'bg-amber-50 text-amber-950 border-amber-300'
                        : 'bg-white text-neutral-900 border-neutral-200'
                    }`}
                  >
                    {renderFormattedText(msg.content)}
                  </div>

                  {/* Trusted Product Cards */}
                  {!isUser && msg.product_cards && msg.product_cards.length > 0 && (
                    <div className="mt-2 w-full space-y-2">
                      {msg.product_cards.map((p) => {
                        const isExpanded = !!expandedProductIds[p.id];
                        const isOutOfStock = p.stock !== undefined && p.stock <= 0;
                        const canBuy = p.price > 0 && !isOutOfStock;

                        return (
                          <div
                            key={p.id}
                            className="bg-white border border-neutral-200 p-2.5 space-y-2 hover:border-black transition-colors"
                          >
                            <div className="flex items-start gap-2.5">
                              {p.image_url ? (
                                <img
                                  src={p.image_url}
                                  alt={p.name}
                                  className="w-14 h-14 object-contain border border-neutral-100 bg-white shrink-0"
                                />
                              ) : (
                                <div className="w-14 h-14 bg-neutral-100 border border-neutral-200 flex items-center justify-center shrink-0">
                                  <ShoppingBag className="w-4 h-4 text-neutral-400" />
                                </div>
                              )}
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center justify-between gap-1.5">
                                  <span className="font-mono text-[9px] uppercase text-neutral-400 truncate">
                                    {p.brand}
                                  </span>
                                  {typeof p.match_score === 'number' && (
                                    <span className="px-1.5 py-0.5 bg-emerald-50 border border-emerald-200 text-emerald-800 font-mono text-[9px] font-bold shrink-0">
                                      {p.match_score}% PHÙ HỢP
                                    </span>
                                  )}
                                </div>
                                <p className="text-[11px] font-bold text-neutral-900 line-clamp-2 leading-snug mt-0.5">
                                  {p.name}
                                </p>
                                {p.reason && (
                                  <p className="text-[10px] text-neutral-600 mt-0.5 leading-snug">
                                    {p.reason}
                                  </p>
                                )}
                                <div className="mt-1 flex items-center justify-between gap-2">
                                  <span className="font-mono text-[11px] font-bold text-neutral-950">
                                    {p.price > 0 ? formatCurrency(p.price) : 'Liên hệ'}
                                  </span>
                                  {isOutOfStock && (
                                    <span className="font-mono text-[9px] uppercase text-rose-600 font-bold">
                                      Hết hàng
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            {isExpanded && (
                              <div className="pt-1.5 border-t border-neutral-100 text-[10px] text-neutral-700 space-y-1">
                                {p.specs && (
                                  <p>
                                    <span className="font-mono font-bold text-neutral-900">Thông số:</span>{' '}
                                    {p.specs}
                                  </p>
                                )}
                                {p.description && <p className="text-neutral-600">{p.description}</p>}
                                {typeof p.stock === 'number' && (
                                  <p className="font-mono text-[9px] text-neutral-500">
                                    Tồn kho hiện tại: {p.stock} sản phẩm
                                  </p>
                                )}
                              </div>
                            )}

                            <div className="pt-1.5 border-t border-neutral-100 flex items-center justify-between gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleToggleProductDetail(p.id)}
                                className="px-2 py-1 border border-neutral-300 hover:border-black text-neutral-700 font-mono text-[9px] uppercase cursor-pointer inline-flex items-center gap-0.5"
                              >
                                <span>{isExpanded ? 'Thu gọn' : 'Xem chi tiết'}</span>
                                {isExpanded ? (
                                  <ChevronUp className="w-3 h-3" />
                                ) : (
                                  <ChevronDown className="w-3 h-3" />
                                )}
                              </button>

                              {canBuy && (
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => handleAddProduct(p)}
                                    className="px-2 py-1 border border-[#111111] text-[#111111] hover:bg-neutral-100 font-mono text-[9px] uppercase tracking-wider cursor-pointer shrink-0"
                                  >
                                    + GIỎ
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleQuickOrderProduct(p)}
                                    className="px-2 py-1 bg-[#111111] hover:bg-neutral-800 text-white font-mono text-[9px] uppercase tracking-wider cursor-pointer shrink-0"
                                  >
                                    ĐẶT MUA NGAY
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Trusted Court + Weather Cards */}
                  {!isUser && msg.court_cards && msg.court_cards.length > 0 && (
                    <div className="mt-2 w-full space-y-2">
                      {msg.court_cards.map((c) => (
                        <div
                          key={`${c.id}-${c.time_slot}`}
                          className="bg-white border border-neutral-200 p-3 space-y-2 hover:border-black transition-colors"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 font-mono text-[9px] uppercase text-neutral-500">
                                <span className="px-1.5 py-0.5 bg-neutral-100 border border-neutral-200 font-bold text-neutral-800">
                                  {c.type}
                                </span>
                                <span>{c.time_slot}</span>
                                <span>·</span>
                                <span>{c.date}</span>
                              </div>
                              <p className="text-xs font-bold text-neutral-950 mt-1 truncate">
                                {c.name}
                              </p>
                              <p className="font-mono text-[10px] text-neutral-500 flex items-center gap-1">
                                <MapPin className="w-3 h-3 shrink-0" />
                                <span className="truncate">{c.district || 'TP. HCM'}</span>
                              </p>
                            </div>

                            {c.weather && (
                              <div
                                className={`px-2 py-1 border font-mono text-[10px] text-right shrink-0 ${
                                  c.weather.is_rainy
                                    ? 'bg-amber-50 border-amber-300 text-amber-900'
                                    : 'bg-neutral-50 border-neutral-200 text-neutral-700'
                                }`}
                              >
                                <div className="font-bold">
                                  {c.weather.icon} {c.weather.temp}°C
                                </div>
                                <div className="text-[9px]">Mưa {c.weather.rain_prob}%</div>
                              </div>
                            )}
                          </div>

                          <div className="flex items-center justify-between pt-1.5 border-t border-neutral-100 font-mono text-[10px]">
                            <span className="font-bold text-neutral-900">
                              {formatCurrency(c.price_per_hour)}/h{' '}
                              <span
                                className={c.is_available ? 'text-emerald-700' : 'text-rose-600'}
                              >
                                · {c.is_available ? 'CÒN TRỐNG' : 'ĐÃ ĐẶT'}
                              </span>
                            </span>
                            {onSelectCourt && (
                              <button
                                type="button"
                                onClick={() => handleBookCourtCard(c)}
                                className="px-2.5 py-1 bg-[#111111] hover:bg-neutral-800 text-white uppercase cursor-pointer inline-flex items-center gap-1"
                              >
                                <Calendar className="w-3 h-3" />
                                <span>ĐẶT SÂN</span>
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Rainy Outdoor -> 1-Click Indoor Switch Suggestion */}
                  {!isUser &&
                    msg.indoor_suggestion &&
                    msg.court_cards?.some(
                      (c) => String(c.type).toLowerCase() === 'outdoor' && c.weather?.is_rainy
                    ) && (
                      <div className="mt-2 w-full bg-amber-50 border border-amber-300 p-2.5 space-y-1.5">
                        <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold text-amber-950 uppercase">
                          <CloudRain className="w-3.5 h-3.5 shrink-0" />
                          <span>Thời tiết xấu · Gợi ý đổi sân Indoor</span>
                        </div>
                        <p className="text-[11px] text-amber-900">
                          <strong>{msg.indoor_suggestion.name}</strong> ({msg.indoor_suggestion.district || 'TP. HCM'}) ·{' '}
                          {formatCurrency(msg.indoor_suggestion.price_per_hour)}/h
                        </p>
                        {onSelectCourt && (
                          <button
                            type="button"
                            onClick={() => handleBookCourtCard(msg.indoor_suggestion!)}
                            className="w-full py-1.5 bg-[#111111] hover:bg-neutral-800 text-white font-mono text-[10px] uppercase tracking-wider cursor-pointer"
                          >
                            CHUYỂN SANG SÂN INDOOR NÀY
                          </button>
                        )}
                      </div>
                    )}

                  {/* Embedded Quick Order Form */}
                  {!isUser && msg.order_form_product && (
                    <ChatOrderForm
                      product={msg.order_form_product}
                      onSuccess={handleQuickOrderSuccess}
                    />
                  )}

                  {/* Order Success Card */}
                  {!isUser && msg.order_success && (
                    <ChatOrderSuccess
                      order={msg.order_success}
                      onNavigate={() => setIsOpen(false)}
                    />
                  )}

                  {/* Trusted Order Card */}
                  {!isUser && msg.order_card && msg.order_card.found && (
                    <div className="mt-2 w-full bg-white border border-neutral-300 p-3 space-y-2 font-mono text-[11px]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-neutral-950 flex items-center gap-1.5">
                          <Package className="w-3.5 h-3.5" />
                          {msg.order_card.order_code}
                        </span>
                        <span
                          className={`px-2 py-0.5 border text-[9px] uppercase ${
                            ORDER_STATUS_META[msg.order_card.status || 'pending']?.cls ||
                            ORDER_STATUS_META.pending.cls
                          }`}
                        >
                          {ORDER_STATUS_META[msg.order_card.status || 'pending']?.label}
                        </span>
                      </div>
                      <div className="text-[10px] text-neutral-600">
                        Khách: {msg.order_card.customer_name} · Thanh toán:{' '}
                        <span className="uppercase">{msg.order_card.payment_method}</span>
                      </div>
                      {msg.order_card.items && msg.order_card.items.length > 0 && (
                        <div className="border-t border-neutral-100 pt-1.5 space-y-0.5 text-[10px] text-neutral-700">
                          {msg.order_card.items.map((it, idx) => (
                            <div key={idx} className="truncate">
                              {it.quantity}× {it.product_name}
                            </div>
                          ))}
                        </div>
                      )}
                      <div className="border-t border-neutral-100 pt-1.5 flex justify-between font-bold text-neutral-950">
                        <span>TỔNG TIỀN</span>
                        <span>{formatCurrency(msg.order_card.total_amount || 0)}</span>
                      </div>
                    </div>
                  )}

                  {/* Suggested Prompts on Latest Assistant Message */}
                  {!isUser && isLatest && msg.suggested_prompts && msg.suggested_prompts.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {msg.suggested_prompts.map((prompt) => (
                        <button
                          key={prompt}
                          type="button"
                          onClick={() => handlePromptClick(prompt)}
                          className="px-2.5 py-1 bg-white border border-neutral-300 hover:border-black font-mono text-[10px] text-neutral-700 hover:text-black cursor-pointer transition-colors"
                        >
                          {prompt}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}

            {isLoading && (
              <div className="flex items-start">
                <div className="px-3.5 py-2.5 bg-white border border-neutral-200 font-mono text-[11px] text-neutral-500 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 animate-pulse" />
                  <span>Steel AI đang tra cứu dữ liệu...</span>
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="p-2.5 border-t border-neutral-200 bg-white flex items-center gap-2 shrink-0"
          >
            <input
              type="text"
              value={input}
              maxLength={600}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Tìm vợt, hỏi thời tiết sân, mã STEEL-..."
              className="flex-1 px-3 py-2 border border-neutral-300 font-mono text-xs focus:outline-none focus:border-black"
            />
            <button
              type="submit"
              disabled={isLoading || !input.trim()}
              aria-label="Gửi tin nhắn"
              className="p-2.5 bg-[#111111] hover:bg-neutral-800 text-white cursor-pointer disabled:opacity-40 shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}

      {/* Floating Toggle Button */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="px-4 py-3 bg-[#111111] hover:bg-neutral-800 text-white border border-neutral-900 shadow-xl font-mono text-xs uppercase tracking-widest flex items-center gap-2 cursor-pointer transition-transform active:scale-95"
      >
        {isOpen ? (
          <>
            <X className="w-4 h-4" />
            <span>ĐÓNG CHAT</span>
          </>
        ) : (
          <>
            <MessageSquare className="w-4 h-4" />
            <span>TRỢ LÝ AI</span>
          </>
        )}
      </button>
    </div>
  );
};
