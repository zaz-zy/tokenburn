# 🔥 TokenBurn

**LLM workload cost simulator** — know what your AI feature actually costs, before the invoice does.

**Live: https://tokenburn-app.vercel.app**

Per-token price tables answer "what does a token cost?" TokenBurn answers the question that
actually matters: **"what will my feature cost in production?"** It simulates the multipliers
that blow up real bills:

- **Conversation history growth** — every turn re-sends the whole history, so input tokens
  grow quadratically with turn count
- **Tool-call fan-out** — each tool round-trip is a full extra pass over the context
- **Prompt-cache economics** — hits at the provider's cache-read rate, misses at the write rate
- **Retries**, **batch-API discounts**, and **12-month compounding traffic growth**

Compare the result across 15 models from Anthropic, OpenAI, Google, DeepSeek, and xAI —
and against the naive per-token estimate, so you can see the gap before finance does.

Example (agent workload, 300 runs/day, 3 tool calls/turn, Claude Opus 4.8):
a naive calculator says **$1,105/mo**. The simulated real bill is **$10,664/mo (9.7×)** —
and enabling prompt caching saves **$6,719/mo**. That's the class of decision TokenBurn
is built to inform.

## Run it

It's a zero-dependency static site. Any static server works:

```sh
cd src && python -m http.server 8000
# open http://localhost:8000
```

## Test

The cost engine is pure functions with a Node test suite:

```sh
node --test test/calc.test.mjs
```

## Deploy

Deploys anywhere static files go. For Vercel:

```sh
cd src && vercel deploy --prod
```

(`src/vercel.json` carries the security headers.)

## Updating prices

All pricing lives in [`src/pricing.js`](src/pricing.js) — one dated, sourced data file.
Update the numbers, bump `PRICING_DATE`, run the tests (they sanity-check every entry),
ship.

## Project structure

```
src/
  index.html    page shell + methodology copy
  style.css     theme (light/dark via prefers-color-scheme)
  app.js        UI: controls, results table, SVG charts, URL share-state
  calc.js       cost engine — pure functions, no DOM
  pricing.js    dated pricing data for 15 models / 5 providers
test/
  calc.test.mjs engine + pricing-data test suite
docs/
  BUSINESS.md   monetization, launch plan, positioning
  PROJECT_LOG.md decision log
```

## Methodology & disclaimers

See the "How the simulation works" section on the page. Estimates are directional,
not billing-grade: token counts vary by tokenizer/content, and long-context surcharges
(e.g. Gemini >200K prompts) are not modeled. Always validate against your own usage.

## License

MIT
