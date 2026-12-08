// Progress: per-exercise curves & records, body measurements (the PDF's "Bilan hebdomadaire").
import { lineChart } from '../charts.js';
import { data, deleteMetric, exById, metricsAsc, profile, save, saveMetric } from '../store.js';
import { exerciseHistory, formatMetric, formatSet, METRICS, navyBodyFat } from '../stats.js';
import {
  bind, closeSheet, confirmSheet, esc, fmtDate, fmtNum, icon, inputVal, localDateISO, on, openSheet, parseNum, refresh,
  segmented, sheetBar, toast,
} from '../ui.js';

let tab = 'exercises';

export function renderProgress() {
  return `<header class="page-head"><h1 class="large-title">Progrès</h1></header>
    ${segmented([{ v: 'exercises', label: 'Exercices' }, { v: 'body', label: 'Mensurations' }], tab, 'progress-tab')}
    ${tab === 'exercises' ? exercisesTab() : bodyTab()}`;
}

// ---------- Exercises ----------

function trendText(h, m) {
  const first = h[0].stats[m.key];
  const last = h.at(-1).stats[m.key];
  if (h.length < 2 || !first || !last) return '';
  const diff = last - first;
  if (Math.abs(diff) < 1e-9) return '<span class="delta neutral">= stable</span>';
  const good = (diff > 0) !== !!m.lowerIsBetter;
  const val = m.format ? m.format(Math.abs(diff)) : `${fmtNum(Math.abs(diff), m.decimals ?? 1)} ${m.unit}`;
  return `<span class="delta ${good ? 'good' : 'bad'}">${icon(diff > 0 ? 'arrowUp' : 'arrowDown')}${diff > 0 ? '+' : '−'}${esc(val)}</span>`;
}

function exercisesTab() {
  const tracked = data().exercises
    .map((ex) => ({ ex, h: exerciseHistory(ex.id) }))
    .filter((x) => x.h.length)
    .sort((a, b) => b.h.at(-1).date.localeCompare(a.h.at(-1).date));
  if (!tracked.length) {
    return `<div class="card empty">${icon('scale')}<p>Termine une première séance pour voir tes courbes de progression ici.</p></div>
      <button type="button" class="btn btn-secondary btn-block" data-action="open-library">Voir la bibliothèque d’exercices</button>`;
  }
  return `<div class="list">${tracked.map(({ ex, h }) => {
    const m = METRICS[ex.type || 'weight'][0];
    return `<button type="button" class="list-row" data-action="open-exercise-progress" data-id="${ex.id}">
      <span class="grow"><span>${esc(ex.name)}</span>
        <small class="muted">${esc(m.label)} : ${esc(formatMetric(m, h.at(-1).stats[m.key]))} · ${h.length} séance${h.length > 1 ? 's' : ''}</small></span>
      ${trendText(h, m)}${icon('chevron', 'muted')}
    </button>`;
  }).join('')}</div>
  <button type="button" class="btn btn-ghost btn-block" data-action="open-library">Gérer les exercices</button>`;
}

let exId = null;
let metricKey = null;

function exerciseView() {
  const ex = exById(exId);
  const h = exerciseHistory(exId);
  const metrics = METRICS[ex?.type || 'weight'];
  const m = metrics.find((x) => x.key === metricKey) || metrics[0];
  const best = (k) => {
    const mm = metrics.find((x) => x.key === k);
    const vals = h.filter((x) => x.stats[k]);
    if (!vals.length) return null;
    return vals.reduce((b, x) => ((mm.lowerIsBetter ? x.stats[k] < b.stats[k] : x.stats[k] > b.stats[k]) ? x : b));
  };
  return `${sheetBar('<button type="button" class="link" data-action="close-sheet">Fermer</button>', '',
    ex ? `<button type="button" class="link" data-action="ex-edit" data-id="${ex.id}">${icon('edit')} Modifier</button>` : '')}
  <h2 class="detail-title">${esc(ex?.name ?? 'Exercice')}</h2>
  <p class="muted">${esc([ex?.muscle, ex?.equipment, ex?.notes].filter(Boolean).join(' · '))}</p>
  ${!h.length ? '<div class="card empty"><p>Pas encore de séance avec cet exercice.</p></div>' : `
    ${segmented(metrics.map((x) => ({ v: x.key, label: x.label })), m.key, 'pm-metric')}
    <div class="chart-card"><div class="chart-title"><span>${esc(m.label)}</span>${trendText(h, m)}</div>
      ${lineChart({ points: h.map((x) => ({ date: x.date, value: x.stats[m.key] || null })), format: (v) => formatMetric(m, v), label: m.label })}
    </div>
    <h3 class="section-title">${icon('trophy')} Records</h3>
    <div class="tiles">${metrics.map((mm) => {
      const b = best(mm.key);
      return `<div class="tile"><strong>${esc(b ? formatMetric(mm, b.stats[mm.key]) : '–')}</strong>
        <small>${esc(mm.label)}${b ? `<br>${esc(fmtDate(b.date, { day: 'numeric', month: 'short', year: '2-digit' }))}` : ''}</small></div>`;
    }).join('')}</div>
    <h3 class="section-title">Historique</h3>
    ${[...h].reverse().map((x) => `<button type="button" class="card entry-summary" data-action="open-session" data-id="${x.session.id}">
      <span class="entry-head"><strong class="grow">${esc(fmtDate(x.date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }))}</strong>
        <small class="muted">${esc(x.session.name)}</small></span>
      <span class="chips">${x.entry.sets.map((s) => `<span class="set-chip ${s.warmup ? 'warm' : ''}">${esc(formatSet(s, ex?.type))}</span>`).join('')}</span>
    </button>`).join('')}`}`;
}

// ---------- Body ----------

function bodyTab() {
  const list = metricsAsc();
  const goals = data().goals || {};
  const lastW = [...list].reverse().find((m) => m.weight != null);
  const lastWaist = [...list].reverse().find((m) => m.waist != null);
  const prevW = lastW ? [...list].reverse().find((m) => m.weight != null && m.date < lastW.date) : null;
  const bf = lastWaist ? navyBodyFat(profile().settings, lastWaist.waist) : null;
  const goalTxt = [goals.weight && `${fmtNum(goals.weight)} kg`, goals.waist && `${fmtNum(goals.waist)} cm de tour de taille`].filter(Boolean).join(' · ');
  return `<div class="tiles">
      <div class="tile"><strong>${lastW ? `${fmtNum(lastW.weight, 1)} kg` : '–'}</strong><small>poids${prevW ? ` · ${lastW.weight - prevW.weight > 0 ? '+' : ''}${fmtNum(lastW.weight - prevW.weight, 1)}` : ''}</small></div>
      <div class="tile"><strong>${lastWaist ? `${fmtNum(lastWaist.waist)} cm` : '–'}</strong><small>tour de taille</small></div>
      <div class="tile"><strong>${bf ? `${fmtNum(bf, 1)} %` : '–'}</strong><small>${bf ? 'masse grasse (est.)' : 'masse grasse : renseigne taille & cou'}</small></div>
    </div>
    ${goalTxt ? `<div class="card goal-card">${icon('trophy')}<span class="grow"><strong>Objectif${goals.date ? ` au ${esc(fmtDate(goals.date, { day: 'numeric', month: 'long' }))}` : ''}</strong><small class="muted">${esc(goalTxt)}</small></span>
      <button type="button" class="link" data-action="goals-edit">Modifier</button></div>`
      : '<button type="button" class="btn btn-ghost btn-block" data-action="goals-edit">Définir un objectif</button>'}
    <button type="button" class="btn btn-primary btn-block" data-action="metric-new">${icon('plus')} Nouvelle mesure</button>
    <div class="chart-card"><div class="chart-title"><span>Poids (kg)</span></div>
      ${lineChart({ points: list.filter((m) => m.weight != null).map((m) => ({ date: m.date, value: m.weight })), goal: goals.weight ?? null, format: (v) => `${fmtNum(v, 1)} kg`, label: 'Poids' })}</div>
    <div class="chart-card"><div class="chart-title"><span>Tour de taille (cm)</span></div>
      ${lineChart({ points: list.filter((m) => m.waist != null).map((m) => ({ date: m.date, value: m.waist })), goal: goals.waist ?? null, format: (v) => `${fmtNum(v, 1)} cm`, label: 'Tour de taille' })}</div>
    ${list.length ? `<h3 class="section-title">Relevés</h3>
    <div class="list">${[...list].reverse().map((m) => `<button type="button" class="list-row" data-action="metric-edit" data-id="${m.id}">
      <span class="grow"><span>${esc(fmtDate(m.date, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' }))}</span>
      <small class="muted">${[m.weight != null && `${fmtNum(m.weight)} kg`, m.waist != null && `${fmtNum(m.waist)} cm`].filter(Boolean).join(' · ')}</small></span>
      ${icon('chevron', 'muted')}</button>`).join('')}</div>` : ''}`;
}

let draft = null;

function metricView() {
  const isNew = !data().metrics.some((m) => m.id === draft.id);
  return `${sheetBar('<button type="button" class="link" data-action="close-sheet">Annuler</button>', isNew ? 'Nouvelle mesure' : 'Mesure',
    '<button type="button" class="link strong" data-action="metric-save">Enregistrer</button>')}
  <div class="card form">
    <label class="field"><span>Date</span><input type="date" data-bind="metric" data-field="date" value="${esc(draft.date)}"></label>
    <div class="row2">
      <label class="field"><span>Poids (kg)</span><input inputmode="decimal" data-bind="metric" data-field="weight" value="${inputVal(draft.weight)}" placeholder="88,5"></label>
      <label class="field"><span>Tour de taille (cm)</span><input inputmode="decimal" data-bind="metric" data-field="waist" value="${inputVal(draft.waist)}" placeholder="au nombril"></label>
    </div>
  </div>
  <p class="muted small">Conseil : pèse-toi le matin à jeun, et mesure le tour de taille au niveau du nombril, toujours dans les mêmes conditions.</p>
  ${isNew ? '' : '<button type="button" class="btn btn-ghost danger btn-block" data-action="metric-delete">Supprimer la mesure</button>'}`;
}

function goalsView() {
  const g = data().goals;
  return `${sheetBar('<button type="button" class="link" data-action="close-sheet">OK</button>', 'Objectif')}
  <div class="card form">
    <div class="row2">
      <label class="field"><span>Poids visé (kg)</span><input inputmode="decimal" data-bind="goal" data-field="weight" value="${inputVal(g.weight)}"></label>
      <label class="field"><span>Tour de taille visé (cm)</span><input inputmode="decimal" data-bind="goal" data-field="waist" value="${inputVal(g.waist)}"></label>
    </div>
    <label class="field"><span>Échéance</span><input type="date" data-bind="goal" data-field="date" value="${esc(g.date ?? '')}"></label>
  </div>`;
}

bind({
  metric: (el) => {
    const f = el.dataset.field;
    draft[f] = f === 'date' ? el.value : parseNum(el.value);
  },
  goal: (el) => {
    const f = el.dataset.field;
    data().goals[f] = f === 'date' ? el.value || null : parseNum(el.value);
    save();
  },
});

on({
  'progress-tab': (el) => { tab = el.dataset.v; refresh(); },
  'open-exercise-progress': (el) => {
    exId = el.dataset.id;
    metricKey = null;
    openSheet(exerciseView, { full: true });
  },
  'pm-metric': (el) => { metricKey = el.dataset.v; refresh(); },
  'metric-new': () => {
    draft = { id: null, date: localDateISO(new Date()), weight: null, waist: null };
    openSheet(metricView, { onClose: refresh });
  },
  'metric-edit': (el) => {
    draft = { ...data().metrics.find((m) => m.id === el.dataset.id) };
    openSheet(metricView, { onClose: refresh });
  },
  'metric-save': () => {
    if (!draft.date) return toast('Choisis une date');
    if (draft.weight == null && draft.waist == null) return toast('Saisis au moins une valeur');
    saveMetric(draft);
    closeSheet();
    toast('Mesure enregistrée');
  },
  'metric-delete': async () => {
    if (!(await confirmSheet('Supprimer cette mesure ?'))) return;
    deleteMetric(draft.id);
    closeSheet();
  },
  'goals-edit': () => {
    data().goals ??= {};
    openSheet(goalsView, { onClose: refresh });
  },
});
