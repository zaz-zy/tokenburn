import test from "node:test";
import assert from "node:assert/strict";
import {
  conversationTokens, conversationCost, naiveCost, monthlyCost, projection,
  DEFAULT_WORKLOAD, DAYS_PER_MONTH,
} from "../src/calc.js";
import { MODELS, getModel } from "../src/pricing.js";

const simpleModel = {
  id: "test", input: 1.0, output: 2.0, cacheRead: 0.1, cacheWriteMult: 1.25, batchDiscount: 0.5,
};

function w(overrides) {
  return { ...DEFAULT_WORKLOAD, ...overrides };
}

test("pricing data is sane", () => {
  assert.ok(MODELS.length >= 10);
  for (const m of MODELS) {
    assert.ok(m.input > 0 && m.output > 0, m.id);
    assert.ok(m.cacheRead < m.input, `${m.id} cache read must be cheaper than input`);
    assert.ok(m.output >= m.input, `${m.id} output should cost >= input`);
    assert.ok(m.cacheWriteMult >= 1, m.id);
    assert.ok(m.batchDiscount >= 0 && m.batchDiscount <= 0.5, m.id);
  }
  assert.equal(getModel("claude-opus-4-8").input, 5.0);
});

test("single turn, no tools: tokens are exactly system+input / output", () => {
  const t = conversationTokens(w({ turns: 1, systemTokens: 1000, inputTokens: 200, outputTokens: 300, toolCallsPerTurn: 0 }));
  assert.equal(t.prefixTokens, 1000);
  assert.equal(t.freshInput, 200);
  assert.equal(t.output, 300);
});

test("multi-turn history grows quadratically", () => {
  // 3 turns, system=0, in=100, out=100, no tools.
  // Turn1: prefix 0, fresh 100. Turn2: prefix 200 (history), fresh 100. Turn3: prefix 400.
  const t = conversationTokens(w({ turns: 3, systemTokens: 0, inputTokens: 100, outputTokens: 100, toolCallsPerTurn: 0 }));
  assert.equal(t.prefixTokens, 0 + 200 + 400);
  assert.equal(t.freshInput, 300);
  assert.equal(t.output, 300);
});

test("tool calls multiply context passes", () => {
  // 1 turn, system=1000, in=0, out=0 visible, 2 tool calls of 100 result / 10 output.
  const t = conversationTokens(w({
    turns: 1, systemTokens: 1000, inputTokens: 0, outputTokens: 0,
    toolCallsPerTurn: 2, toolResultTokens: 100, toolOutputTokens: 10,
  }));
  // 3 calls re-read the 1000-token system prompt.
  // Tool results: 2 fresh reads (200) + triangular re-read (2*1/2 * 100 = 100 prefix).
  assert.equal(t.prefixTokens, 3000 + 100);
  assert.equal(t.freshInput, 200);
  assert.equal(t.output, 20);
});

test("cache-off bills prefix at full input price", () => {
  const wl = w({ turns: 1, systemTokens: 1_000_000, inputTokens: 0, outputTokens: 0, toolCallsPerTurn: 0, retryRate: 0, cacheEnabled: false, batchFraction: 0 });
  const c = conversationCost(wl, simpleModel);
  assert.ok(Math.abs(c.total - 1.0) < 1e-9); // 1M tokens at $1/M
});

test("cache-on with 100% hit rate bills prefix at cacheRead", () => {
  const wl = w({ turns: 1, systemTokens: 1_000_000, inputTokens: 0, outputTokens: 0, toolCallsPerTurn: 0, retryRate: 0, cacheEnabled: true, cacheHitRate: 1, batchFraction: 0 });
  const c = conversationCost(wl, simpleModel);
  assert.ok(Math.abs(c.total - 0.1) < 1e-9);
});

test("cache-on with 0% hit rate bills prefix at write premium", () => {
  const wl = w({ turns: 1, systemTokens: 1_000_000, inputTokens: 0, outputTokens: 0, toolCallsPerTurn: 0, retryRate: 0, cacheEnabled: true, cacheHitRate: 0, batchFraction: 0 });
  const c = conversationCost(wl, simpleModel);
  assert.ok(Math.abs(c.total - 1.25) < 1e-9);
});

test("retries scale total linearly", () => {
  const base = conversationCost(w({ retryRate: 0 }), simpleModel).total;
  const retried = conversationCost(w({ retryRate: 0.5 }), simpleModel).total;
  assert.ok(Math.abs(retried - base * 1.5) < 1e-9);
});

test("full batch traffic halves cost on 50%-discount models", () => {
  const base = conversationCost(w({ batchFraction: 0 }), simpleModel).total;
  const batched = conversationCost(w({ batchFraction: 1 }), simpleModel).total;
  assert.ok(Math.abs(batched - base * 0.5) < 1e-9);
});

test("batch has no effect on models without a discount", () => {
  const m = { ...simpleModel, batchDiscount: 0 };
  const base = conversationCost(w({ batchFraction: 0 }), m).total;
  const batched = conversationCost(w({ batchFraction: 1 }), m).total;
  assert.equal(batched, base);
});

test("naive cost ignores history/tools/retries and undercounts", () => {
  const wl = w({ turns: 8, toolCallsPerTurn: 2, retryRate: 0.05, cacheEnabled: false });
  const real = conversationCost(wl, simpleModel).total;
  const naive = naiveCost(wl, simpleModel);
  assert.ok(real > naive * 1.5, `real ${real} should dwarf naive ${naive}`);
});

test("monthly math and multiplier", () => {
  const wl = w({ requestsPerDay: 100 });
  const m = monthlyCost(wl, simpleModel);
  assert.ok(Math.abs(m.monthly - m.perConversation * 100 * DAYS_PER_MONTH) < 1e-9);
  assert.ok(m.multiplier > 0);
  // With caching disabled the real cost always meets or exceeds the naive estimate.
  const noCache = monthlyCost(w({ requestsPerDay: 100, cacheEnabled: false }), simpleModel);
  assert.ok(noCache.multiplier >= 1);
});

test("projection compounds growth", () => {
  const wl = w({ growthRate: 0.1 });
  const p = projection(wl, simpleModel, 12);
  assert.equal(p.length, 12);
  assert.ok(Math.abs(p[11] / p[0] - Math.pow(1.1, 11)) < 1e-9);
});

test("zero-growth projection is flat", () => {
  const p = projection(w({ growthRate: 0 }), simpleModel, 6);
  assert.ok(p.every((v) => Math.abs(v - p[0]) < 1e-9));
});
