// TokenBurn cost engine — pure functions, no DOM.
//
// The core insight this engine models (and simple price tables don't):
// in a multi-turn conversation the whole history is re-sent every turn, so
// input tokens grow quadratically with turns; tool calls multiply passes over
// the context; retries multiply everything; caching changes the unit price of
// the repeated prefix. These are the terms that separate a $50/mo estimate
// from a $5,000/mo invoice.

export const DAYS_PER_MONTH = 30.44;

export const DEFAULT_WORKLOAD = {
  requestsPerDay: 1000,   // conversations (or one-shot requests) per day
  turns: 5,               // turns per conversation; 1 = single-shot
  systemTokens: 2000,     // stable prefix: system prompt + static context
  inputTokens: 300,       // fresh user/context tokens per turn
  outputTokens: 500,      // model output tokens per turn
  toolCallsPerTurn: 0,    // avg tool round-trips per turn
  toolResultTokens: 800,  // tokens a tool result adds to context
  toolOutputTokens: 100,  // output tokens spent emitting each tool call
  retryRate: 0.03,        // fraction of calls retried end-to-end
  cacheEnabled: true,
  cacheHitRate: 0.8,      // fraction of stable-prefix tokens served from cache
  batchFraction: 0,       // fraction of traffic on the batch API
  growthRate: 0.15,       // month-over-month traffic growth for projection
};

// Token usage for ONE conversation, independent of model/pricing.
// Returns token totals split by billing class.
export function conversationTokens(w) {
  const turns = Math.max(1, Math.round(w.turns));
  const tc = Math.max(0, w.toolCallsPerTurn);

  let history = 0;          // accumulated prior turns (stable prefix after system)
  let prefixTokens = 0;     // tokens eligible for caching (system + history reads)
  let freshInput = 0;       // tokens always billed at full input price
  let output = 0;

  for (let i = 0; i < turns; i++) {
    const callsThisTurn = 1 + tc;
    // Every API call in the turn re-reads system + history.
    prefixTokens += (w.systemTokens + history) * callsThisTurn;
    // The user's new input is read by every call in the turn; first read is
    // fresh, subsequent reads within the turn are part of the growing prefix.
    freshInput += w.inputTokens;
    prefixTokens += w.inputTokens * (callsThisTurn - 1);
    // Tool results: result k is fresh on the call after it's produced, then
    // re-read by each remaining call in the turn (triangular growth).
    freshInput += tc * w.toolResultTokens;
    prefixTokens += (tc * (tc - 1) / 2) * w.toolResultTokens;
    // Output: the visible answer plus tokens spent emitting tool calls.
    output += w.outputTokens + tc * w.toolOutputTokens;

    history += w.inputTokens + w.outputTokens + tc * (w.toolResultTokens + w.toolOutputTokens);
  }

  return { prefixTokens, freshInput, output, turns };
}

// Dollar cost of ONE conversation on a given model.
export function conversationCost(w, model) {
  const t = conversationTokens(w);
  const M = 1e6;

  let prefixCost;
  let cacheState = "off";
  if (w.cacheEnabled) {
    const hit = clamp01(w.cacheHitRate);
    const hitCost = (t.prefixTokens * hit) * model.cacheRead / M;
    const missCost = (t.prefixTokens * (1 - hit)) * model.input * model.cacheWriteMult / M;
    prefixCost = hitCost + missCost;
    cacheState = "on";
  } else {
    prefixCost = t.prefixTokens * model.input / M;
  }

  const freshCost = t.freshInput * model.input / M;
  const outputCost = t.output * model.output / M;

  let total = prefixCost + freshCost + outputCost;
  // Retries re-run calls end-to-end.
  total *= 1 + Math.max(0, w.retryRate);
  // Batch traffic gets the provider's async discount.
  const batchMult = 1 - clamp01(w.batchFraction) * (model.batchDiscount || 0);
  total *= batchMult;

  return {
    tokens: t,
    prefixCost, freshCost, outputCost,
    total,
    cacheState,
  };
}

// What a naive per-token calculator reports: one pass over system+input per
// turn, no history, no tools, no retries, no cache economics.
export function naiveCost(w, model) {
  const M = 1e6;
  const turns = Math.max(1, Math.round(w.turns));
  const inTok = turns * (w.systemTokens + w.inputTokens);
  const outTok = turns * w.outputTokens;
  return (inTok * model.input + outTok * model.output) / M;
}

export function monthlyCost(w, model) {
  const per = conversationCost(w, model);
  const monthly = per.total * w.requestsPerDay * DAYS_PER_MONTH;
  const naiveMonthly = naiveCost(w, model) * w.requestsPerDay * DAYS_PER_MONTH;
  return {
    perConversation: per.total,
    monthly,
    naiveMonthly,
    multiplier: naiveMonthly > 0 ? monthly / naiveMonthly : 1,
    breakdown: per,
  };
}

// 12-month projection with compounding traffic growth.
export function projection(w, model, months = 12) {
  const base = monthlyCost(w, model).monthly;
  const out = [];
  for (let m = 0; m < months; m++) {
    out.push(base * Math.pow(1 + Math.max(0, w.growthRate), m));
  }
  return out;
}

function clamp01(x) {
  return Math.min(1, Math.max(0, x));
}
