import crypto from 'crypto';
import { pool } from '../db.js';
import { buildToolPlan, composeAnswer, executeTool, suggestPrompts } from './agentTools.js';
import { inspectInput, sanitizeOutput, SCOPE_PROMPTS } from './guardrails.js';
import {
  classifyIntent,
  escalationReply,
  greetingReply,
  isContextDependent,
  matchFlowRule,
  readCache,
  singleflight,
  writeCache,
} from './intentRouter.js';
import { phraseWithGemini } from './llmService.js';

function emptyCards() {
  return {
    product_cards: [],
    court_cards: [],
    match_cards: [],
    order_card: null,
    suggested_prompts: SCOPE_PROMPTS,
  };
}

function buildBody({
  content,
  provider_used,
  guardrail_status,
  cache_status,
  tools_called,
  facts = {},
  suggested_prompts,
  started,
}) {
  return {
    message_id: crypto.randomUUID(),
    content,
    provider_used,
    guardrail_status,
    cache_status,
    tools_called: tools_called || [],
    product_cards: facts.product_cards || [],
    court_cards: facts.court_cards || [],
    match_cards: facts.match_cards || [],
    order_card: facts.order_card || null,
    booking_cards: facts.booking_cards || null,
    suggested_prompts: suggested_prompts || facts.suggested_prompts || SCOPE_PROMPTS,
    latency_ms: Date.now() - started,
  };
}

async function persistLog({ body, sessionId, user, pageContext, userMessage }) {
  try {
    await pool.query(
      `INSERT INTO chat_logs
        (message_id, session_id, user_id, page_context, user_message, assistant_message,
         provider_used, guardrail_status, cache_status, tools_called, latency_ms)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        body.message_id,
        String(sessionId || 'anon').slice(0, 80),
        user?.id || null,
        String(pageContext || '/').slice(0, 120),
        String(userMessage || '').slice(0, 2000),
        String(body.content || '').slice(0, 4000),
        body.provider_used,
        body.guardrail_status,
        body.cache_status,
        (body.tools_called || []).join(',').slice(0, 255),
        body.latency_ms,
      ]
    );
  } catch (error) {
    console.error('Không ghi được chat_logs:', error.message);
  }
}

async function runTools(message, pageContext, user) {
  const plan = buildToolPlan(message, { pageContext, user });
  const facts = {
    product_cards: [],
    court_cards: [],
    match_cards: [],
    order_card: null,
    order_note: null,
    booking_cards: null,
    citations: [],
    tools_called: plan.map((call) => call.name),
  };

  for (const call of plan) {
    const result = await executeTool(call, user);
    if (result.product_cards) facts.product_cards = result.product_cards;
    if (result.court_cards) facts.court_cards = result.court_cards;
    if (result.match_cards) facts.match_cards = result.match_cards;
    if ('order_card' in result) facts.order_card = result.order_card;
    if (result.note) facts.order_note = result.note;
    if (result.booking_cards) facts.booking_cards = result.booking_cards;
    if (result.citations) facts.citations = result.citations;
  }
  return facts;
}

async function answerWithFacts(message, pageContext, facts) {
  let provider = 'local_fallback';
  let content = composeAnswer({ message, pageContext, facts });
  try {
    const phrased = await phraseWithGemini({ message, pageContext, facts });
    if (phrased) {
      content = phrased;
      provider = 'gemini';
    }
  } catch (error) {
    console.error('Gemini fallback:', error.message);
  }
  return { content: sanitizeOutput(content), provider };
}

export async function handleChat({ sessionId, message, pageContext = '/', history = [], user = null, ip = '' }) {
  const started = Date.now();
  const safeHistory = Array.isArray(history)
    ? history
        .filter((item) => item && (item.role === 'user' || item.role === 'assistant') && item.content)
        .slice(-8)
        .map((item) => ({ role: item.role, content: String(item.content).slice(0, 400) }))
    : [];

  const guard = inspectInput({
    sessionId: sessionId || ip || 'anon',
    message,
    ip,
    isGuest: !user?.id,
  });

  if (!guard.ok) {
    const body = buildBody({
      content: guard.message,
      provider_used: 'fast_router',
      guardrail_status: 'blocked',
      cache_status: 'bypass',
      tools_called: [],
      suggested_prompts: guard.suggested_prompts,
      started,
    });
    await persistLog({
      body,
      sessionId,
      user,
      pageContext,
      userMessage: guard.redactedMessage || String(message || '').slice(0, 200),
    });
    return { status: 200, body };
  }

  const cleaned = guard.redactedMessage;
  const flow = matchFlowRule(cleaned);
  if (flow) {
    const body = buildBody({
      content: flow.content,
      provider_used: 'fast_router',
      guardrail_status: 'pass',
      cache_status: 'fast_path',
      tools_called: [],
      suggested_prompts: flow.suggested_prompts,
      started,
    });
    await persistLog({ body, sessionId, user, pageContext, userMessage: cleaned });
    return { status: 200, body };
  }

  const intent = classifyIntent(cleaned, safeHistory);
  if (intent === 'greeting_smalltalk') {
    const greeting = greetingReply(pageContext);
    const body = buildBody({
      content: greeting.content,
      provider_used: 'fast_router',
      guardrail_status: 'pass',
      cache_status: 'fast_path',
      tools_called: [],
      suggested_prompts: greeting.suggested_prompts,
      started,
    });
    await persistLog({ body, sessionId, user, pageContext, userMessage: cleaned });
    return { status: 200, body };
  }

  if (intent === 'human_escalation') {
    const escalation = escalationReply();
    const body = buildBody({
      content: escalation.content,
      provider_used: 'fast_router',
      guardrail_status: 'pass',
      cache_status: 'bypass',
      tools_called: [],
      suggested_prompts: escalation.suggested_prompts,
      started,
    });
    await persistLog({ body, sessionId, user, pageContext, userMessage: cleaned });
    return { status: 200, body };
  }

  const cacheable = intent === 'public_knowledge_or_sales' && !isContextDependent(cleaned, safeHistory);
  if (cacheable) {
    const hit = readCache(cleaned);
    if (hit) {
      const body = buildBody({
        content: hit.content,
        provider_used: 'semantic_cache',
        guardrail_status: 'pass',
        cache_status: 'hit',
        tools_called: hit.tools_called,
        facts: hit,
        suggested_prompts: hit.suggested_prompts,
        started,
      });
      await persistLog({ body, sessionId, user, pageContext, userMessage: cleaned });
      return { status: 200, body };
    }
  }

  const produce = async () => {
    const facts = await runTools(cleaned, pageContext, user);
    const answered = await answerWithFacts(cleaned, pageContext, facts);
    const prompts = suggestPrompts(facts, pageContext);
    return { facts, ...answered, suggested_prompts: prompts };
  };

  try {
    const produced = cacheable ? await singleflight(cleaned, produce) : await produce();
    if (cacheable) {
      writeCache(cleaned, {
        content: produced.content,
        tools_called: produced.facts.tools_called,
        product_cards: produced.facts.product_cards,
        court_cards: produced.facts.court_cards,
        match_cards: produced.facts.match_cards,
        order_card: null,
        suggested_prompts: produced.suggested_prompts,
      });
    }

    const body = buildBody({
      content: produced.content,
      provider_used: produced.provider,
      guardrail_status: 'pass',
      cache_status: cacheable ? 'miss' : 'bypass',
      tools_called: produced.facts.tools_called,
      facts: produced.facts,
      suggested_prompts: produced.suggested_prompts,
      started,
    });
    await persistLog({ body, sessionId, user, pageContext, userMessage: cleaned });
    return { status: 200, body };
  } catch (error) {
    console.error('Lỗi pipeline chat:', error);
    const body = buildBody({
      content: 'Mình chưa lấy được dữ liệu lúc này. Bạn thử lại câu hỏi về sân hoặc sản phẩm.',
      provider_used: 'local_fallback',
      guardrail_status: 'pass',
      cache_status: 'bypass',
      tools_called: [],
      facts: emptyCards(),
      started,
    });
    return { status: 200, body };
  }
}
