// Weekly program (the PDF's "Programme hebdomadaire") + template editor.
import {
  deleteTemplate, duplicateTemplate, exById, exName, kindOf, kinds, newTemplate, save, saveSoon, sortedTemplates, tplById, uid,
} from '../store.js';
import { formatSet, readyToProgress } from '../stats.js';
import {
  blockCfg, circuitLabel, defaultCircuit, FORMATS, groupBlocks, loadHint, nextSetKind, parseRest, restBetween, restCategory,
  restInput, restSeconds, SET_KIND_LABELS, setKind, setSetKind, setTotals,
} from '../training.js';
import {
  bind, choiceSheet, closeSheet, commit, confirmSheet, DAYS, esc, FIELDS, icon, inputVal, kindStyle, on, openSheet, parseNum,
  refresh, sheetBar, toast,
} from '../ui.js';
import { openExercisePicker } from './exercises.js';

export function defaultSets(type) {
  switch (type) {
    case 'bodyweight': return [1, 2, 3].map(() => ({ reps: '10', weight: null, warmup: false }));
    case 'time': return [1, 2, 3].map(() => ({ time: 30, weight: null, warmup: false }));
    case 'cardio': return [{ distance: null, duration: 30, warmup: false }];
    default: return [1, 2, 3].map(() => ({ reps: '8-12', weight: null, warmup: false }));
  }
}

const workSetCount = (t) => t.items.reduce((a, i) => a + i.sets.filter((s) => !s.warmup).length, 0);
const totalSetCount = (t) => t.items.reduce((a, i) => a + i.sets.length, 0);

function templateMeta(t) {
  if (!t.items.length) return 'Aucun exercice';
  const cardioOnly = t.items.every((i) => exById(i.exerciseId)?.type === 'cardio');
  if (!cardioOnly) return `${t.items.length} exercice${t.items.length > 1 ? 's' : ''} · ${workSetCount(t)} séries`;
  return t.items.map((i) => {
    const s = i.sets[0] || {};
    return formatSet(s, exById(i.exerciseId)?.type ?? 'cardio');
  }).join(' · ');
}

export function templateCard(t, { start = false } = {}) {
  const k = kindOf(t.kind);
  const prog = t.items.filter(readyToProgress).length;
  return `<div class="card tpl" ${kindStyle(k)}>
    <button type="button" class="tpl-main" data-action="edit-template" data-id="${t.id}">
      <span class="tpl-bar"></span>
      <span class="grow">
        <span class="tpl-top">${t.time ? `<span class="chip">${esc(t.time.replace(':', 'h'))}</span>` : ''}<span class="kind">${esc(k.label)}</span></span>
        <strong class="tpl-name">${esc(t.name)}</strong>
        <small class="muted">${esc(templateMeta(t))}</small>
        ${prog ? `<span class="badge good">${icon('arrowUp')} ${prog} exercice${prog > 1 ? 's' : ''} à augmenter</span>` : ''}
      </span>
      ${start ? '' : icon('chevron', 'muted')}
    </button>
    ${start ? `<button type="button" class="btn btn-primary btn-pill" data-action="start-workout" data-id="${t.id}">${icon('play')} Go</button>` : ''}
  </div>`;
}

export function renderProgram() {
  const tpls = sortedTemplates();
  const section = (day, title) => {
    const list = tpls.filter((t) => (t.day || 0) === day);
    if (day === 0 && !list.length) return '';
    return `<section class="day-section">
      <div class="day-head"><h2 class="section-title">${title}</h2>
        <button type="button" class="icon-btn" data-action="new-template" data-day="${day}" aria-label="Ajouter une séance le ${title}">${icon('plus')}</button></div>
      ${list.length ? list.map((t) => templateCard(t)).join('') : '<p class="muted small rest-day">Repos</p>'}
    </section>`;
  };
  return `<header class="page-head"><h1 class="large-title">Programme</h1>
      <button type="button" class="btn btn-primary btn-sm" data-action="gen-open">${icon('spark')} Générer</button></header>
    <p class="muted lead">Ta semaine type. Touche une séance pour régler exercices, séries, reps et charges.</p>
    ${DAYS.map((d, i) => section(i + 1, d)).join('')}
    ${section(0, 'Non planifiées')}`;
}

// ---------- Template editor ----------

let editingId = null;

export function openTemplateEditor(id) {
  editingId = id;
  openSheet(editorView, { full: true, onClose: refresh });
}

function setInput(idx, j, f, s, all = false) {
  // Reps are a target and may be a range ("6-8"): text keyboard (with the dash). Loads: decimal pad (with the comma).
  const isReps = f.key === 'reps';
  return `<input class="num" ${isReps ? 'inputmode="text" autocapitalize="off" autocomplete="off"' : `inputmode="${f.mode}"`} data-bind="tpl-set"
    data-commit="tpl-set-scope" data-idx="${idx}" data-j="${j}" data-field="${f.key}" ${all ? 'data-all="1"' : ''}
    value="${esc(inputVal(s[f.key]))}" placeholder="${isReps ? '8-12' : '–'}">`;
}

/** Neighbour k is in the same block as item i (up / down only move within a block; « Déplacer » goes anywhere). */
const sameBlock = (items, i, k) => !!items[k] && (items[i].block || '') === (items[k].block || '');

/** Set number, « E » (échauffement) or a flame (montée en charge). */
export function setTag(s, n) {
  const k = setKind(s);
  return k === 'E' ? '<b class="tag-e">E</b>' : k === 'MEC' ? icon('flame') : n;
}
export const setRowClass = (s) => (setKind(s) === 'E' ? 'warm wu-e' : s.warmup ? 'warm' : '');

function itemHead(t, it, idx) {
  const ex = exById(it.exerciseId);
  const hint = loadHint(it.exerciseId);
  return `<div class="item-head">
      <div class="grow">
        <strong>${esc(ex?.name ?? 'Exercice supprimé')}</strong>
        ${ex?.notes || hint ? `<small class="muted">${esc([ex?.notes, hint].filter(Boolean).join(' · '))}</small>` : ''}
        ${readyToProgress(it) ? `<span class="badge good">${icon('arrowUp')} PROG OK · augmente la charge</span>` : ''}
      </div>
      <button type="button" class="icon-btn" data-action="tpl-move" data-idx="${idx}" data-dir="-1" aria-label="Monter" ${sameBlock(t.items, idx, idx - 1) ? '' : 'disabled'}>${icon('up')}</button>
      <button type="button" class="icon-btn" data-action="tpl-move" data-idx="${idx}" data-dir="1" aria-label="Descendre" ${sameBlock(t.items, idx, idx + 1) ? '' : 'disabled'}>${icon('down')}</button>
      <button type="button" class="icon-btn" data-action="tpl-place" data-idx="${idx}" aria-label="Déplacer dans la séance">${icon('move')}</button>
      <button type="button" class="icon-btn danger" data-action="tpl-remove-item" data-idx="${idx}" aria-label="Retirer">${icon('trash')}</button>
    </div>`;
}

function itemEditor(t, it, idx) {
  const type = exById(it.exerciseId)?.type || 'weight';
  const [f1, f2] = FIELDS[type];
  const work = it.sets.find((s) => !s.warmup) || it.sets[0] || {};
  const auto = restSeconds(restCategory(it.exerciseId, work));
  let n = 0;
  return `<div class="card item">
    ${itemHead(t, it, idx)}
    <div class="sets-head tpl-grid"><span>Série</span><span>${f1.label}</span><span>${f2.key === 'reps' ? 'Reps cible' : f2.label}</span><span></span></div>
    ${it.sets.map((s, j) => `<div class="set-row tpl-grid ${setRowClass(s)}">
      <button type="button" class="set-tag" data-action="tpl-toggle-warm" data-idx="${idx}" data-j="${j}" aria-label="${esc(SET_KIND_LABELS[setKind(s)])} · touche pour changer">${setTag(s, s.warmup ? n : ++n)}</button>
      ${setInput(idx, j, f1, s)}${setInput(idx, j, f2, s)}
      <button type="button" class="icon-btn" data-action="tpl-remove-set" data-idx="${idx}" data-j="${j}" aria-label="Supprimer la série">${icon('x')}</button>
    </div>`).join('')}
    <div class="item-foot">
      <button type="button" class="link" data-action="tpl-add-set" data-idx="${idx}">${icon('plus')} Série</button>
      ${type === 'cardio' ? '' : `<label class="rest-mini" title="Repos entre les séries de travail">${icon('timer')}
        <input class="num" inputmode="text" autocomplete="off" data-commit="tpl-rest" data-idx="${idx}" value="${esc(restInput(it.rest))}" placeholder="${esc(restInput(auto))}" aria-label="Repos entre les séries (vide = automatique)"></label>`}
      <input class="note-input" placeholder="Note (tempo, prise…)" data-bind="tpl-item" data-idx="${idx}" data-field="note" value="${esc(it.note || '')}">
    </div>
  </div>`;
}

/** Rest box of a circuit exercise: its own rest, or for the last one the end-of-round rest of the block. */
function circuitRestInput(t, it, idx, cfg, last) {
  return last
    ? `<input class="num" inputmode="text" autocomplete="off" data-commit="tpl-rest" data-block="${esc(it.block)}" value="${esc(restInput(cfg.restSec || 0))}" placeholder="0" aria-label="Récup en fin de tour">`
    : `<input class="num" inputmode="text" autocomplete="off" data-commit="tpl-rest" data-idx="${idx}" value="${esc(restInput(it.rest ?? 0))}" placeholder="0" aria-label="Repos avant l’exercice suivant">`;
}

/** In a circuit every round has the same target: one row, applied to all rounds, with the rest that follows. */
function circuitItemEditor(t, it, idx, cfg, last) {
  const type = exById(it.exerciseId)?.type || 'weight';
  const [f1, f2] = FIELDS[type];
  const s = it.sets[0] || {};
  const withRest = restBetween(cfg);
  return `<div class="card item">
    ${itemHead(t, it, idx)}
    <div class="sets-head tpl-grid ${withRest ? 'c4' : ''}"><span></span><span>${f1.label}</span><span>${f2.key === 'reps' ? 'Reps' : f2.label}</span><span>${withRest ? (last ? 'Récup fin' : 'Repos') : ''}</span></div>
    <div class="set-row tpl-grid ${withRest ? 'c4' : ''}">
      <span class="set-tag small-tag">/tour</span>
      ${setInput(idx, 0, f1, s, true)}${setInput(idx, 0, f2, s, true)}${withRest ? circuitRestInput(t, it, idx, cfg, last) : '<span></span>'}
    </div>
    <div class="item-foot">
      <input class="note-input" placeholder="Note (côté, tempo…)" data-bind="tpl-item" data-idx="${idx}" data-field="note" value="${esc(it.note || '')}">
    </div>
  </div>`;
}

export function blockHeader(name, cfg, action, extra = '') {
  if (!name && !action) return '';
  return `<div class="block-head">
    <h3 class="block-title">${esc(name || 'Hors bloc')}</h3>
    ${action ? `<button type="button" class="chip-btn ${cfg ? 'on' : ''}" data-action="${action}" data-block="${esc(name)}" ${extra}>${icon(cfg ? 'repeat' : 'more')} ${cfg ? esc(FORMATS[cfg.format]?.label || 'Circuit') : 'Format'}</button>` : ''}
  </div>
  ${cfg ? `<p class="circuit-sub">${esc(circuitLabel(cfg))}</p>` : ''}`;
}

export function blockRecap(items, cfg) {
  if (cfg) return '';
  const strength = items.filter((it) => (exById(it.exerciseId)?.type || 'weight') !== 'cardio');
  if (!strength.length) return '';
  const { all, work } = setTotals(strength);
  return `<div class="recap"><span>Total séries <strong>${all}</strong></span><span>Hors séries E / MEC <strong>${work}</strong></span></div>`;
}

/** "+ Exercice dans ce bloc / ce circuit": inserts right after the block's last item. */
export function addInBlockBtn(action, g, cfg) {
  if (!g.name) return '';
  const at = g.items.at(-1).idx + 1;
  return `<button type="button" class="link add-in-block" data-action="${action}" data-block="${esc(g.name)}" data-at="${at}">${icon('plus')} Exercice dans ${cfg ? 'ce circuit' : 'ce bloc'}</button>`;
}

const stepFields = (key, label, s) => `<div class="row2 step-fields">
    <label class="field"><span>${label}</span><input data-bind="tpl-step" data-step="${key}" data-field="text" value="${esc(s?.text || '')}" placeholder="Aucun"></label>
    <label class="field narrow"><span>Min</span><input inputmode="numeric" data-bind="tpl-step" data-step="${key}" data-field="min" value="${esc(s?.min ?? '')}"></label>
  </div>`;

function editorView() {
  const t = tplById(editingId);
  if (!t) return sheetBar('<button type="button" class="link" data-action="close-sheet">Fermer</button>', 'Séance supprimée');
  const dayOptions = [...DAYS.map((d, i) => [i + 1, d]), [0, 'Non planifiée']];
  const strength = t.items.some((i) => (exById(i.exerciseId)?.type || 'weight') !== 'cardio');
  const blocks = groupBlocks(t.items).map((g) => {
    const cfg = blockCfg(t, g.name);
    const its = g.items.map((x) => x.it);
    const lastIdx = g.items.at(-1).idx;
    return `${blockHeader(g.name, cfg, strength ? 'tpl-block' : '', `data-at="${g.items[0].idx}"`)}
      ${g.items.map(({ it, idx }) => (cfg ? circuitItemEditor(t, it, idx, cfg, idx === lastIdx) : itemEditor(t, it, idx))).join('')}
      ${addInBlockBtn('tpl-add-item', g, cfg)}
      ${blockRecap(its, cfg)}`;
  }).join('');
  return `${sheetBar(
    '<button type="button" class="link" data-action="close-sheet">OK</button>',
    t.name || 'Séance',
    `<button type="button" class="link strong" data-action="start-workout" data-id="${t.id}">${icon('play')} Démarrer</button>`,
  )}
  <div class="card form">
    <label class="field"><span>Nom</span><input data-bind="tpl" data-field="name" value="${esc(t.name)}"></label>
    <div class="row2">
      <label class="field"><span>Jour</span><select data-bind="tpl" data-field="day">
        ${dayOptions.map(([v, l]) => `<option value="${v}" ${(t.day || 0) === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label class="field"><span>Heure</span><input type="time" data-bind="tpl" data-field="time" value="${esc(t.time || '')}"></label>
    </div>
    <label class="field"><span>Type</span><select data-bind="tpl" data-field="kind">
      ${kinds().map((k) => `<option value="${esc(k.id)}" ${t.kind === k.id ? 'selected' : ''}>${esc(k.label)}</option>`).join('')}</select></label>
    ${stepFields('prep', 'Échauffement', t.prep)}
    ${stepFields('stretch', 'Étirements / fin de séance', t.stretch)}
    <label class="field"><span>Notes</span><textarea rows="2" data-bind="tpl" data-field="notes" placeholder="Consignes…">${esc(t.notes || '')}</textarea></label>
  </div>
  ${strength ? `<p class="totals">Total : ${totalSetCount(t)} séries · <strong>${workSetCount(t)} hors échauffement</strong>
    <span class="muted small">— touche le numéro d’une série pour en changer le type : travail → E (échauffement) → MEC (montée en charge, flamme). « Format » renomme un bloc ou le transforme en circuit (tours, EMOM, AMRAP…). ${icon('move')} déplace un exercice n’importe où (dans un bloc, un circuit ou seul). ${icon('timer')} = repos, vide = automatique ; « 1:30 », « 3 min » ou « 45 » (s).</span></p>` : ''}
  ${blocks}
  <button type="button" class="btn btn-secondary btn-block" data-action="tpl-add-item">${icon('plus')} Ajouter un exercice</button>
  <div class="split-actions">
    <button type="button" class="btn btn-ghost" data-action="tpl-duplicate">Dupliquer</button>
    <button type="button" class="btn btn-ghost danger" data-action="tpl-delete">Supprimer la séance</button>
  </div>`;
}

const current = () => tplById(editingId);

/** Same-kind sets (warm-up or working) of an item, other than j. */
const siblings = (sets, j) => sets.filter((x, k) => k !== j && !!x.warmup === !!sets[j].warmup);

/**
 * Item 5 of the feedback: after changing a set's load or reps, offer to apply it
 * to the whole exercise (same kind of sets) or to this set only.
 */
export async function askScope(sets, j, field, value, label) {
  const others = siblings(sets, j).filter((x) => String(x[field] ?? '') !== String(value ?? ''));
  if (!others.length) return false;
  const kind = sets[j].warmup ? 'échauffement' : 'travail';
  const v = await choiceSheet(`${label} : appliquer à tout l’exercice ?`, '', [
    { v: 'all', label: `Toutes les séries de ${kind} (${others.length + 1})`, style: 'primary' },
    { v: 'one', label: 'Seulement cette série' },
  ]);
  if (v !== 'all') return false;
  others.forEach((x) => { x[field] = value; });
  return true;
}

export function scopeLabel(field, value) {
  if (value == null || value === '') return field === 'reps' ? 'Reps effacées' : 'Valeur effacée';
  const v = inputVal(value);
  return { weight: `Charge ${v} kg`, reps: `${v} reps`, time: `${v} s`, distance: `${v} km`, duration: `${v} min` }[field] || v;
}

const readSet = (f, v) => (f === 'reps' ? (v.trim() || null) : parseNum(v));

bind({
  tpl: (el) => {
    const t = current();
    const f = el.dataset.field;
    t[f] = f === 'day' ? Number(el.value) : el.value;
    saveSoon();
  },
  'tpl-item': (el) => {
    current().items[+el.dataset.idx][el.dataset.field] = el.value;
    saveSoon();
  },
  'tpl-step': (el) => {
    const t = current();
    const k = el.dataset.step;
    const step = { text: '', min: null, ...(t[k] || {}) };
    step[el.dataset.field] = el.dataset.field === 'min' ? parseNum(el.value) : el.value;
    t[k] = step.text.trim() || step.min ? step : null;
    saveSoon();
  },
  'tpl-set': (el) => {
    const it = current().items[+el.dataset.idx];
    const f = el.dataset.field;
    const v = readSet(f, el.value);
    if (el.dataset.all) it.sets.forEach((s) => { s[f] = v; });
    else it.sets[+el.dataset.j][f] = v;
    saveSoon();
  },
});

commit({
  'tpl-set-scope': async (el) => {
    if (el.dataset.all) return;
    const it = current().items[+el.dataset.idx];
    const f = el.dataset.field;
    const v = readSet(f, el.value);
    if (await askScope(it.sets, +el.dataset.j, f, v, scopeLabel(f, v))) {
      save();
      refresh();
    }
  },
  'tpl-rest': (el) => {
    const t = current();
    const v = parseRest(el.value);
    if (el.value.trim() && v == null) {
      toast('Repos : écris par ex. 30, 1:30 ou 3 min');
      return refresh();
    }
    if (el.dataset.block != null) {
      const cfg = blockCfg(t, el.dataset.block);
      if (cfg) cfg.restSec = v ?? 0;
    } else {
      const it = t.items[+el.dataset.idx];
      if (v == null && !blockCfg(t, it.block)) delete it.rest;
      else it.rest = v ?? 0;
    }
    save();
    refresh();
  },
});

// ---------- Block format (name, classic / circuit) ----------

let blockEdit = null; // { name, newName, at, cfg, rounds }

/** Items of the block whose first item is at index `at` (a block = a run of consecutive items with the same name). */
const groupAt = (t, at) => groupBlocks(t.items).find((g) => g.items[0].idx === at)?.items.map((x) => x.it) || [];

/** Drops circuit settings no item uses any more. */
export function cleanBlocks(owner) {
  for (const k of Object.keys(owner.blocks || {})) {
    if (!(owner.items || owner.entries).some((i) => (i.block || '') === k)) delete owner.blocks[k];
  }
}

/** A template item that lands in a circuit gets one identical set per round, and a rest before the next exercise. */
export function fitItemToBlock(t, it) {
  const cfg = blockCfg(t, it.block);
  if (!cfg) return;
  const others = t.items.filter((i) => i !== it && (i.block || '') === (it.block || ''));
  const rounds = Math.max(cfg.rounds || 1, ...others.map((i) => i.sets.length));
  const base = { ...([...it.sets].reverse().find((x) => !x.warmup) || it.sets[0] || defaultSets(exById(it.exerciseId)?.type)[0]) };
  setSetKind(base, '');
  it.sets = Array.from({ length: rounds }, () => ({ ...base }));
  if (restBetween(cfg) && it.rest == null) it.rest = others[0]?.rest ?? 30;
}

function blockView() {
  const t = current();
  const c = blockEdit.cfg;
  const fmt = c ? c.format : 'classic';
  const opt = (v, l) => `<button type="button" class="seg-btn ${fmt === v ? 'on' : ''}" data-action="blk-format" data-v="${v}">${l}</button>`;
  const num = (f, label, unit) => `<label class="field"><span>${label}</span>
    <input inputmode="numeric" data-bind="blk" data-field="${f}" value="${esc(c[f] ?? '')}" placeholder="${unit}"></label>`;
  const count = groupAt(t, blockEdit.at).length;
  return `${sheetBar('<button type="button" class="link" data-action="close-sheet">Annuler</button>', blockEdit.name || 'Hors bloc',
    '<button type="button" class="link strong" data-action="blk-save">OK</button>')}
  <div class="card form">
    <label class="field"><span>Nom du bloc</span><input data-bind="blk-name" value="${esc(blockEdit.newName)}" placeholder="${c ? 'Circuit' : 'Vide = exercices hors bloc'}"></label>
  </div>
  <div class="seg wrap">${opt('classic', 'Classique')}${Object.entries(FORMATS).map(([k, f]) => opt(k, f.label)).join('')}</div>
  <p class="muted small pad">${c ? esc(FORMATS[c.format].hint) : 'Séries classiques : chaque série validée lance le repos (3 min gros exercice, 2 min en MEC, 1 min 30 isolation, 30 s poids du corps), ou celui que tu as réglé sur l’exercice.'}</p>
  ${c ? `<div class="card form">
    <div class="row2">
      ${c.format === 'amrap' ? num('capMin', 'Durée (min)', '12') : num('rounds', 'Tours', '4')}
      <label class="field"><span>Récup en fin de tour</span>
        <input inputmode="text" autocomplete="off" data-bind="blk-rest" value="${esc(restInput(c.restSec ?? 0))}" placeholder="ex : 3 min"></label>
    </div>
    ${c.format === 'emom' ? `<div class="row2">${num('intervalSec', 'Temps par exercice (s)', '60')}<span></span></div>` : ''}
    ${c.format === 'amrap' ? `<div class="row2">${num('rounds', 'Tours prévus (repère)', '4')}<span></span></div>` : ''}
    ${restBetween(c) ? '<p class="muted small">Le repos entre deux exercices se règle sur chaque exercice du circuit (case « Repos »).</p>' : ''}
  </div>` : ''}
  <p class="muted small pad">${count} exercice${count > 1 ? 's' : ''} dans ce bloc.</p>`;
}

bind({
  blk: (el) => { blockEdit.cfg[el.dataset.field] = parseNum(el.value); },
  'blk-rest': (el) => { blockEdit.cfg.restSec = parseRest(el.value) ?? 0; },
  'blk-name': (el) => { blockEdit.newName = el.value; },
});

on({
  'tpl-block': (el) => {
    const name = el.dataset.block;
    const at = +el.dataset.at;
    const cfg = blockCfg(current(), name);
    const rounds = Math.max(...groupAt(current(), at).map((i) => i.sets.length), 1);
    blockEdit = { name, newName: name, at, cfg: cfg ? { ...cfg } : null, rounds };
    openSheet(blockView);
  },
  'blk-format': (el) => {
    const v = el.dataset.v;
    if (v === 'classic') blockEdit.cfg = null;
    else blockEdit.cfg = { ...defaultCircuit(blockEdit.cfg?.rounds || blockEdit.rounds || 3), ...(blockEdit.cfg || {}), format: v };
    refresh();
  },
  'blk-save': () => {
    const t = current();
    const { name, cfg, at } = blockEdit;
    const group = groupAt(t, at);
    const wasCircuit = !!blockCfg(t, name);
    let newName = (blockEdit.newName || '').trim();
    if (cfg && !newName) newName = 'Circuit';
    t.blocks ??= {};
    group.forEach((it) => { it.block = newName; });
    if (!cfg) {
      if (newName) delete t.blocks[newName];
    } else {
      cfg.rounds = Math.max(1, Math.round(cfg.rounds || 1));
      cfg.restSec = Math.max(0, Math.round(cfg.restSec ?? 0));
      cfg.intervalSec = Math.max(5, Math.round(cfg.intervalSec || 60));
      cfg.capMin = Math.max(1, Math.round(cfg.capMin || 12));
      t.blocks[newName] = cfg;
    }
    for (const it of group) {
      // A classic rest override means nothing in a circuit, and the other way round.
      if (wasCircuit !== !!cfg) delete it.rest;
      if (cfg) it.sets = it.sets.slice(0, cfg.rounds);
    }
    group.forEach((it) => fitItemToBlock(t, it)); // one set per round, all identical
    cleanBlocks(t);
    save();
    closeSheet();
    refresh();
  },
});

// ---------- Placement: where an exercise goes (add / move) ----------

let place = null; // { title, verb, exerciseId, note, owner, items, flat, rows, sel, name, cb }

const exLabel = (it) => `${exName(it.exerciseId, it.name)}${it.note ? ` (${it.note})` : ''}`;

/**
 * Every place an exercise can go, in session order: inside each block or circuit (first, or after one of
 * its exercises), or alone, outside any block, between blocks. `items` leaves out the exercise being moved.
 * Returns rows for the <select>: single options and groups of options (one group per block).
 */
function placeRows(owner, items) {
  const groups = groupBlocks(items);
  const rows = [];
  const alone = (at, label) => rows.push({ opt: { at, block: '', alone: true, label } });
  groups.forEach((g, gi) => {
    const prev = groups[gi - 1];
    if (g.name && (!prev || prev.name)) alone(g.items[0].idx, prev ? `Seul, entre « ${prev.name} » et « ${g.name} »` : 'Seul, au début de la séance');
    const cfg = blockCfg(owner, g.name);
    const where = !g.name ? 'Seul' : cfg ? 'Dans le circuit' : 'Dans le bloc';
    const opt = (at, label) => ({ at, block: g.name, alone: !g.name, label: `${where} · ${label}` });
    rows.push({
      group: !g.name ? 'Hors bloc' : `${cfg ? 'Circuit' : 'Bloc'} · ${g.name}`,
      opts: [
        opt(g.items[0].idx, `en premier, avant « ${exLabel(g.items[0].it)} »`),
        ...g.items.map(({ it, idx }) => opt(idx + 1, `après « ${exLabel(it)} »`)),
      ],
    });
  });
  if (!groups.length || groups.at(-1).name) alone(items.length, groups.length ? 'Seul, à la fin de la séance' : 'Dans la séance');
  return rows;
}

/**
 * Sheet with a drop-down of every position (blocks and circuits as headings, their exercises inside),
 * and a preview of the session with the exercise in place. cb({ at, block }) with `at` an index in `items`.
 */
export function openPlacement({ owner, items, exerciseId, note = '', preset = null, title = 'Où le placer ?', verb = 'Ajouter' }, cb) {
  const rows = placeRows(owner, items);
  const flat = rows.flatMap((r) => (r.group ? r.opts : [r.opt]));
  let sel = flat.length - 1;
  if (preset) {
    const k = flat.findIndex((o) => o.at === preset.at && o.block === (preset.block || ''));
    if (k >= 0) sel = k;
  }
  place = { title, verb, exerciseId, note, owner, items, rows, flat, sel, name: '', cb };
  openSheet(placeView, { full: true });
}

function placePreview() {
  const o = place.flat[place.sel];
  const block = o.alone ? place.name.trim() : o.block;
  const list = place.items.map((it) => ({ it }));
  list.splice(o.at, 0, { it: { exerciseId: place.exerciseId, note: place.note, block }, mine: true });
  const groups = [];
  for (const x of list) {
    const b = x.it.block || '';
    if (groups.at(-1)?.name === b) groups.at(-1).list.push(x);
    else groups.push({ name: b, list: [x] });
  }
  return groups.map((g) => {
    const cfg = blockCfg(place.owner, g.name);
    return `<div class="pv-block ${g.name ? '' : 'alone'}">
      ${g.name ? `<div class="pv-head">${cfg ? icon('repeat') : ''}${esc(g.name)}</div>` : ''}
      ${g.list.map((x) => `<div class="pv-ex ${x.mine ? 'mine' : ''}">${x.mine ? icon('arrowUp') : ''}${esc(exLabel(x.it))}</div>`).join('')}
    </div>`;
  }).join('');
}

function placeView() {
  if (!place) return '';
  const o = place.flat[place.sel];
  let k = -1;
  const option = (x) => { k++; return `<option value="${k}" ${k === place.sel ? 'selected' : ''}>${esc(x.label)}</option>`; };
  const options = place.rows.map((r) => (r.group
    ? `<optgroup label="${esc(r.group)}">${r.opts.map(option).join('')}</optgroup>`
    : option(r.opt))).join('');
  return `${sheetBar('<button type="button" class="link" data-action="close-sheet">Annuler</button>', place.title,
    `<button type="button" class="link strong" data-action="place-ok">${esc(place.verb)}</button>`)}
  <p class="place-ex"><strong>${esc(exLabel({ exerciseId: place.exerciseId, note: place.note }))}</strong></p>
  <div class="card form">
    <label class="field"><span>Position dans la séance</span><select data-bind="place-sel">${options}</select></label>
    ${o.alone ? `<label class="field"><span>Nouveau bloc (facultatif)</span>
      <input data-bind="place-name" value="${esc(place.name)}" placeholder="Ex : Bloc technique · DC barre" autocomplete="off"></label>
      <p class="muted small">Vide : l’exercice reste seul, hors bloc. Avec un nom, il ouvre un nouveau bloc que « Format » peut passer en circuit.</p>` : ''}
  </div>
  <h3 class="section-title">Aperçu</h3>
  <div class="card pv" id="place-preview">${placePreview()}</div>
  <button type="button" class="btn btn-primary btn-block" data-action="place-ok">${esc(place.verb)}</button>`;
}

bind({
  'place-sel': (el) => {
    place.sel = +el.value;
    refresh();
  },
  'place-name': (el) => {
    place.name = el.value;
    const pv = document.getElementById('place-preview');
    if (pv) pv.innerHTML = placePreview();
  },
});

on({
  'place-ok': () => {
    const o = place.flat[place.sel];
    const { cb } = place;
    const res = { at: o.at, block: o.alone ? place.name.trim() : o.block };
    place = null;
    closeSheet();
    cb(res);
  },
});

// ---------- Editor actions ----------

on({
  'edit-template': (el) => openTemplateEditor(el.dataset.id),
  'new-template': (el) => openTemplateEditor(newTemplate(Number(el.dataset.day) || 0).id),
  // « + Ajouter un exercice » (end of the session by default) or « + Exercice dans ce bloc / ce circuit » (end of that block).
  'tpl-add-item': (el) => {
    const t = current();
    const preset = el.dataset.at != null ? { at: +el.dataset.at, block: el.dataset.block } : null;
    openExercisePicker((exId) => {
      openPlacement({ owner: t, items: t.items, exerciseId: exId, preset }, ({ at, block }) => {
        const it = { id: uid(), exerciseId: exId, block, sets: defaultSets(exById(exId)?.type ?? 'weight'), note: '' };
        t.items.splice(Math.min(at, t.items.length), 0, it);
        fitItemToBlock(t, it);
        save();
        refresh();
      });
    });
  },
  'tpl-place': (el) => {
    const t = current();
    const idx = +el.dataset.idx;
    const it = t.items[idx];
    openPlacement({
      owner: t, items: t.items.filter((x) => x !== it), exerciseId: it.exerciseId, note: it.note,
      preset: { at: idx, block: it.block || '' }, title: 'Déplacer', verb: 'Déplacer',
    }, ({ at, block }) => {
      const was = !!blockCfg(t, it.block);
      t.items.splice(t.items.indexOf(it), 1);
      it.block = block;
      if (was !== !!blockCfg(t, block)) delete it.rest;
      t.items.splice(Math.min(at, t.items.length), 0, it);
      fitItemToBlock(t, it);
      cleanBlocks(t);
      save();
      refresh();
    });
  },
  'tpl-move': (el) => {
    const items = current().items;
    const i = +el.dataset.idx;
    const j = i + Number(el.dataset.dir);
    if (!sameBlock(items, i, j)) return;
    [items[i], items[j]] = [items[j], items[i]];
    save();
    refresh();
  },
  'tpl-remove-item': async (el) => {
    const t = current();
    const it = t.items[+el.dataset.idx];
    if (!(await confirmSheet(`Retirer « ${exById(it.exerciseId)?.name ?? 'cet exercice'} » de la séance ?`, '', 'Retirer'))) return;
    t.items.splice(+el.dataset.idx, 1);
    cleanBlocks(t);
    save();
    refresh();
  },
  'tpl-add-set': (el) => {
    const it = current().items[+el.dataset.idx];
    const last = [...it.sets].reverse().find((s) => !s.warmup) || it.sets.at(-1);
    const set = last ? { ...last } : defaultSets(exById(it.exerciseId)?.type)[0];
    setSetKind(set, '');
    it.sets.push(set);
    save();
    refresh();
  },
  'tpl-remove-set': (el) => {
    current().items[+el.dataset.idx].sets.splice(+el.dataset.j, 1);
    save();
    refresh();
  },
  // Travail → E (échauffement) → MEC (montée en charge) → travail.
  'tpl-toggle-warm': (el) => {
    const s = current().items[+el.dataset.idx].sets[+el.dataset.j];
    setSetKind(s, nextSetKind(setKind(s)));
    save();
    refresh();
  },
  'tpl-duplicate': () => {
    const copy = duplicateTemplate(editingId);
    closeSheet();
    openTemplateEditor(copy.id);
    toast('Séance dupliquée');
  },
  'tpl-delete': async () => {
    const t = current();
    if (!(await confirmSheet(`Supprimer « ${t.name} » du programme ?`, 'Les séances déjà enregistrées restent dans l’historique.'))) return;
    deleteTemplate(t.id);
    closeSheet();
    toast('Séance supprimée');
  },
});

export const templatesForDay = (day) => sortedTemplates().filter((t) => t.day === day);
