// Weekly program (the PDF's "Programme hebdomadaire") + template editor.
import {
  deleteTemplate, duplicateTemplate, exById, kindOf, kinds, newTemplate, save, saveSoon, sortedTemplates, tplById, uid,
} from '../store.js';
import { formatSet, readyToProgress } from '../stats.js';
import {
  bind, closeSheet, confirmSheet, DAYS, esc, FIELDS, icon, inputVal, kindStyle, on, openSheet, parseNum, refresh, sheetBar, toast,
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

function setInput(t, idx, j, f, s) {
  // In the program, reps are a target and may be a range ("6-8"), so a text keyboard is used.
  const isReps = f.key === 'reps';
  return `<input class="num" ${isReps ? 'inputmode="text"' : `inputmode="${f.mode}"`} data-bind="tpl-set"
    data-idx="${idx}" data-j="${j}" data-field="${f.key}" value="${esc(inputVal(s[f.key]))}" placeholder="${isReps ? '8-12' : '–'}">`;
}

function itemEditor(t, it, idx) {
  const ex = exById(it.exerciseId);
  const type = ex?.type || 'weight';
  const [f1, f2] = FIELDS[type];
  const prevBlock = idx > 0 ? t.items[idx - 1].block : null;
  let n = 0;
  return `${it.block && it.block !== prevBlock ? `<h3 class="block-title">${esc(it.block)}</h3>` : ''}
  <div class="card item">
    <div class="item-head">
      <div class="grow">
        <strong>${esc(ex?.name ?? 'Exercice supprimé')}</strong>
        ${ex?.notes ? `<small class="muted">${esc(ex.notes)}</small>` : ''}
        ${readyToProgress(it) ? `<span class="badge good">${icon('arrowUp')} PROG OK · augmente la charge</span>` : ''}
      </div>
      <button type="button" class="icon-btn" data-action="tpl-move" data-idx="${idx}" data-dir="-1" aria-label="Monter" ${idx === 0 ? 'disabled' : ''}>${icon('up')}</button>
      <button type="button" class="icon-btn" data-action="tpl-move" data-idx="${idx}" data-dir="1" aria-label="Descendre" ${idx === t.items.length - 1 ? 'disabled' : ''}>${icon('down')}</button>
      <button type="button" class="icon-btn danger" data-action="tpl-remove-item" data-idx="${idx}" aria-label="Retirer">${icon('trash')}</button>
    </div>
    <input class="block-input" placeholder="Bloc (ex : Bloc A · Musculation)" data-bind="tpl-item" data-idx="${idx}" data-field="block" value="${esc(it.block || '')}">
    <div class="sets-head tpl-grid"><span>Série</span><span>${f1.label}</span><span>${f2.key === 'reps' ? 'Reps cible' : f2.label}</span><span></span></div>
    ${it.sets.map((s, j) => `<div class="set-row tpl-grid ${s.warmup ? 'warm' : ''}">
      <button type="button" class="set-tag" data-action="tpl-toggle-warm" data-idx="${idx}" data-j="${j}" aria-label="Échauffement oui/non">${s.warmup ? 'É' : ++n}</button>
      ${setInput(t, idx, j, f1, s)}${setInput(t, idx, j, f2, s)}
      <button type="button" class="icon-btn" data-action="tpl-remove-set" data-idx="${idx}" data-j="${j}" aria-label="Supprimer la série">${icon('x')}</button>
    </div>`).join('')}
    <div class="item-foot">
      <button type="button" class="link" data-action="tpl-add-set" data-idx="${idx}">${icon('plus')} Série</button>
      <input class="note-input" placeholder="Note (tempo, prise…)" data-bind="tpl-item" data-idx="${idx}" data-field="note" value="${esc(it.note || '')}">
    </div>
  </div>`;
}

function editorView() {
  const t = tplById(editingId);
  if (!t) return sheetBar('<button type="button" class="link" data-action="close-sheet">Fermer</button>', 'Séance supprimée');
  const dayOptions = [...DAYS.map((d, i) => [i + 1, d]), [0, 'Non planifiée']];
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
    <label class="field"><span>Notes</span><textarea rows="2" data-bind="tpl" data-field="notes" placeholder="Échauffement, consignes…">${esc(t.notes || '')}</textarea></label>
  </div>
  <p class="totals">Total : ${totalSetCount(t)} séries · <strong>${workSetCount(t)} hors échauffement</strong>
    <span class="muted small">— touche le numéro d’une série pour la passer en échauffement (É).</span></p>
  ${t.items.map((it, idx) => itemEditor(t, it, idx)).join('')}
  <button type="button" class="btn btn-secondary btn-block" data-action="tpl-add-item">${icon('plus')} Ajouter un exercice</button>
  <div class="split-actions">
    <button type="button" class="btn btn-ghost" data-action="tpl-duplicate">Dupliquer</button>
    <button type="button" class="btn btn-ghost danger" data-action="tpl-delete">Supprimer la séance</button>
  </div>`;
}

const current = () => tplById(editingId);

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
  'tpl-set': (el) => {
    const set = current().items[+el.dataset.idx].sets[+el.dataset.j];
    const f = el.dataset.field;
    set[f] = f === 'reps' ? (el.value.trim() || null) : parseNum(el.value);
    saveSoon();
  },
});

on({
  'edit-template': (el) => openTemplateEditor(el.dataset.id),
  'new-template': (el) => openTemplateEditor(newTemplate(Number(el.dataset.day) || 0).id),
  'tpl-add-item': () => {
    const t = current();
    openExercisePicker((exId) => {
      const type = exById(exId)?.type ?? 'weight';
      t.items.push({ id: uid(), exerciseId: exId, block: t.items.at(-1)?.block ?? '', sets: defaultSets(type), note: '' });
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
