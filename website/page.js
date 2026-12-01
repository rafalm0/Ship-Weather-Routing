// Charts and the interactive route map of the one-page site. `D` is runs/page_data.json.
"use strict";
const $ = (selector) => document.querySelector(selector);
const NS = "http://www.w3.org/2000/svg";
function S(tag, attributes, parent, text) {             // create an SVG element
  const node = document.createElementNS(NS, tag);
  for (const key in attributes) node.setAttribute(key, attributes[key]);
  if (text != null) node.textContent = text;
  if (parent) parent.appendChild(node);
  return node;
}
const fmt = (x, d = 2) => (x == null || !isFinite(x) ? "–" : x.toFixed(d).replace("-", "−"));
const sgn = (x, d = 2) => (x == null || !isFinite(x) ? "–" : (x > 0 && +x.toFixed(d) !== 0 ? "+" : "") + fmt(x, d));
const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || "#333";

const C = {   // controllers: label in tables, short label in charts, colour
  myopic: { label: "Myopic rule: best speed towards the port, one edge at a time", short: "Myopic rule", color: "--myopic" },
  replan_when_blocked: { label: "Route planned in port on the weather at departure", short: "Plan on departure weather", color: "--plan" },
  mpc_persistence: { label: "MPC: re-plan at every node, weather assumed to persist", short: "MPC, persistence", color: "--mpc" },
  plan: { label: "Operators' baseline: route planned in port on the forecast, re-planned when blocked", short: "Plan on the forecast", color: "--plan" },
  mpc: { label: "MPC, weather assumed to persist (ignores the forecast)", short: "MPC, persistence", color: "--mpc" },
  forecast: { label: "MPC on the forecast (trusts it fully)", short: "MPC on the forecast", color: "--fc" },
  fixed: { label: "Blend of the two with one fixed trust", short: "Fixed trust", color: "--fixed" },
  skill: { label: "Blend, trust set by a hand-made rule from the forecast's observed skill", short: "Skill rule", color: "--skill" },
  learned: { label: "Blend with learned trust (this project)", short: "Learned trust", color: "--learned" },
  told: { label: "Reference that is told σ: the best fixed trust for each σ", short: "Told σ", color: "--told" },
  oracle: { label: "Oracle (knows the future weather)", short: "Oracle", color: "--oracle" },
};
const SIGMA_WORDS = { 0.25: "good: a 12-hour forecast is typically 3 hours early or late", 0.5: "fair: a 12-hour forecast is typically 6 hours off",
  1: "poor: the timing error is typically as large as the lead time", 2: "bad: the timing error is twice the lead time",
  4: "very bad: the weather shown is nearly unrelated to what comes", 8: "useless: the weather shown is unrelated to what comes" };

// Numbers in the text: <span data-n="by.learned.all|2"> = path into D | decimals | "+" for a sign
function fillNumbers() {
  document.querySelectorAll("[data-n]").forEach((span) => {
    const [path, decimals, option] = span.getAttribute("data-n").split("|");
    let value = D;
    for (const key of path.split(".")) value = value == null ? null : value[key];
    if (typeof value !== "number") { span.textContent = "?"; span.className = "missing"; console.error("missing number: " + path); return; }
    span.textContent = option === "+" ? sgn(value, +decimals) : fmt(value, +decimals);
  });
}

// ---------------------------------------------------------------- dots with intervals (one row per controller)
function dotChart(target, rows, label) {       // rows: [{key, value, lo, hi}]
  const W = 680, rowH = 30, left = 200, right = 70, top = 8, H = top + rows.length * rowH + 34;
  const max = Math.max(...rows.map((r) => r.hi)) * 1.05, X = (v) => left + (W - left - right) * v / max;
  const svg = S("svg", { viewBox: `0 0 ${W} ${H}`, width: "100%", role: "img" }, $(target));
  for (let v = 0; v <= max; v += max > 8 ? 2 : 1) {
    S("line", { x1: X(v), x2: X(v), y1: top, y2: H - 30, stroke: v === 0 ? css("--oracle") : "#e6e9ee", "stroke-width": v === 0 ? 2 : 1 }, svg);
    S("text", { x: X(v), y: H - 16, "text-anchor": "middle", fill: "#5d6b7a" }, svg, String(v));
  }
  S("text", { x: X(0) + 5, y: H - 34, fill: css("--oracle") }, svg, "oracle");
  S("text", { x: (left + W - right) / 2, y: H - 2, "text-anchor": "middle", fill: "#5d6b7a" }, svg, label);
  rows.forEach((r, i) => {
    const y = top + rowH * (i + 0.5), color = css(C[r.key].color);
    S("text", { x: left - 10, y: y + 4, "text-anchor": "end" }, svg, C[r.key].short);
    S("line", { x1: X(r.lo), x2: X(r.hi), y1: y, y2: y, stroke: color, "stroke-width": 5, "stroke-linecap": "round", opacity: 0.4 }, svg);
    S("circle", { cx: X(r.value), cy: y, r: 6, fill: color }, svg);
    S("text", { x: X(r.hi) + 8, y: y + 4, fill: color, "font-weight": 600 }, svg, fmt(r.value, 1) + " %");
  });
}

// ---------------------------------------------------------------- mean result against the error level sigma
const SHOWN = ["plan", "mpc", "forecast", "fixed", "learned"].filter((k) => D.by[k]);
function sigmaChart(target, marked) {
  const box = $(target); box.innerHTML = "";
  const W = 520, H = 300, ml = 44, mr = 128, mt = 12, mb = 44, n = D.noises.length;
  const hi = Math.max(...SHOWN.flatMap((k) => D.by[k].noise)) * 1.04;
  const X = (i) => ml + (W - ml - mr) * i / (n - 1), Y = (y) => mt + (H - mt - mb) * (hi - y) / hi;
  const svg = S("svg", { viewBox: `0 0 ${W} ${H}`, width: "100%", role: "img" }, box);
  for (let y = 0; y <= hi; y += hi > 12 ? 4 : 2) { S("line", { x1: ml, x2: W - mr, y1: Y(y), y2: Y(y), stroke: "#e6e9ee" }, svg); S("text", { x: ml - 6, y: Y(y) + 4, "text-anchor": "end", fill: "#5d6b7a" }, svg, String(y)); }
  if (marked != null) S("rect", { x: X(marked) - 13, y: mt, width: 26, height: H - mt - mb, fill: "#16263d", opacity: 0.07 }, svg);
  D.noises.forEach((s, i) => S("text", { x: X(i), y: H - mb + 16, "text-anchor": "middle", fill: "#5d6b7a", "font-weight": i === marked ? 700 : 400 }, svg, String(s)));
  S("text", { x: (ml + W - mr) / 2, y: H - 6, "text-anchor": "middle", fill: "#5d6b7a" }, svg, "forecast error σ  (good → useless)");
  S("text", { x: 12, y: (mt + H - mb) / 2, "text-anchor": "middle", fill: "#5d6b7a", transform: `rotate(-90 12 ${(mt + H - mb) / 2})` }, svg, "time above the oracle (%)");
  const ends = SHOWN.map((k) => ({ k, y: Y(D.by[k].noise[n - 1]) })).sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) ends[i].y = Math.max(ends[i].y, ends[i - 1].y + 13);      // labels must not overlap
  SHOWN.forEach((k) => {
    const v = D.by[k].noise, color = css(C[k].color), bold = k === "learned";
    S("path", { d: v.map((y, i) => (i ? "L" : "M") + X(i).toFixed(1) + " " + Y(y).toFixed(1)).join(""), fill: "none", stroke: color, "stroke-width": bold ? 3 : 2 }, svg);
    v.forEach((y, i) => S("circle", { cx: X(i), cy: Y(y), r: i === marked ? 5 : 3, fill: color, stroke: "#fff", "stroke-width": 1 }, svg));
    S("text", { x: W - mr + 8, y: ends.find((e) => e.k === k).y + 4, fill: color, "font-weight": bold ? 700 : 500 }, svg, C[k].short);
  });
}

function resultsTable(target) {
  const keys = ["plan", "mpc", "forecast", "fixed", "skill", "learned", "told"].filter((k) => D.by[k]);
  let html = `<thead><tr><th>Controller</th>${D.noises.map((s) => `<th>σ = ${s}</th>`).join("")}<th>All σ <span class="ci">[95 % interval]</span></th><th>Learned trust ahead by <span class="ci">[95 % interval]</span></th></tr></thead><tbody>`;
  keys.forEach((k) => {
    const r = D.by[k], g = D.gains[k], best = (i) => keys.filter((x) => x !== "told").every((x) => D.by[x].noise[i] >= r.noise[i] - 1e-9);
    html += `<tr${k === "learned" ? ' class="us"' : ""}><td><span class="dot" style="background:var(${C[k].color})"></span>${C[k].label}</td>`
      + r.noise.map((v, i) => `<td>${k !== "told" && best(i) ? "<b>" + fmt(v, 2) + "</b>" : fmt(v, 2)}</td>`).join("")
      + `<td>${fmt(r.all, 2)} <span class="ci">[${fmt(r.lo, 2)}, ${fmt(r.hi, 2)}]</span></td>`
      + `<td>${g ? sgn(g.all.ahead_pp, 2) + ` <span class="ci">[${fmt(g.all.lo, 2)}, ${fmt(g.all.hi, 2)}]</span>` : "–"}</td></tr>`;
  });
  $(target).innerHTML = html + "</tbody>";
}

// ---------------------------------------------------------------- interactive figure: one voyage, one error level
const state = { voyage: 0, sigma: 2 };
const G = D.graph, meanLat = G.lat.reduce((a, b) => a + b, 0) / G.lat.length, kx = Math.cos(meanLat * Math.PI / 180);
const lonMin = Math.min(...G.lon), lonMax = Math.max(...G.lon), latMin = Math.min(...G.lat), latMax = Math.max(...G.lat);
const MAP = { w: 720, pad: 14 };
MAP.scale = (MAP.w - 2 * MAP.pad) / ((lonMax - lonMin) * kx);
MAP.h = Math.round((latMax - latMin) * MAP.scale + 2 * MAP.pad);
const PX = (node) => MAP.pad + (G.lon[node] - lonMin) * kx * MAP.scale, PY = (node) => MAP.pad + (latMax - G.lat[node]) * MAP.scale;
const portName = (code) => D.ports[code].name;
const dateOf = (atd) => `${atd.slice(0, 4)}-${atd.slice(4, 6)}-${atd.slice(6, 8)}`;
const voyageName = (v) => `${dateOf(v.atd)}  ${portName(v.start)} → ${portName(v.arrival)}`;
const above = (run, v) => (run.cost == null || v.oracle.cost == null ? null : 100 * (run.cost / v.oracle.cost - 1));
const runOf = (v, key) => (key === "oracle" ? v.oracle : key === "mpc" ? v.mpc : v.runs[key][state.sigma]);
const MAP_KEYS = ["plan", "forecast", "mpc", "oracle", "learned"].filter((k) => k === "oracle" || k === "mpc" || D.by[k]);

function drawSea() {
  const svg = $("#map"); svg.setAttribute("viewBox", `0 0 ${MAP.w} ${MAP.h}`);
  const cell = Math.max(3, MAP.scale / 15 * 1.02);        // the grid has 15 nodes per degree of latitude
  let d = "";
  for (let i = 0; i < G.lat.length; i++) d += `M${(PX(i) - cell * kx / 2).toFixed(1)} ${(PY(i) - cell / 2).toFixed(1)}h${(cell * kx).toFixed(1)}v${cell.toFixed(1)}h${(-cell * kx).toFixed(1)}z`;
  S("rect", { x: 0, y: 0, width: MAP.w, height: MAP.h, fill: "#ece8dc" }, svg);
  S("path", { d, fill: "#dceaf5" }, svg);
  S("g", { id: "routes" }, svg);
}
const routePath = (path) => path.map((n, i) => (i ? "L" : "M") + PX(n).toFixed(1) + " " + PY(n).toFixed(1)).join("");
function drawRoutes() {
  const v = D.voyages[state.voyage], g = $("#routes"); g.innerHTML = "";
  MAP_KEYS.forEach((key) => {
    if (!$(`#show-${key}`).checked) return;
    S("path", { d: routePath(runOf(v, key).path), fill: "none", stroke: css(C[key].color), "stroke-width": key === "learned" ? 3.5 : 2.2,
                "stroke-linejoin": "round", "stroke-linecap": "round", "stroke-dasharray": key === "oracle" ? "5 4" : "none", opacity: key === "learned" ? 1 : 0.9 }, g);
  });
  for (const code of [v.start, v.arrival]) {
    const n = D.ports[code].node, right = PX(n) < MAP.w / 2;
    S("circle", { cx: PX(n), cy: PY(n), r: 5, fill: "#111", stroke: "#fff", "stroke-width": 1.5 }, g);
    S("text", { x: PX(n) + (right ? 9 : -9), y: PY(n) - 8, "text-anchor": right ? "start" : "end", "font-weight": 650, stroke: "#fff", "stroke-width": 3, "paint-order": "stroke" }, g, portName(code) + (code === v.start ? " (start)" : ""));
  }
}
function drawReadout() {
  const v = D.voyages[state.voyage], unit = D.cost_unit, w = v.runs.learned ? v.runs.learned[state.sigma].w : [];
  let html = `<thead><tr><th>This voyage, this forecast</th><th>Time (${unit})</th><th>Above the oracle</th></tr></thead><tbody>`;
  ["plan", "mpc", "forecast", "fixed", "learned", "oracle"].filter((k) => k === "oracle" || k === "mpc" || v.runs[k]).forEach((key) => {
    const run = runOf(v, key);
    html += `<tr${key === "learned" ? ' class="us"' : ""}><td><span class="dot" style="background:var(${C[key].color})"></span>${C[key].short}</td><td>${run.cost == null ? "did not arrive" : fmt(run.cost, 2)}</td><td>${run.cost == null ? "–" : sgn(above(run, v), 2) + " %"}</td></tr>`;
  });
  $("#readout").innerHTML = html + "</tbody>";
  const mean = w.length ? w.reduce((a, b) => a + b, 0) / w.length : null;
  $("#verdict").innerHTML = mean == null ? "" : `Mean trust of the learned controller on this voyage: <b>${fmt(mean, 2)}</b> (0 = ignore the forecast, 1 = follow it).`;
  $("#sigma-value").textContent = String(D.noises[state.sigma]);
  $("#sigma-words").textContent = SIGMA_WORDS[D.noises[state.sigma]] || "";
}
function trustChart() {
  const box = $("#chart-trust"); box.innerHTML = "";
  const v = D.voyages[state.voyage]; if (!v.runs.learned) return;
  const run = v.runs.learned[state.sigma], W = 520, H = 190, ml = 44, mr = 12, mt = 10, mb = 38;
  const end = Math.max(run.cost || 0, ...run.h) || 1, X = (h) => ml + (W - ml - mr) * h / end, Y = (w) => mt + (H - mt - mb) * (1 - w);
  const svg = S("svg", { viewBox: `0 0 ${W} ${H}`, width: "100%", role: "img" }, box);
  [0, 0.5, 1].forEach((w) => { S("line", { x1: ml, x2: W - mr, y1: Y(w), y2: Y(w), stroke: "#e6e9ee" }, svg); S("text", { x: ml - 6, y: Y(w) + 4, "text-anchor": "end", fill: "#5d6b7a" }, svg, String(w)); });
  for (let h = 0; h <= end; h += D.refresh_h) {            // a new forecast is issued every refresh_h hours
    S("line", { x1: X(h), x2: X(h), y1: mt, y2: H - mb, stroke: "#c9d1db", "stroke-dasharray": "2 3" }, svg);
    if (h % 12 === 0) S("text", { x: X(h), y: H - mb + 15, "text-anchor": "middle", fill: "#5d6b7a" }, svg, String(h));
  }
  S("text", { x: (ml + W - mr) / 2, y: H - 4, "text-anchor": "middle", fill: "#5d6b7a" }, svg, "hours since departure (dotted: a new forecast is issued)");
  S("text", { x: 12, y: (mt + H - mb) / 2, "text-anchor": "middle", fill: "#5d6b7a", transform: `rotate(-90 12 ${(mt + H - mb) / 2})` }, svg, "trust in the forecast");
  if (D.fixed_trust != null) { S("line", { x1: ml, x2: W - mr, y1: Y(D.fixed_trust), y2: Y(D.fixed_trust), stroke: css("--fixed"), "stroke-width": 1.5 }, svg); S("text", { x: W - mr - 2, y: Y(D.fixed_trust) - 4, "text-anchor": "end", fill: css("--fixed") }, svg, "fixed trust"); }
  let d = "";
  run.h.forEach((h, i) => { const next = i + 1 < run.h.length ? run.h[i + 1] : (run.cost || h); d += (i ? "L" : "M") + X(h).toFixed(1) + " " + Y(run.w[i]).toFixed(1) + "L" + X(next).toFixed(1) + " " + Y(run.w[i]).toFixed(1); });
  S("path", { d, fill: "none", stroke: css("--learned"), "stroke-width": 2.5, "stroke-linejoin": "round" }, svg);
}
function render() {
  $("#voyage").value = String(state.voyage); $("#sigma").value = String(state.sigma);
  drawRoutes(); drawReadout(); trustChart(); sigmaChart("#chart-sigma-live", state.sigma);
}
function setVoyage(i) { state.voyage = (i + D.voyages.length) % D.voyages.length; render(); }
function setSigma(k) { state.sigma = Math.max(0, Math.min(D.noises.length - 1, k)); render(); }
function extremeVoyage(sign, other) {   // voyage on which the learned controller gains (+1) or loses (-1) most against `other` at this sigma
  let best = state.voyage, bestGain = -Infinity;
  D.voyages.forEach((v, i) => { const a = runOf(v, other).cost, b = runOf(v, "learned").cost; if (a != null && b != null && sign * (a - b) > bestGain) { bestGain = sign * (a - b); best = i; } });
  setVoyage(best);
}
function start() {
  fillNumbers();
  $("#built").textContent = D.built;
  const Y = D.year;
  dotChart("#chart-year", ["myopic", "replan_when_blocked", "mpc_persistence"].map((k) => ({ key: k, value: Y[k].above_oracle_pct, lo: Y[k].above_oracle_pct_lo, hi: Y[k].above_oracle_pct_hi })), "sailing time above the oracle (%), whole year, no forecast");
  dotChart("#chart-all", ["plan", "mpc", "forecast", "fixed", "skill", "learned"].filter((k) => D.by[k]).map((k) => ({ key: k, value: D.by[k].all, lo: D.by[k].lo, hi: D.by[k].hi })), "sailing time above the oracle (%), mean over all forecast qualities");
  sigmaChart("#chart-sigma", null);
  resultsTable("#table-results");
  const select = $("#voyage");
  D.voyages.forEach((v, i) => { const option = document.createElement("option"); option.value = String(i); option.textContent = voyageName(v); select.appendChild(option); });
  select.addEventListener("change", () => setVoyage(+select.value));
  const toggles = $("#toggles");
  MAP_KEYS.forEach((key) => { const label = document.createElement("label"); label.innerHTML = `<input type="checkbox" id="show-${key}" ${key === "plan" ? "" : "checked"}> <i style="border-color:var(${C[key].color});${key === "oracle" ? "border-top-style:dashed" : ""}"></i>${C[key].short}`; toggles.appendChild(label); label.querySelector("input").addEventListener("change", drawRoutes); });
  $("#sigma").max = String(D.noises.length - 1);
  $("#sigma").addEventListener("input", () => setSigma(+$("#sigma").value));
  $("#previous").addEventListener("click", () => setVoyage(state.voyage - 1));
  $("#next").addEventListener("click", () => setVoyage(state.voyage + 1));
  $("#gain").addEventListener("click", () => extremeVoyage(+1, "forecast"));
  $("#loss").addEventListener("click", () => extremeVoyage(-1, "mpc"));
  drawSea();
  state.sigma = Math.min(3, D.noises.length - 1);
  extremeVoyage(+1, "forecast");
  document.body.setAttribute("data-ready", "1");
}
window.setVoyage = setVoyage; window.setSigma = setSigma;
try { start(); } catch (error) { document.body.setAttribute("data-error", String(error && error.stack || error)); throw error; }
