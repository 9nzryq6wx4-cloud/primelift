// Workout generator UI: options → editable preview → start now or add to the program.
import { EQUIPMENT, GOALS, SESSION_TYPES, generateWorkout, swapItem, weeklySetsByMuscle } from '../generator.js';
import { data, ensureExercise, exById, profile, save, uid } from '../store.js';
import { formatSet } from '../stats.js';
import {
  bind, closeSheet, DAYS, esc, fmtNum, icon, isoDay, MUSCLES, on, openSheet, refresh, segmented, sheetBar, toast,
} from '../ui.js';
import { circuitLabel } from '../training.js';
import { openTemplateEditor } from './program.js';
import { startCustom } from './workout.js';

const AVOIDABLE = MUSCLES.filter((m) => !['Avant-bras', 'Full body', 'Cardio', 'Autre'].includes(m));
const TARGETS = {
  push: ['Pectoraux', 'Épaules', 'Triceps'], pull: ['Dos', 'Biceps', 'Épaules'], legs: ['Quadriceps', 'Ischios', 'Fessiers', 'Mollets'],
  upper: ['Pectoraux', 'Dos', 'Épaules', 'Biceps', 'Triceps'], full: ['Quadriceps', 'Pectoraux', 'Dos', 'Ischios', 'Épaules'],
};

let draft = null;
let saveDay = 0;

function opts() {
  const s = profile().settings;
  s.gen ??= { type: 'push', duration: 60, goal: 'hypertrophy', equipment: EQUIPMENT.map((e) => e.v), avoid: [], rampUp: true, core: true, seed: 1 };
  return s.gen;
}

function regenerate() {
  draft = generateWorkout(opts());
}

export function openGenerator() {
  draft = null;
  saveDay = isoDay(new Date());
  openSheet(view, { full: true, onClose: refresh });
}

// ---------- Rendering ----------

function setsSummary(it) {
  const type = exById(it.exerciseId)?.type ?? it.catalog?.type ?? 'weight';
  const warm = it.sets.filter((s) => s.warmup);
  const work = it.sets.filter((s) => !s.warmup);
  const parts = [];
  if (warm.length) parts.push(`<span class="muted">MEC ${warm.map((s) => esc(s.weight ? `${fmtNum(s.weight)}×${s.reps}` : `${s.reps} reps`)).join(' · ')}</span>`);
  if (work.length) {
    const s = work[0];
    const what = type === 'time' ? `${s.time} s` : type === 'cardio' ? formatSet(s, type) : `${s.reps} reps`;
    const load = s.weight ? ` · <strong>${fmtNum(s.weight)} kg</strong>` : '';
    parts.push(`<span><strong>${work.length} ×</strong> ${esc(what)}${load}</span>`);
  }
  return parts.join('<br>');
}

function preview() {
  if (!draft) return '';
  const week = weeklySetsByMuscle();
  const targets = (TARGETS[opts().type] || []).filter((m) => !opts().avoid.includes(m));
  let prevBlock = null;
  return `
  <div class="card gen-summary">
    <div class="grow"><strong class="tpl-name">${esc(draft.name)}</strong>
      <small class="muted">~${draft.minutes} min · ${draft.items.length} exercices · ${draft.workSets} séries hors MEC</small></div>
    <button type="button" class="btn btn-secondary btn-sm" data-action="gen-again">${icon('repeat')} Varier</button>
  </div>
  ${targets.length ? `<p class="muted small pad">Cette semaine : ${targets.map((m) => {
    const n = week[m] || 0;
    return `${esc(m)} ${n} série${n > 1 ? 's' : ''}${n >= 20 ? ' (déjà beaucoup)' : ''}`;
  }).join(' · ')}</p>` : ''}
  ${draft.items.map((it, i) => {
    const cfg = draft.blocks?.[it.block];
    const head = it.block !== prevBlock ? `<h3 class="block-title">${esc(it.block)}</h3>${cfg ? `<p class="circuit-sub">${esc(circuitLabel(cfg))}</p>` : ''}` : '';
    prevBlock = it.block;
    return `${head}<div class="card gen-item">
      <div class="item-head">
        <div class="grow"><strong>${esc(exById(it.exerciseId)?.name ?? it.name)}</strong>
          <span class="gen-sets">${setsSummary(it)}</span>
          ${it.note ? `<small class="gen-why">${icon('spark')} ${esc(it.note)}</small>` : ''}
          ${it.catalog && !exById(it.exerciseId) ? '<span class="badge gold">Nouvel exercice</span>' : ''}
        </div>
        <button type="button" class="icon-btn" data-action="gen-swap" data-i="${i}" aria-label="Remplacer">${icon('repeat')}</button>
        <button type="button" class="icon-btn" data-action="gen-remove" data-i="${i}" aria-label="Retirer">${icon('x')}</button>
      </div>
    </div>`;
  }).join('')}
  <button type="button" class="btn btn-primary btn-block" data-action="gen-start">${icon('play')} Démarrer maintenant</button>
  <div class="card gen-save">
    <label class="field"><span>Ou l’ajouter au programme</span>
      <select data-bind="gen-day">${[...DAYS.map((d, i) => [i + 1, d]), [0, 'Non planifiée']]
        .map(([v, l]) => `<option value="${v}" ${saveDay === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    <button type="button" class="btn btn-secondary btn-block" data-action="gen-save">${icon('plus')} Ajouter au programme</button>
  </div>`;
}

function chips(key, list, selected, danger = false) {
  return `<div class="chip-wrap">${list.map((o) => {
    const v = o.v ?? o;
    const on = selected.includes(v);
    return `<button type="button" class="filter-chip ${on ? (danger ? 'on danger-chip' : 'on') : ''}" data-action="gen-toggle" data-k="${key}" data-v="${esc(v)}">${esc(o.label ?? o)}</button>`;
  }).join('')}</div>`;
}

function view() {
  const o = opts();
  return `${sheetBar('<button type="button" class="link" data-action="close-sheet">Fermer</button>', 'Générateur')}
  <p class="muted small pad">Une séance construite comme ton programme (montée en charge, polyarticulaires puis isolation, circuit core), avec des charges tirées de ton historique.</p>
  <h4 class="group-title">Séance</h4>
  ${segmented(SESSION_TYPES, o.type, 'gen-type')}
  <h4 class="group-title">Durée</h4>
  ${segmented([30, 45, 60, 75].map((v) => ({ v: String(v), label: `${v} min` })), String(o.duration), 'gen-duration')}
  <h4 class="group-title">Objectif</h4>
  ${segmented(GOALS, o.goal, 'gen-goal')}
  <h4 class="group-title">Matériel disponible</h4>
  ${chips('equipment', EQUIPMENT, o.equipment)}
  <h4 class="group-title">À ménager (douleur, fatigue)</h4>
  ${chips('avoid', AVOIDABLE, o.avoid, true)}
  <div class="list">
    <label class="list-row"><span class="grow">Séries de montée en charge (MEC)<small class="muted">Sur l’exercice lourd : ~62 %, 83 %, 92 % de la charge</small></span>
      <input type="checkbox" class="switch" data-bind="gen-flag" data-k="rampUp" ${o.rampUp ? 'checked' : ''}></label>
    <label class="list-row"><span class="grow">Circuit core en fin de séance</span>
      <input type="checkbox" class="switch" data-bind="gen-flag" data-k="core" ${o.core ? 'checked' : ''}></label>
  </div>
  ${draft ? '' : `<button type="button" class="btn btn-primary btn-block" data-action="gen-run">${icon('spark')} Générer la séance</button>`}
  <div id="gen-preview">${preview()}</div>`;
}

// ---------- Actions ----------

function changed() {
  save();
  if (draft) regenerate();
  refresh();
}

/** Converts the draft into program items, adding new catalogue exercises to the library. */
function materialize(withNotes) {
  return draft.items.map((it) => ({
    id: uid(),
    exerciseId: it.catalog && !exById(it.exerciseId) ? ensureExercise(it.catalog) : it.exerciseId,
    block: it.block,
    note: withNotes ? it.note : '',
    sets: it.sets.map((s) => ({ ...s })),
  }));
}

bind({
  'gen-flag': (el) => { opts()[el.dataset.k] = el.checked; changed(); },
  'gen-day': (el) => { saveDay = Number(el.value); },
});

on({
  'gen-open': () => openGenerator(),
  'gen-type': (el) => { opts().type = el.dataset.v; changed(); },
  'gen-duration': (el) => { opts().duration = Number(el.dataset.v); changed(); },
  'gen-goal': (el) => { opts().goal = el.dataset.v; changed(); },
  'gen-toggle': (el) => {
    const list = opts()[el.dataset.k];
    const v = el.dataset.v;
    opts()[el.dataset.k] = list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
    changed();
  },
  'gen-run': () => {
    opts().seed = Date.now() % 1e9;
    regenerate();
    save();
    refresh();
    if (!draft.items.length) toast('Aucun exercice possible : ajoute du matériel ou retire des muscles à ménager');
  },
  'gen-again': () => {
    opts().seed = (opts().seed + 7919) % 1e9;
    changed();
  },
  'gen-swap': (el) => {
    if (!swapItem(draft, +el.dataset.i, opts())) return toast('Pas d’autre exercice équivalent avec ce matériel');
    refresh();
  },
  'gen-remove': (el) => {
    draft.items.splice(+el.dataset.i, 1);
    draft.workSets = draft.items.reduce((a, i) => a + i.sets.filter((s) => !s.warmup).length, 0);
    refresh();
  },
  'gen-start': () => {
    if (!draft?.items.length) return;
    startCustom({ name: draft.name, kind: draft.kind, items: materialize(true), blocks: draft.blocks, prep: draft.prep, stretch: draft.stretch });
  },
  'gen-save': () => {
    if (!draft?.items.length) return;
    const t = {
      id: uid(), name: draft.name, day: saveDay, time: '', kind: draft.kind, notes: draft.notes, items: materialize(false),
      blocks: JSON.parse(JSON.stringify(draft.blocks || {})), prep: draft.prep || null, stretch: draft.stretch || null,
    };
    data().templates.push(t);
    save();
    closeSheet();
    toast(`Ajouté au programme${saveDay ? ` (${DAYS[saveDay - 1]})` : ''}`);
    openTemplateEditor(t.id);
  },
});
