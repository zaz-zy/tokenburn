import { MODELS, PRICING_DATE, getModel } from "./pricing.js";
import { DEFAULT_WORKLOAD, monthlyCost, projection } from "./calc.js";

// ---------- presets ----------
const PRESETS = {
  chatbot: {
    label: "Support chatbot",
    w: { requestsPerDay: 1000, turns: 6, systemTokens: 1500, inputTokens: 200, outputTokens: 400,
         toolCallsPerTurn: 0, toolResultTokens: 800, toolOutputTokens: 100,
         retryRate: 0.03, cacheEnabled: true, cacheHitRate: 0.8, batchFraction: 0, growthRate: 0.15 },
  },
  rag: {
    label: "RAG Q&A",
    w: { requestsPerDay: 2000, turns: 2, systemTokens: 1000, inputTokens: 3200, outputTokens: 350,
         toolCallsPerTurn: 0, toolResultTokens: 800, toolOutputTokens: 100,
         retryRate: 0.03, cacheEnabled: true, cacheHitRate: 0.5, batchFraction: 0, growthRate: 0.15 },
  },
  agent: {
    label: "Agent / workflow",
    w: { requestsPerDay: 300, turns: 4, systemTokens: 4000, inputTokens: 300, outputTokens: 350,
         toolCallsPerTurn: 3, toolResultTokens: 1200, toolOutputTokens: 120,
         retryRate: 0.05, cacheEnabled: true, cacheHitRate: 0.85, batchFraction: 0, growthRate: 0.2 },
  },
  extraction: {
    label: "Extraction pipeline",
    w: { requestsPerDay: 20000, turns: 1, systemTokens: 800, inputTokens: 2500, outputTokens: 400,
         toolCallsPerTurn: 0, toolResultTokens: 800, toolOutputTokens: 100,
         retryRate: 0.02, cacheEnabled: true, cacheHitRate: 0.9, batchFraction: 1, growthRate: 0.1 },
  },
  code: {
    label: "Code assistant",
    w: { requestsPerDay: 500, turns: 10, systemTokens: 6000, inputTokens: 500, outputTokens: 800,
         toolCallsPerTurn: 2, toolResultTokens: 1500, toolOutputTokens: 120,
         retryRate: 0.03, cacheEnabled: true, cacheHitRate: 0.9, batchFraction: 0, growthRate: 0.15 },
  },
};

// ---------- state ----------
const state = {
  w: { ...DEFAULT_WORKLOAD, ...PRESETS.chatbot.w },
  preset: "chatbot",
  selected: "claude-sonnet-5",
  compare: ["claude-sonnet-5", "gpt-5.4", "gemini-3.5-flash", "deepseek-v4-pro"],
  slots: {}, // modelId -> categorical slot index; color follows the entity
};
state.compare.forEach(assignSlot);

function assignSlot(id) {
  if (state.slots[id] !== undefined) return;
  const used = new Set(Object.values(state.slots));
  for (let i = 0; i < 5; i++) if (!used.has(i)) { state.slots[id] = i; return; }
}

// ---------- URL state ----------
const W_KEYS = Object.keys(DEFAULT_WORKLOAD);
function loadFromURL() {
  const p = new URLSearchParams(location.search);
  if (!p.size) return;
  for (const k of W_KEYS) {
    if (p.has(k)) {
      const v = k === "cacheEnabled" ? p.get(k) === "1" : parseFloat(p.get(k));
      if (k === "cacheEnabled" || Number.isFinite(v)) state.w[k] = v;
    }
  }
  if (p.has("sel") && getModel(p.get("sel"))) state.selected = p.get("sel");
  if (p.has("cmp")) {
    const ids = p.get("cmp").split(",").filter((id) => getModel(id)).slice(0, 5);
    if (ids.length) { state.compare = ids; state.slots = {}; ids.forEach(assignSlot); }
  }
  state.preset = null;
}
function toURL() {
  const p = new URLSearchParams();
  for (const k of W_KEYS) p.set(k, k === "cacheEnabled" ? (state.w[k] ? "1" : "0") : String(state.w[k]));
  p.set("sel", state.selected);
  p.set("cmp", state.compare.join(","));
  return `${location.origin}${location.pathname}?${p}`;
}

// ---------- formatting ----------
function fmtMoney(x) {
  if (x >= 100000) return "$" + (x / 1000).toFixed(0) + "k";
  if (x >= 10000) return "$" + (x / 1000).toFixed(1) + "k";
  if (x >= 100) return "$" + Math.round(x).toLocaleString("en-US");
  if (x >= 1) return "$" + x.toFixed(2);
  if (x >= 0.001) return "$" + x.toFixed(4);
  return "$" + x.toPrecision(2);
}
function fmtMult(m) { return (m >= 10 ? m.toFixed(0) : m.toFixed(1)) + "×"; }

// ---------- controls ----------
const FIELDS = [
  { h: "Traffic" },
  { k: "requestsPerDay", label: "Conversations / day", step: 100, min: 1 },
  { k: "turns", label: "Turns per conversation", step: 1, min: 1 },
  { k: "growthRate", label: "Monthly growth", pct: true },
  { h: "Tokens per turn" },
  { k: "systemTokens", label: "System prompt + static context", step: 100, min: 0 },
  { k: "inputTokens", label: "Fresh user input / retrieved docs", step: 50, min: 0 },
  { k: "outputTokens", label: "Model output", step: 50, min: 1 },
  { h: "Tool calls" },
  { k: "toolCallsPerTurn", label: "Tool calls per turn", step: 1, min: 0 },
  { k: "toolResultTokens", label: "Tokens per tool result", step: 100, min: 0 },
  { h: "Reliability & discounts" },
  { k: "retryRate", label: "Retry rate", pct: true },
  { k: "cacheEnabled", label: "Prompt caching", bool: true },
  { k: "cacheHitRate", label: "Cache hit rate", pct: true },
  { k: "batchFraction", label: "Traffic on batch API", pct: true },
];

function renderControls() {
  const el = document.getElementById("controls");
  el.innerHTML = "";
  for (const f of FIELDS) {
    if (f.h) {
      const h = document.createElement("h2");
      h.textContent = f.h;
      el.appendChild(h);
      continue;
    }
    const row = document.createElement("div");
    row.className = "field" + (f.bool ? " toggle" : "");
    const label = document.createElement("label");
    label.textContent = f.label;
    label.htmlFor = "f_" + f.k;
    const input = document.createElement("input");
    input.id = "f_" + f.k;
    if (f.bool) {
      input.type = "checkbox";
      input.checked = state.w[f.k];
      input.addEventListener("change", () => { state.w[f.k] = input.checked; onWorkloadChange(); });
    } else {
      input.type = "number";
      input.min = f.min ?? 0;
      if (f.pct) { input.max = f.k === "growthRate" ? 200 : 100; input.step = 1; input.value = Math.round(state.w[f.k] * 100); }
      else { input.step = f.step; input.value = state.w[f.k]; }
      input.addEventListener("input", () => {
        const v = parseFloat(input.value);
        if (!Number.isFinite(v)) return;
        state.w[f.k] = f.pct ? v / 100 : Math.max(f.min ?? 0, v);
        onWorkloadChange();
      });
    }
    row.appendChild(label);
    row.appendChild(input);
    el.appendChild(row);
  }
}

function onWorkloadChange() {
  state.preset = null;
  renderPresets();
  renderResults();
}

// ---------- presets bar ----------
function renderPresets() {
  const el = document.getElementById("presets");
  el.innerHTML = "";
  for (const [id, p] of Object.entries(PRESETS)) {
    const b = document.createElement("button");
    b.className = "preset" + (state.preset === id ? " active" : "");
    b.textContent = p.label;
    b.addEventListener("click", () => {
      state.preset = id;
      state.w = { ...DEFAULT_WORKLOAD, ...p.w };
      renderControls();
      renderPresets();
      renderResults();
    });
    el.appendChild(b);
  }
}

// ---------- results ----------
function computeAll() {
  return MODELS.map((m) => ({ model: m, r: monthlyCost(state.w, m) }))
    .sort((a, b) => a.r.monthly - b.r.monthly);
}

function renderResults() {
  const rows = computeAll();
  renderCallout(rows);
  renderTable(rows);
  renderBarChart(rows);
  renderLineChart();
}

function renderCallout(rows) {
  const sel = rows.find((x) => x.model.id === state.selected) ?? rows[0];
  const el = document.getElementById("callout");
  const over = sel.r.multiplier >= 1;
  el.innerHTML = `
    <div class="naive-line">A per-token calculator says
      <span class="model-name">${sel.model.name}</span> costs
      <b>${fmtMoney(sel.r.naiveMonthly)}/mo</b> for this workload.</div>
    <div class="real-line">Simulated real bill: ${fmtMoney(sel.r.monthly)}/mo
      <span class="mult ${over ? "over" : "under"}">(${fmtMult(sel.r.multiplier)} ${over ? "over" : "under"} the naive estimate)</span></div>
    <div class="naive-line">${fmtMoney(sel.r.perConversation)} per conversation ·
      ${Math.round(sel.r.breakdown.tokens.prefixTokens + sel.r.breakdown.tokens.freshInput).toLocaleString()} input +
      ${Math.round(sel.r.breakdown.tokens.output).toLocaleString()} output tokens each</div>`;
}

function renderTable(rows) {
  const t = document.getElementById("resultsTable");
  t.innerHTML = `<thead><tr>
    <th title="Show on the projection chart">📈</th><th>Model</th>
    <th>Per conv.</th><th>Monthly</th><th>Naive</th><th>vs naive</th>
  </tr></thead>`;
  const tb = document.createElement("tbody");
  for (const { model, r } of rows) {
    const tr = document.createElement("tr");
    if (model.id === state.selected) tr.className = "sel";
    const cmp = state.compare.includes(model.id);
    tr.innerHTML = `
      <td><input type="checkbox" ${cmp ? "checked" : ""} aria-label="Compare ${model.name}"></td>
      <td class="model" title="${model.note ?? "Click to feature this model"}">${model.name} <span class="prov">· ${model.provider}</span></td>
      <td>${fmtMoney(r.perConversation)}</td>
      <td><b>${fmtMoney(r.monthly)}</b></td>
      <td>${fmtMoney(r.naiveMonthly)}</td>
      <td>${fmtMult(r.multiplier)}</td>`;
    tr.querySelector("input").addEventListener("change", (e) => {
      if (e.target.checked) {
        if (state.compare.length >= 5) { e.target.checked = false; return; }
        state.compare.push(model.id);
        assignSlot(model.id);
      } else {
        state.compare = state.compare.filter((id) => id !== model.id);
        delete state.slots[model.id];
      }
      renderLineChart();
    });
    tr.querySelector(".model").addEventListener("click", () => {
      state.selected = model.id;
      renderResults();
    });
    tb.appendChild(tr);
  }
  t.appendChild(tb);
}

// ---------- charts ----------
const tooltip = document.getElementById("tooltip");
function showTip(html, x, y) {
  tooltip.innerHTML = html;
  tooltip.style.display = "block";
  tooltip.style.left = x + "px";
  tooltip.style.top = y + "px";
}
function hideTip() { tooltip.style.display = "none"; }

const NS = "http://www.w3.org/2000/svg";
function svgEl(tag, attrs) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
}

function renderBarChart(rows) {
  const holder = document.getElementById("barChart");
  holder.innerHTML = "";
  const W = 680, rowH = 26, padL = 170, padR = 80, padT = 6;
  const H = padT + rows.length * rowH + 10;
  const max = Math.max(...rows.map((x) => x.r.monthly));
  const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, width: "100%", role: "img",
    "aria-label": "Monthly cost by model, horizontal bar chart" });

  rows.forEach(({ model, r }, i) => {
    const y = padT + i * rowH;
    const w = Math.max(2, (r.monthly / max) * (W - padL - padR));
    const name = svgEl("text", { x: padL - 8, y: y + rowH / 2 + 4, "text-anchor": "end" });
    name.textContent = model.name;
    svg.appendChild(name);
    const bar = svgEl("rect", {
      x: padL, y: y + 4, width: w, height: rowH - 10, rx: 4,
      fill: model.id === state.selected ? "var(--accent)" : "color-mix(in srgb, var(--accent) 55%, var(--surface))",
    });
    bar.addEventListener("mousemove", (e) =>
      showTip(`${model.name}<br><b>${fmtMoney(r.monthly)}/mo</b> · ${fmtMoney(r.perConversation)}/conv`, e.clientX, e.clientY));
    bar.addEventListener("mouseleave", hideTip);
    svg.appendChild(bar);
    const val = svgEl("text", { x: padL + w + 6, y: y + rowH / 2 + 4, class: "val" });
    val.textContent = fmtMoney(r.monthly);
    svg.appendChild(val);
  });
  holder.appendChild(svg);
}

function renderLineChart() {
  const holder = document.getElementById("lineChart");
  holder.innerHTML = "";
  const ids = state.compare.filter((id) => getModel(id));
  if (!ids.length) { holder.innerHTML = '<p class="sub">Check models in the table to compare.</p>'; return; }

  const series = ids.map((id) => ({
    model: getModel(id),
    slot: state.slots[id] ?? 0,
    data: projection(state.w, getModel(id), 12),
  }));
  const W = 680, H = 260, padL = 56, padR = 120, padT = 12, padB = 26;
  const max = Math.max(...series.flatMap((s) => s.data)) * 1.05;
  const x = (m) => padL + (m / 11) * (W - padL - padR);
  const y = (v) => padT + (1 - v / max) * (H - padT - padB);
  const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, width: "100%", role: "img",
    "aria-label": "12 month cost projection line chart" });

  // gridlines + y ticks
  for (let i = 0; i <= 4; i++) {
    const v = (max / 4) * i;
    svg.appendChild(svgEl("line", { x1: padL, x2: W - padR, y1: y(v), y2: y(v),
      stroke: "var(--grid)", "stroke-width": 1 }));
    const t = svgEl("text", { x: padL - 6, y: y(v) + 4, "text-anchor": "end" });
    t.textContent = fmtMoney(v);
    svg.appendChild(t);
  }
  // x labels
  for (const m of [0, 3, 6, 9, 11]) {
    const t = svgEl("text", { x: x(m), y: H - 8, "text-anchor": "middle" });
    t.textContent = "M" + (m + 1);
    svg.appendChild(t);
  }

  const colors = ["var(--s1)", "var(--s2)", "var(--s3)", "var(--s4)", "var(--s5)"];
  for (const s of series) {
    const c = colors[s.slot % colors.length];
    const d = s.data.map((v, m) => `${m ? "L" : "M"}${x(m).toFixed(1)},${y(v).toFixed(1)}`).join("");
    svg.appendChild(svgEl("path", { d, fill: "none", stroke: c, "stroke-width": 2,
      "stroke-linejoin": "round", "stroke-linecap": "round" }));
    // direct end label (doubles as legend with the color dot)
    const ey = y(s.data[11]);
    svg.appendChild(svgEl("circle", { cx: x(11), cy: ey, r: 3.5, fill: c,
      stroke: "var(--surface)", "stroke-width": 2 }));
    const label = svgEl("text", { x: x(11) + 8, y: ey + 4, class: "endlabel" });
    label.textContent = s.model.name;
    svg.appendChild(label);
  }

  // hover: nearest month column
  const hitZone = svgEl("rect", { x: padL, y: 0, width: W - padL - padR, height: H, fill: "transparent" });
  const cursor = svgEl("line", { y1: padT, y2: H - padB, stroke: "var(--baseline)",
    "stroke-width": 1, "stroke-dasharray": "3,3", visibility: "hidden" });
  svg.appendChild(cursor);
  hitZone.addEventListener("mousemove", (e) => {
    const rect = svg.getBoundingClientRect();
    const scale = W / rect.width;
    const mx = (e.clientX - rect.left) * scale;
    const m = Math.max(0, Math.min(11, Math.round(((mx - padL) / (W - padL - padR)) * 11)));
    cursor.setAttribute("x1", x(m)); cursor.setAttribute("x2", x(m));
    cursor.setAttribute("visibility", "visible");
    const lines = series
      .slice().sort((a, b) => b.data[m] - a.data[m])
      .map((s) => `${s.model.name}: <b>${fmtMoney(s.data[m])}</b>`).join("<br>");
    showTip(`Month ${m + 1}<br>${lines}`, e.clientX, e.clientY);
  });
  hitZone.addEventListener("mouseleave", () => { cursor.setAttribute("visibility", "hidden"); hideTip(); });
  svg.appendChild(hitZone);
  holder.appendChild(svg);
}

// ---------- share ----------
document.getElementById("shareBtn").addEventListener("click", async () => {
  const url = toURL();
  history.replaceState(null, "", url);
  try { await navigator.clipboard.writeText(url); } catch { /* clipboard blocked; URL bar updated */ }
  const note = document.getElementById("shareNote");
  note.classList.add("show");
  setTimeout(() => note.classList.remove("show"), 2000);
});

// ---------- boot ----------
document.getElementById("priceDate").textContent = "Prices as of " + PRICING_DATE;
document.getElementById("priceDate2").textContent = PRICING_DATE;
loadFromURL();
renderPresets();
renderControls();
renderResults();
