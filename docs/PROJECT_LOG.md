# Project Log

## 2026-07-07 — Inception to ship (single session)

**Opportunity research.** Scanned LLM cost tooling, privacy-first file tools,
micro-SaaS niches, and dev-tool gaps. Generic LLM price tables are saturated (10+
incumbents). Found validated, underserved adjacent pain: production LLM costs blow
past estimates because per-token tables don't model workloads (history growth,
retries, tool calls, caching). Chose **workload cost simulator**.

Rejected: price table (saturated), privacy file tools (VERT/FLINT/PDF24 own it),
Supabase backup SaaS (needs billing + trust, not shippable credibly in-session).

**Key decisions.**
- *Zero-dependency static site* — no build step, no backend, ~$0 run cost, trivially
  auditable, deploys anywhere. Rejected React/Next as over-engineering for one page.
- *Pure-function cost engine* (`calc.js`) separated from DOM — unit-testable, could be
  published as an npm package or CI check later (stage-4 revenue path).
- *Pricing as one dated data file* — staleness is the #1 product risk; made updates a
  5-minute, test-guarded edit.
- *Conversation model* — replays every API call a workload implies: quadratic history
  re-send, triangular tool-result re-reads within a turn, cache hit/miss split on the
  stable prefix, end-to-end retry multiplier, batch discount fraction. Documented in
  the on-page methodology; explicitly directional-not-billing-grade.
- *Honest multiplier* — with good caching the simulated bill can come in **under** the
  naive estimate; kept (green "under" state) rather than rigging the number to always
  alarm. Trust is the product.
- *Charts* — inline SVG following the dataviz skill: validated palette (light+dark),
  thin marks, direct end-labels on lines, hover tooltips, no dual axes.

**Verification.** 14/14 engine tests (node:test). Full-UI smoke test under jsdom:
controls, presets, table, callout, both charts, model-select and compare-checkbox
interactions all exercised. Sanity-checked outputs: 6-turn chatbot ≈ $0.06/conv on
Sonnet 5; agent preset shows 9.7× naive-vs-real gap and $6.7k/mo cache savings on
Opus 4.8.

**Pricing sources (verified 2026-07-07).** Anthropic platform docs; OpenAI
developers.openai.com/api/docs/pricing; Google ai.google.dev/gemini-api/docs/pricing;
DeepSeek api-docs.deepseek.com; xAI docs.x.ai. 15 models across 5 providers, incl.
cache read/write rates and batch discounts.
