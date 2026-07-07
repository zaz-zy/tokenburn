# TokenBurn — Business Plan

## Positioning

**Category:** developer tool / cost-planning utility
**Tagline:** *Know what your AI feature actually costs — before the invoice does.*
**Wedge:** every competitor (Helicone, PricePerToken, CostGoat, Morph, iternal) is a
per-token **price table**. TokenBurn is a **workload simulator**. Price tables answer
"what does a token cost?"; TokenBurn answers "what will my chatbot / agent / pipeline
cost at 1,000 users a day, six months from now?" — the question engineers get asked in
planning meetings and answer wrong (validated pain: production LLM bills routinely land
5–10× over estimates because of history growth, retries, and tool calls).

**Proof point baked into the product:** the agent preset shows a naive estimate of
$1.1k/mo vs a simulated $10.7k/mo (9.7×), and quantifies that prompt caching saves
$6.7k/mo. Screenshot-ready, shareable via URL.

## Target users

1. Engineers scoping an AI feature (pre-build estimate for a planning doc)
2. Eng leads / founders sanity-checking runway impact of an AI product line
3. FinOps / platform teams choosing a model tier or negotiating provider spend

## Revenue model (in order of activation)

| Stage | Mechanism | Realistic monthly |
|---|---|---|
| 1. Launch | None — earn traffic + backlinks | $0 |
| 2. Sponsorship | One provider-neutral sponsor slot (LLM-ops tools: gateway, observability, caching vendors — their buyer is literally on this page) | $200–$1,500 |
| 3. Pro tier | Saved scenarios, side-by-side scenario diff, CSV/PDF export for planning docs, private pricing (negotiated rates), team links | $9/mo or $49/mo team |
| 4. API | Cost-simulation endpoint for CI ("fail the build if projected cost regression > X%") | usage-priced |

Run cost is ~$0 (static hosting), so every stage is margin.

## Customer acquisition

- **Launch:** Show HN ("TokenBurn – your LLM price calculator is lying to you"),
  r/LocalLLaMA, r/OpenAI, X/Twitter dev community. The 9.7× example is the hook.
- **SEO:** "llm cost calculator", "claude api cost", "gpt-5 pricing calculator",
  "agent api cost" — high-intent, currently served by thin price tables. Methodology
  section targets long-tail ("why is my openai bill so high").
- **Shareability:** URL state makes every estimate a link that markets the tool inside
  companies (engineer sends estimate to their lead).
- **Freshness loop:** provider price changes are news events; updating same-day and
  posting "X just cut prices — here's what it does to a real workload" compounds SEO.

## Competition & moat

Incumbents monetize observability, not the calculator — their calc pages are static
lead-gen and structurally under-invested. Moat is thin (it's a calculator), so the
defensible assets are: the domain/SEO position, the freshness cadence, and Pro-tier
scenario data (saved workloads create switching costs).

## Risks

1. **Pricing staleness** → single dated data file, tests validate every entry, update
   takes 5 minutes.
2. **Providers change billing structure** (e.g. new cache tiers) → engine is pure
   functions with tests; structural changes are a day, not a rewrite.
3. **Low willingness to pay** → acceptable; stage 2 (sponsorship) monetizes traffic
   without any user paying.
4. **Accuracy criticism** → methodology is published and conservative; positioned as
   directional planning, not billing reconciliation.

## Valuation frame (if successful)

Comparable micro-tools with strong SEO positions in dev niches sell for 30–40×
monthly profit on micro-acquisition markets. At $1.5k/mo (sponsor + small Pro base):
~$45–60k asset. Upside path is becoming the canonical "AI feature cost planning" tool
and expanding into CI cost-regression checks (stage 4), which is a real budget line.

## Launch checklist

- [x] Product built, tested, deployed
- [x] Methodology page (trust + SEO)
- [x] OG tags for social sharing
- [ ] Custom domain (suggest: tokenburn.dev)
- [ ] Plausible/umami analytics (privacy-friendly, no cookie banner)
- [ ] Show HN post + 2 subreddit posts
- [ ] Price-change monitoring (weekly cron: re-verify provider pricing pages)
