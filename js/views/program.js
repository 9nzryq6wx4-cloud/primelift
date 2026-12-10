// Weekly program (the PDF's "Programme hebdomadaire") + template editor.
import {
  deleteTemplate, duplicateTemplate, exById, kindOf, kinds, newTemplate, save, saveSoon, sortedTemplates, tplById, uid,
} from '../store.js';
import { formatSet, readyToProgress } from '../stats.js';
import { blockCfg, circuitLabel, defaultCircuit, FORMATS, groupBlocks, loadHint, setTotals } from '../training.js';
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

function itemHead(t, it, idx) {
  const ex = exById(it.exerciseId);
  const hint = loadHint(it.exerciseId);
  return `<div class="item-head">
      <div class="grow">
        <strong>${esc(ex?.name ?? 'Exercice supprimé')}</strong>
        ${ex?.notes || hint ? `<small class="muted">${esc([ex?.notes, hint].filter(Boolean).join(' · '))}</small>` : ''}
        ${readyToProgress(it) ? `<span class="badge good">${icon('arrowUp')} PROG OK · augmente la charge</span>` : ''}
      </div>
      <button type="button" class="icon-btn" data-action="tpl-move" data-idx="${idx}" data-dir="-1" aria-label="Monter" ${idx === 0 ? 'disabled' : ''}>${icon('up')}</button>
      <button type="button" class="icon-btn" data-action="tpl-move" data-idx="${idx}" data-dir="1" aria-label="Descendre" ${idx === t.items.length - 1 ? 'disabled' : ''}>${icon('down')}</button>
      <button type="button" class="icon-btn danger" data-action="tpl-remove-item" data-idx="${idx}" aria-label="Retirer">${icon('trash')}</button>
    </div>
    <input class="block-input" placeholder="Bloc (ex : Bloc A · Musculation)" data-commit="tpl-block-name" data-idx="${idx}" value="${esc(it.block || '')}">`;
}

function itemEditor(t, it, idx) {
  const type = exById(it.exerciseId)?.type || 'weight';
  const [f1, f2] = FIELDS[type];
  let n = 0;
  return `<div class="card item">
    ${itemHead(t, it, idx)}
    <div class="sets-head tpl-grid"><span>Série</span><span>${f1.label}</span><span>${f2.key === 'reps' ? 'Reps cible' : f2.label}</span><span></span></div>
    ${it.sets.map((s, j) => `<div class="set-row tpl-grid ${s.warmup ? 'warm' : ''}">
      <button type="button" class="set-tag" data-action="tpl-toggle-warm" data-idx="${idx}" data-j="${j}" aria-label="Montée en charge oui/non">${s.warmup ? icon('flame') : ++n}</button>
      ${setInput(idx, j, f1, s)}${setInput(idx, j, f2, s)}
      <button type="button" class="icon-btn" data-action="tpl-remove-set" data-idx="${idx}" data-j="${j}" aria-label="Supprimer la série">${icon('x')}</button>
    </div>`).join('')}
    <div class="item-foot">
      <button type="button" class="link" data-action="tpl-add-set" data-idx="${idx}">${icon('plus')} Série</button>
      <input class="note-input" placeholder="Note (tempo, prise…)" data-bind="tpl-item" data-idx="${idx}" data-field="note" value="${esc(it.note || '')}">
    </div>
  </div>`;
}

/** In a circuit every round has the same target: one row, applied to all rounds. */
function circuitItemEditor(t, it, idx) {
  const type = exById(it.exerciseId)?.type || 'weight';
  const [f1, f2] = FIELDS[type];
  const s = it.sets[0] || {};
  return `<div class="card item">
    ${itemHead(t, it, idx)}
    <div class="sets-head tpl-grid"><span></span><span>${f1.label}</span><span>${f2.key === 'reps' ? 'Reps' : f2.label}</span><span></span></div>
    <div class="set-row tpl-grid">
      <span class="set-tag small-tag">/tour</span>
      ${setInput(idx, 0, f1, s, true)}${setInput(idx, 0, f2, s, true)}<span></span>
    </div>
    <div class="item-foot">
      <input class="note-input" placeholder="Note (côté, tempo…)" data-bind="tpl-item" data-idx="${idx}" data-field="note" value="${esc(it.note || '')}">
    </div>
  </div>`;
}

export function blockHeader(name, cfg, action, extra = '') {
  if (!name && !action) return '';
  return `<div class="block-head">
    <h3 class="block-title">${esc(name || 'Sans bloc')}</h3>
    ${action ? `<button type="button" class="chip-btn ${cfg ? 'on' : ''}" data-action="${action}" data-block="${esc(name)}" ${extra}>${icon(cfg ? 'repeat' : 'more')} ${cfg ? esc(FORMATS[cfg.format]?.label || 'Circuit') : 'Format'}</button>` : ''}
  </div>
  ${cfg ? `<p class="circuit-sub">${esc(circuitLabel(cfg))}</p>` : ''}`;
}

export function blockRecap(items, cfg) {
  if (cfg) return '';
  const strength = items.filter((it) => (exById(it.exerciseId)?.type || 'weight') !== 'cardio');
  if (!strength.length) return '';
  const { all, work } = setTotals(strength);
  return `<div class="recap"><span>Total séries <strong>${all}</strong></span><span>Hors séries MEC <strong>${work}</strong></span></div>`;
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
    return `${blockHeader(g.name, cfg, strength ? 'tpl-block' : '')}
      ${g.items.map(({ it, idx }) => (cfg ? circuitItemEditor(t, it, idx) : itemEditor(t, it, idx))).join('')}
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
    <span class="muted small">— touche le numéro d’une série pour la passer en montée en charge (flamme). « Format » transforme un bloc en circuit (tours, EMOM, AMRAP…).</span></p>` : ''}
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
  'tpl-block-name': (el) => {
    const t = current();
    const it = t.items[+el.dataset.idx];
    const old = it.block || '';
    const name = el.value.trim();
    if (name === old) return;
    it.block = name;
    // Keep the circuit settings when the last item of a block is renamed.
    if (t.blocks?.[old] && !t.items.some((x) => (x.block || '') === old)) {
      t.blocks[name] ??= t.blocks[old];
      delete t.blocks[old];
    }
    save();
    refresh();
  },
});

// ---------- Block format (classic / circuit) ----------

let blockEdit = null; // { name, cfg }

function blockView() {
  const t = current();
  const c = blockEdit.cfg;
  const fmt = c ? c.format : 'classic';
  const opt = (v, l) => `<button type="button" class="seg-btn ${fmt === v ? 'on' : ''}" data-action="blk-format" data-v="${v}">${l}</button>`;
  const num = (f, label, unit) => `<label class="field"><span>${label}</span>
    <input inputmode="numeric" data-bind="blk" data-field="${f}" value="${esc(c[f] ?? '')}" placeholder="${unit}"></label>`;
  return `${sheetBar('<button type="button" class="link" data-action="close-sheet">Annuler</button>', blockEdit.name || 'Bloc',
    '<button type="button" class="link strong" data-action="blk-save">OK</button>')}
  <div class="seg wrap">${opt('classic', 'Classique')}${Object.entries(FORMATS).map(([k, f]) => opt(k, f.label)).join('')}</div>
  <p class="muted small pad">${c ? esc(FORMATS[c.format].hint) : 'Séries classiques : chaque série validée lance le repos (3 min gros exercice, 1 min 30 isolation, 30 s poids du corps).'}</p>
  ${c ? `<div class="card form">
    <div class="row2">
      ${c.format === 'amrap' ? num('capMin', 'Durée (min)', '12') : num('rounds', 'Tours', '4')}
      ${num('restSec', c.format === 'emom' ? 'Récup en fin de tour (s)' : 'Récup entre les tours (s)', '30')}
    </div>
    ${c.format === 'emom' ? `<div class="row2">${num('intervalSec', 'Temps par exercice (s)', '60')}<span></span></div>` : ''}
    ${c.format === 'amrap' ? `<div class="row2">${num('rounds', 'Tours prévus (repère)', '4')}<span></span></div>` : ''}
  </div>` : ''}
  <p class="muted small pad">${t.items.filter((i) => (i.block || '') === blockEdit.name).length} exercice(s) dans ce bloc.</p>`;
}

bind({
  blk: (el) => { blockEdit.cfg[el.dataset.field] = parseNum(el.value); },
});

on({
  'tpl-block': (el) => {
    const name = el.dataset.block;
    const cfg = blockCfg(current(), name);
    const rounds = Math.max(...current().items.filter((i) => (i.block || '') === name).map((i) => i.sets.length), 1);
    blockEdit = { name, cfg: cfg ? { ...cfg } : null, rounds };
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
    const { name, cfg } = blockEdit;
    t.blocks ??= {};
    if (!cfg) delete t.blocks[name];
    else {
      cfg.rounds = Math.max(1, Math.round(cfg.rounds || 1));
      cfg.restSec = Math.max(0, Math.round(cfg.restSec ?? 0));
      cfg.intervalSec = Math.max(5, Math.round(cfg.intervalSec || 60));
      cfg.capMin = Math.max(1, Math.round(cfg.capMin || 12));
      t.blocks[name] = cfg;
      // One set per round, all identical (circuits are planned per round).
      for (const it of t.items.filter((i) => (i.block || '') === name)) {
        const base = { ...([...it.sets].reverse().find((s) => !s.warmup) || it.sets[0] || defaultSets(exById(it.exerciseId)?.type)[0]), warmup: false };
        it.sets = Array.from({ length: cfg.rounds }, () => ({ ...base }));
      }
    }
    save();
    closeSheet();
    refresh();
  },
});

on({
  'edit-template': (el) => openTemplateEditor(el.dataset.id),
  'new-template': (el) => openTemplateEditor(newTemplate(Number(el.dataset.day) || 0).id),
  'tpl-add-item': (el) => {
    const t = current();
    const inBlock = el.dataset.block != null;
    openExercisePicker((exId) => {
      const type = exById(exId)?.type ?? 'weight';
      const block = inBlock ? el.dataset.block : (t.items.at(-1)?.block ?? '');
      const cfg = blockCfg(t, block);
      const rounds = cfg ? Math.max(cfg.rounds || 1, ...t.items.filter((i) => (i.block || '') === block).map((i) => i.sets.length)) : 0;
      const sets = cfg ? Array.from({ length: rounds }, () => ({ ...defaultSets(type)[0] })) : defaultSets(type);
      const at = inBlock ? Math.min(+el.dataset.at, t.items.length) : t.items.length;
      t.items.splice(at, 0, { id: uid(), exerciseId: exId, block, sets, note: '' });
      save();
      refresh();
    });
  },
  'tpl-move': (el) => {
    const items = current().items;
    const i = +el.dataset.idx;
    const j = i + Number(el.dataset.dir);
    if (j < 0 || j >= items.length) return;
    [items[i], items[j]] = [items[j], items[i]];
    save();
    refresh();
  },
  'tpl-remove-item': async (el) => {
    const t = current();
    const it = t.items[+el.dataset.idx];
    if (!(await confirmSheet(`Retirer « ${exById(it.exerciseId)?.name ?? 'cet exercice'} » de la séance ?`, '', 'Retirer'))) return;
    t.items.splice(+el.dataset.idx, 1);
    save();
    refresh();
  },
  'tpl-add-set': (el) => {
    const it = current().items[+el.dataset.idx];
    const last = [...it.sets].reverse().find((s) => !s.warmup) || it.sets.at(-1);
    it.sets.push(last ? { ...last, warmup: false } : defaultSets(exById(it.exerciseId)?.type)[0]);
    save();
    refresh();
  },
  'tpl-remove-set': (el) => {
    current().items[+el.dataset.idx].sets.splice(+el.dataset.j, 1);
    save();
    refresh();
  },
  'tpl-toggle-warm': (el) => {
    const s = current().items[+el.dataset.idx].sets[+el.dataset.j];
    s.warmup = !s.warmup;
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
