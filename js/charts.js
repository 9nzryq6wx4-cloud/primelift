// Minimal single-series SVG line chart with a touch/mouse crosshair tooltip.
// One series per chart → no legend; the card title names the series.
import { esc, fmtDate, fmtNum } from './ui.js';

const W = 340;
const H = 190;
const PAD = { l: 38, r: 16, t: 22, b: 24 };
const models = new Map();
let seq = 0;

function niceStep(span, count) {
  const raw = span / count;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const f = raw / pow;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * pow;
}

/**
 * points: [{date, value, note?}] (chronological). goal: optional reference value.
 * format: value → display string.
 */
export function lineChart({ points, goal = null, goalLabel = 'Objectif', format = (v) => fmtNum(v, 1), label = '' }) {
  points = points.filter((p) => p.value != null && !Number.isNaN(p.value));
  if (!points.length) return '<div class="chart-empty">Pas encore de données</div>';

  const id = `chart${++seq}`;
  const xs = points.map((p) => new Date(p.date).getTime());
  const ys = points.map((p) => p.value);
  let lo = Math.min(...ys, goal ?? Infinity);
  let hi = Math.max(...ys, goal ?? -Infinity);
  if (lo === hi) { lo -= 1; hi += 1; }
  const step = niceStep(hi - lo, 3);
  lo = Math.floor(lo / step) * step;
  hi = Math.ceil(hi / step) * step;
  const ticks = [];
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(v);

  const x0 = Math.min(...xs);
  const x1 = Math.max(...xs);
  const sx = (t) => (x1 === x0 ? (PAD.l + W - PAD.r) / 2 : PAD.l + ((t - x0) / (x1 - x0)) * (W - PAD.l - PAD.r));
  const sy = (v) => PAD.t + (1 - (v - lo) / (hi - lo)) * (H - PAD.t - PAD.b);
  const pts = points.map((p, i) => ({ ...p, x: sx(xs[i]), y: sy(p.value) }));

  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join('');
  const base = H - PAD.b;
  const area = pts.length > 1 ? `${line}L${pts.at(-1).x.toFixed(1)},${base}L${pts[0].x.toFixed(1)},${base}Z` : '';
  models.set(id, { pts, format });
  if (models.size > 60) models.delete(models.keys().next().value);

  const short = (d) => fmtDate(d, { day: 'numeric', month: 'short' });
  const last = pts.at(-1);
  const lastAnchor = last.x > W - 60 ? 'end' : last.x < PAD.l + 30 ? 'start' : 'middle';
  // Put the value label on the side the line is not coming from.
  const prev = pts.at(-2);
  const below = (prev && prev.y < last.y && last.y + 20 < base) || last.y - 12 < 8;
  const lastLabelY = below ? last.y + 19 : last.y - 10;

  return `<div class="chart" data-chart="${id}">
  <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">
    <defs><linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" class="ch-stop" stop-opacity=".26"/><stop offset="1" class="ch-stop" stop-opacity="0"/>
    </linearGradient></defs>
    ${ticks.map((v) => `<line class="ch-grid" x1="${PAD.l}" x2="${W - PAD.r}" y1="${sy(v)}" y2="${sy(v)}"/>
      <text class="ch-ylab" x="${PAD.l - 6}" y="${sy(v) + 3.5}" text-anchor="end">${fmtNum(v, 1)}</text>`).join('')}
    ${goal != null ? `<line class="ch-goal" x1="${PAD.l}" x2="${W - PAD.r}" y1="${sy(goal)}" y2="${sy(goal)}"/>
      <text class="ch-goal-lab" x="${PAD.l + 4}" y="${sy(goal) - 5}">${esc(goalLabel)} ${esc(format(goal))}</text>` : ''}
    ${area ? `<path d="${area}" fill="url(#${id}g)"/>` : ''}
    <path class="ch-line" d="${line}"/>
    ${pts.length <= 40 ? pts.map((p) => `<circle class="ch-dot" cx="${p.x}" cy="${p.y}" r="4"/>`).join('') : ''}
    <circle class="ch-dot ch-dot-last" cx="${last.x}" cy="${last.y}" r="5"/>
    <text class="ch-last" x="${last.x}" y="${lastLabelY}" text-anchor="${lastAnchor}">${esc(format(last.value))}</text>
    <text class="ch-xlab" x="${pts[0].x}" y="${H - 6}" text-anchor="${pts.length > 1 ? 'start' : 'middle'}">${esc(short(pts[0].date))}</text>
    ${pts.length > 1 ? `<text class="ch-xlab" x="${last.x}" y="${H - 6}" text-anchor="end">${esc(short(last.date))}</text>` : ''}
    <g class="ch-cursor" style="display:none">
      <line class="ch-cross" y1="${PAD.t}" y2="${base}"/><circle class="ch-focus" r="5.5"/>
    </g>
  </svg>
  <div class="chart-tip" hidden></div>
</div>`;
}

function hideAll() {
  document.querySelectorAll('.chart-tip').forEach((t) => { t.hidden = true; });
  document.querySelectorAll('.ch-cursor').forEach((c) => { c.style.display = 'none'; });
}

function track(e) {
  const svg = e.target.closest?.('.chart svg');
  if (!svg) {
    if (e.type === 'pointerdown') hideAll();
    return;
  }
  const wrap = svg.parentElement;
  const m = models.get(wrap.dataset.chart);
  if (!m) return;
  const r = svg.getBoundingClientRect();
  const x = ((e.clientX - r.left) / r.width) * W;
  let best = m.pts[0];
  for (const p of m.pts) if (Math.abs(p.x - x) < Math.abs(best.x - x)) best = p;

  const cur = svg.querySelector('.ch-cursor');
  cur.style.display = '';
  const cross = cur.querySelector('line');
  cross.setAttribute('x1', best.x);
  cross.setAttribute('x2', best.x);
  const focus = cur.querySelector('circle');
  focus.setAttribute('cx', best.x);
  focus.setAttribute('cy', best.y);

  const tip = wrap.querySelector('.chart-tip');
  tip.hidden = false;
  tip.innerHTML = `<strong>${esc(m.format(best.value))}</strong><span>${esc(fmtDate(best.date, { day: 'numeric', month: 'short', year: 'numeric' }))}${best.note ? ` · ${esc(best.note)}` : ''}</span>`;
  const px = (best.x / W) * r.width;
  const half = tip.offsetWidth / 2 + 4;
  tip.style.left = `${Math.min(Math.max(px, half), r.width - half) + 6}px`;
}

export function initCharts() {
  document.addEventListener('pointerdown', track);
  document.addEventListener('pointermove', track);
  document.addEventListener('pointerout', (e) => {
    if (e.pointerType === 'mouse' && e.target.closest?.('.chart svg') && !e.relatedTarget?.closest?.('.chart svg')) hideAll();
  });
}
