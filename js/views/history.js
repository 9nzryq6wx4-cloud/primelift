// Session history, session detail and side-by-side comparison.
import { deleteSession, exById, exName, kindOf, sessionById, sessionsDesc } from '../store.js';
import { entryStats, formatSet, METRICS, recordsInSession, sessionStats } from '../stats.js';
import {
  closeSheet, confirmSheet, esc, fmtDate, fmtDuration, fmtNum, fmtTime, fmtVolume, icon, kindStyle, on, openSheet,
  refresh, sheetBar, toast,
} from '../ui.js';

let compareMode = false;
let compareSel = [];

export function sessionSummary(s) {
  const st = sessionStats(s);
  const parts = [`${st.exercises} exo${st.exercises > 1 ? 's' : ''}`];
  if (st.sets) parts.push(`${st.sets} séries`);
  if (st.volume) parts.push(fmtVolume(st.volume));
  if (s.durationMin) parts.push(fmtDuration(s.durationMin));
  return parts.join(' · ');
}

export function sessionRow(s, { action = 'open-session', selectable = false } = {}) {
  const d = new Date(s.date);

  const sel = compareSel.includes(s.id);
  return `<button type="button" class="card session-row ${sel ? 'selected' : ''}" data-action="${action}" data-id="${s.id}" ${kindStyle(kindOf(s.kind))}>
    <span class="date-box"><small>${esc(d.toLocaleDateString('fr-FR', { weekday: 'short' }))}</small><strong>${d.getDate()}</strong></span>
    <span class="grow"><strong>${esc(s.name)}</strong><small class="muted">${esc(sessionSummary(s))}</small></span>
    ${selectable ? `<span class="check ${sel ? 'on' : ''}">${icon('check')}</span>` : icon('chevron', 'muted')}
  </button>`;
}

export function renderHistory() {
  const list = sessionsDesc();
  const months = new Map();
  for (const s of list) {
    const key = new Date(s.date).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
    if (!months.has(key)) months.set(key, []);
    months.get(key).push(s);
  }
  return `<header class="page-head"><h1 class="large-title">Historique</h1>
      ${list.length > 1 ? `<button type="button" class="btn btn-sm ${compareMode ? 'btn-primary' : 'btn-secondary'}" data-action="compare-mode">${compareMode ? 'Annuler' : `${icon('compare')} Comparer`}</button>` : ''}
    </header>
    ${compareMode ? `<p class="hint">Sélectionne 2 séances à comparer (${compareSel.length}/2).</p>` : `
      <button type="button" class="btn btn-secondary btn-block" data-action="start-past">${icon('plus')} Ajouter une séance passée</button>`}
    ${!list.length ? `<div class="card empty">${icon('dumbbell')}<p>Aucune séance enregistrée pour l’instant.<br>Lance une séance depuis l’accueil ou le programme.</p></div>` : ''}
    ${[...months].map(([m, ss]) => `<h2 class="section-title cap">${esc(m)}</h2>
      ${ss.map((s) => sessionRow(s, compareMode ? { action: 'compare-toggle', selectable: true } : {})).join('')}`).join('')}`;
}

// ---------- Session detail ----------

let detailId = null;

export function openSession(id) {
  detailId = id;
  openSheet(detailView, { full: true, onClose: refresh });
}

function detailView() {
  const s = sessionById(detailId);
  if (!s) return sheetBar('<button type="button" class="link" data-action="close-sheet">Fermer</button>', 'Séance supprimée');
  const st = sessionStats(s);
  const recs = recordsInSession(s);
  return `${sheetBar(
    '<button type="button" class="link" data-action="close-sheet">Fermer</button>',
    '',
    `<button type="button" class="link strong" data-action="edit-session" data-id="${s.id}">${icon('edit')} Modifier</button>`,
  )}
  <h2 class="detail-title">${esc(s.name)}</h2>
  <p class="muted cap">${esc(fmtDate(s.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))} · ${fmtTime(s.date)}</p>
  <div class="tiles">
    <div class="tile"><strong>${fmtDuration(s.durationMin)}</strong><small>durée</small></div>
    <div class="tile"><strong>${st.sets}</strong><small>séries</small></div>
    <div class="tile"><strong>${fmtVolume(st.volume)}</strong><small>volume</small></div>
  </div>
  ${s.notes ? `<div class="card note">${esc(s.notes)}</div>` : ''}
  ${s.entries.map((e, i) => {
    const type = exById(e.exerciseId)?.type ?? 'weight';
    const showBlock = e.block && e.block !== s.entries[i - 1]?.block;
    return `${showBlock ? `<h3 class="block-title">${esc(e.block)}</h3>` : ''}
    <button type="button" class="card entry-summary" data-action="open-exercise-progress" data-id="${e.exerciseId}">
      <span class="entry-head"><strong class="grow">${esc(exName(e.exerciseId, e.name))}</strong>
        ${recs.has(e.exerciseId) ? `<span class="badge gold">${icon('trophy')} Record</span>` : ''}</span>
      <span class="chips">${e.sets.map((x) => `<span class="set-chip ${x.warmup ? 'warm' : ''}">${esc(formatSet(x, type))}</span>`).join('')}</span>
    </button>`;
  }).join('')}
  <div class="list">
    <button type="button" class="list-row" data-action="compare-with">${icon('compare')}<span class="grow">Comparer avec une autre séance</span>${icon('chevron', 'muted')}</button>
    <button type="button" class="list-row" data-action="start-from-session" data-id="${s.id}">${icon('repeat')}<span class="grow">Refaire cette séance</span>${icon('chevron', 'muted')}</button>
    <button type="button" class="list-row danger" data-action="delete-session">${icon('trash')}<span class="grow">Supprimer la séance</span></button>
  </div>`;
}

// ---------- Compare ----------

let cmp = [null, null];

function openCompare(idA, idB) {
  const [a, b] = [sessionById(idA), sessionById(idB)].sort((x, y) => x.date.localeCompare(y.date));
  cmp = [a.id, b.id];
  openSheet(compareView, { full: true });
}

function delta(label, va, vb, { unit = '', lowerIsBetter = false, format = null } = {}) {
  if (!va || !vb) return '';
  const diff = vb - va;
  if (Math.abs(diff) < 1e-9) return `<span class="delta neutral">= ${esc(label)}</span>`;
  const cls = (diff > 0) !== lowerIsBetter ? 'good' : 'bad';
  const sign = diff > 0 ? '+' : diff < 0 ? '−' : '±';
  const pct = va ? ` (${sign}${fmtNum(Math.abs(diff / va) * 100, 0)} %)` : '';
  const val = format ? format(Math.abs(diff)) : `${fmtNum(Math.abs(diff), 1)} ${unit}`;
  return `<span class="delta ${cls}">${icon(diff > 0 ? 'arrowUp' : 'arrowDown')}${esc(label)} ${sign}${esc(val.trim())}${pct}</span>`;
}

function compareView() {
  const a = sessionById(cmp[0]);
  const b = sessionById(cmp[1]);
  if (!a || !b) return sheetBar('<button type="button" class="link" data-action="close-sheet">Fermer</button>', 'Comparaison');
  const sa = sessionStats(a);
  const sb = sessionStats(b);
  const ids = [...new Set([...b.entries, ...a.entries].map((e) => e.exerciseId))];
  const col = (e, type) => (e
    ? e.sets.map((x) => `<span class="set-chip ${x.warmup ? 'warm' : ''}">${esc(formatSet(x, type))}</span>`).join('')
    : '<span class="muted small">Non réalisé</span>');
  const head = (s) => `<div class="cmp-date"><strong>${esc(fmtDate(s.date, { day: 'numeric', month: 'short', year: '2-digit' }))}</strong><small class="muted">${esc(s.name)}</small></div>`;

  return `${sheetBar('<button type="button" class="link" data-action="close-sheet">Fermer</button>', 'Comparaison')}
  <div class="cmp-head">${head(a)}${head(b)}</div>
  <div class="card">
    <div class="cmp-cols plain"><span>${sa.sets} séries · ${fmtVolume(sa.volume)} · ${fmtDuration(a.durationMin)}</span>
      <span>${sb.sets} séries · ${fmtVolume(sb.volume)} · ${fmtDuration(b.durationMin)}</span></div>
    <div class="deltas">${delta('Volume', sa.volume, sb.volume, { unit: 'kg' })}${delta('Séries', sa.sets, sb.sets)}
      ${delta('Durée', a.durationMin, b.durationMin, { unit: 'min', lowerIsBetter: true })}</div>
  </div>
  ${ids.map((id) => {
    const ea = a.entries.find((e) => e.exerciseId === id);
    const eb = b.entries.find((e) => e.exerciseId === id);
    const type = exById(id)?.type ?? 'weight';
    const [m1, m2] = METRICS[type];
    const xa = ea && entryStats(ea);
    const xb = eb && entryStats(eb);
    return `<div class="card">
      <strong>${esc(exName(id, (eb || ea).name))}</strong>
      <div class="cmp-cols"><div class="cmp-col">${col(ea, type)}</div><div class="cmp-col">${col(eb, type)}</div></div>
      ${xa && xb ? `<div class="deltas">${delta(m1.label, xa[m1.key], xb[m1.key], m1)}${m2 ? delta(m2.label, xa[m2.key], xb[m2.key], m2) : ''}</div>` : ''}
    </div>`;
  }).join('')}`;
}

function comparePickerView() {
  const s = sessionById(detailId);
  const others = sessionsDesc().filter((x) => x.id !== s.id);
  const same = others.filter((x) => (x.templateId && x.templateId === s.templateId) || x.name === s.name);
  const rest = others.filter((x) => !same.includes(x));
  return `${sheetBar('<button type="button" class="link" data-action="close-sheet">Annuler</button>', 'Comparer avec…')}
    ${!others.length ? '<p class="empty">Aucune autre séance.</p>' : ''}
    ${same.length ? `<h4 class="group-title">Même séance</h4>${same.map((x) => sessionRow(x, { action: 'compare-pick' })).join('')}` : ''}
    ${rest.length ? `<h4 class="group-title">Autres séances</h4>${rest.map((x) => sessionRow(x, { action: 'compare-pick' })).join('')}` : ''}`;
}

on({
  'open-session': (el) => openSession(el.dataset.id),
  'delete-session': async () => {
    if (!(await confirmSheet('Supprimer cette séance ?', 'Elle disparaîtra de l’historique et des courbes de progression.'))) return;
    deleteSession(detailId);
    closeSheet();
    toast('Séance supprimée');
  },
  'compare-mode': () => {
    compareMode = !compareMode;
    compareSel = [];
    refresh();
  },
  'compare-toggle': (el) => {
    const id = el.dataset.id;
    compareSel = compareSel.includes(id) ? compareSel.filter((x) => x !== id) : [...compareSel, id];
    if (compareSel.length === 2) {
      const [x, y] = compareSel;
      compareMode = false;
      compareSel = [];
      refresh();
      openCompare(x, y);
      return;
    }
    refresh();
  },
  'compare-with': () => openSheet(comparePickerView, { full: true }),
  'compare-pick': (el) => {
    closeSheet();
    openCompare(detailId, el.dataset.id);
  },
});
