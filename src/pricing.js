// TokenBurn pricing data — all prices are USD per 1M tokens.
// Sources verified 2026-07-07: provider docs (developers.openai.com, ai.google.dev,
// api-docs.deepseek.com, docs.x.ai) and Anthropic platform docs.
// cacheRead: price for a cached-prefix read. cacheWriteMult: multiplier on input
// price for writing the cache (Anthropic bills writes; others write free).
// batchDiscount: fraction off for batch/async API traffic (0.5 = 50% off).

export const PRICING_DATE = "2026-07-07";

export const MODELS = [
  // ---- Anthropic ----
  {
    id: "claude-fable-5", provider: "Anthropic", name: "Claude Fable 5",
    input: 10.00, output: 50.00, cacheRead: 1.00, cacheWriteMult: 1.25, batchDiscount: 0.5,
    tier: "frontier",
  },
  {
    id: "claude-opus-4-8", provider: "Anthropic", name: "Claude Opus 4.8",
    input: 5.00, output: 25.00, cacheRead: 0.50, cacheWriteMult: 1.25, batchDiscount: 0.5,
    tier: "frontier",
  },
  {
    id: "claude-sonnet-5", provider: "Anthropic", name: "Claude Sonnet 5",
    input: 3.00, output: 15.00, cacheRead: 0.30, cacheWriteMult: 1.25, batchDiscount: 0.5,
    tier: "mid", note: "Intro pricing $2/$10 through 2026-08-31",
  },
  {
    id: "claude-haiku-4-5", provider: "Anthropic", name: "Claude Haiku 4.5",
    input: 1.00, output: 5.00, cacheRead: 0.10, cacheWriteMult: 1.25, batchDiscount: 0.5,
    tier: "small",
  },
  // ---- OpenAI ----
  {
    id: "gpt-5.5", provider: "OpenAI", name: "GPT-5.5",
    input: 5.00, output: 30.00, cacheRead: 0.50, cacheWriteMult: 1.0, batchDiscount: 0.5,
    tier: "frontier",
  },
  {
    id: "gpt-5.4", provider: "OpenAI", name: "GPT-5.4",
    input: 2.50, output: 15.00, cacheRead: 0.25, cacheWriteMult: 1.0, batchDiscount: 0.5,
    tier: "mid",
  },
  {
    id: "gpt-5.4-mini", provider: "OpenAI", name: "GPT-5.4 mini",
    input: 0.75, output: 4.50, cacheRead: 0.075, cacheWriteMult: 1.0, batchDiscount: 0.5,
    tier: "small",
  },
  {
    id: "gpt-5.4-nano", provider: "OpenAI", name: "GPT-5.4 nano",
    input: 0.20, output: 1.25, cacheRead: 0.02, cacheWriteMult: 1.0, batchDiscount: 0.5,
    tier: "small",
  },
  // ---- Google ----
  {
    id: "gemini-3.5-flash", provider: "Google", name: "Gemini 3.5 Flash",
    input: 1.50, output: 9.00, cacheRead: 0.15, cacheWriteMult: 1.0, batchDiscount: 0.5,
    tier: "mid",
  },
  {
    id: "gemini-3.1-pro", provider: "Google", name: "Gemini 3.1 Pro",
    input: 2.00, output: 12.00, cacheRead: 0.20, cacheWriteMult: 1.0, batchDiscount: 0.5,
    tier: "frontier", note: "≤200K-token prompts; 2×/1.5× above",
  },
  {
    id: "gemini-3.1-flash-lite", provider: "Google", name: "Gemini 3.1 Flash-Lite",
    input: 0.25, output: 1.50, cacheRead: 0.025, cacheWriteMult: 1.0, batchDiscount: 0.5,
    tier: "small",
  },
  {
    id: "gemini-2.5-flash", provider: "Google", name: "Gemini 2.5 Flash",
    input: 0.30, output: 2.50, cacheRead: 0.03, cacheWriteMult: 1.0, batchDiscount: 0.5,
    tier: "small",
  },
  // ---- DeepSeek ----
  {
    id: "deepseek-v4-pro", provider: "DeepSeek", name: "DeepSeek V4 Pro",
    input: 0.435, output: 0.87, cacheRead: 0.003625, cacheWriteMult: 1.0, batchDiscount: 0,
    tier: "mid",
  },
  {
    id: "deepseek-v4-flash", provider: "DeepSeek", name: "DeepSeek V4 Flash",
    input: 0.14, output: 0.28, cacheRead: 0.0028, cacheWriteMult: 1.0, batchDiscount: 0,
    tier: "small",
  },
  // ---- xAI ----
  {
    id: "grok-4.3", provider: "xAI", name: "Grok 4.3",
    input: 1.25, output: 2.50, cacheRead: 0.20, cacheWriteMult: 1.0, batchDiscount: 0,
    tier: "mid",
  },
];

export function getModel(id) {
  return MODELS.find((m) => m.id === id);
}
