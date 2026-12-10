// Exercise library: picker, list, create / edit / delete / merge.
import {
  data, deleteExercise, exById, exerciseUsage, mergeExercise, saveExercise,
} from '../store.js';
import { formatSet, lastEntry } from '../stats.js';
import { EXERCISE_REST_CATS, guessRest, REST_CATS, restSeconds } from '../training.js';
import {
  $, actions, bind, closeSheet, confirmSheet, esc, EX_TYPES, fmtRest, icon, inputVal, MUSCLES, norm, on, openSheet, parseNum, refresh, segmented,
  sheetBar, toast,
} from '../ui.js';

const STRENGTH_TYPES = ['weight', 'bodyweight', 'time'];

/** Exercises grouped by muscle, in MUSCLES order, filtered by query (+ optional muscle / family filters). */
function groupedList(query, action, { muscle = '', family = '', rich = false } = {}) {
  const q = norm(query);
  const list = data().exercises
    .filter((e) => !q || norm(e.name).includes(q) || norm(e.muscle).includes(q) || norm(e.equipment).includes(q))
    .filter((e) => !muscle || e.muscle === muscle)
    .filter((e) => !family || (family === 'cardio' ? e.type === 'cardio' : STRENGTH_TYPES.includes(e.type)))
    .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  if (!list.length) return '<p class="empty">Aucun exercice trouvé.</p>';
  if (rich) return richGroups(list);
  const groups = new Map();
  for (const e of list) {
    const g = MUSCLES.includes(e.muscle) ? e.muscle : 'Autre';
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g).push(e);
  }
  return MUSCLES.filter((m) => groups.has(m)).map((m) => `
    <h4 class="group-title">${esc(m)}</h4>
    <div class="list">${groups.get(m).map((e) => `
      <button type="button" class="list-row" data-action="${action}" data-id="${e.id}">
        <span class="grow"><span>${esc(e.name)}</span>
          ${e.equipment || e.notes ? `<small class="muted">${esc([e.equipment, e.notes].filter(Boolean).join(' · '))}</small>` : ''}
        </span>${action === 'ex-edit' ? icon('chevron', 'muted') : icon('plus', 'accent')}
      </button>`).join('')}
    </div>`).join('');
}

// ---------- Picker ----------

const picker = { cb: null, q: '', title: '' };

export function openExercisePicker(cb, title = 'Ajouter un exercice') {
  Object.assign(picker, { cb, q: '', title });
  openSheet(pickerView, { full: true });
}

function pickerView() {
  return `${sheetBar('<button type="button" class="link" data-action="close-sheet">Annuler</button>', picker.title)}
    <input class="search" type="search" placeholder="Rechercher (nom, muscle, matériel)" data-bind="picker-q" value="${esc(picker.q)}" autocomplete="off">
    <button type="button" class="btn btn-secondary btn-block" data-action="picker-create">${icon('plus')} Créer un nouvel exercice</button>
    <div id="picker-list">${groupedList(picker.q, 'picker-choose')}</div>`;
}

bind({
  'picker-q': (el) => {
    picker.q = el.value;
    $('#picker-list').innerHTML = groupedList(picker.q, 'picker-choose');
  },
  'lib-q': (el) => {
    lib.q = el.value;
    $('#lib-list').innerHTML = libraryList();
  },
  'ex-draft': (el) => {
    draft[el.dataset.field] = el.dataset.field === 'step' ? parseNum(el.value) : el.value;
  },
});

// ---------- Library tab (dedicated page) ----------

const lib = { q: '', muscle: '', family: 'strength' };
const TYPE_SHORT = { weight: 'Charge', bodyweight: 'Poids du corps', time: 'Durée', cardio: 'Cardio' };

function richGroups(list) {
  const d = data();
  const inProgram = new Map();
  for (const t of d.templates) for (const i of t.items) inProgram.set(i.exerciseId, (inProgram.get(i.exerciseId) || 0) + 1);
  const groups = new Map();
  for (const e of list) {
    const g = MUSCLES.includes(e.muscle) ? e.muscle : 'Autre';
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g).push(e);
  }
  return MUSCLES.filter((m) => groups.has(m)).map((m) => `
    <h4 class="group-title">${esc(m)} · ${groups.get(m).length}</h4>
    <div class="list">${groups.get(m).map((e) => {
      const last = lastEntry(e.id);
      const best = last?.sets.filter((s) => !s.warmup).at(0) ?? last?.sets.at(-1);
      const uses = inProgram.get(e.id) || 0;
      return `<button type="button" class="list-row ex-row" data-action="ex-edit" data-id="${e.id}">
        <span class="grow">
          <span class="ex-name">${esc(e.name)}</span>
          ${e.equipment || e.notes ? `<small class="muted">${esc([e.equipment, e.notes].filter(Boolean).join(' · '))}</small>` : ''}
          <span class="ex-tags">
            <span class="tag">${esc(TYPE_SHORT[e.type] || e.type)}</span>
            ${uses ? `<span class="tag tag-accent">Programme ×${uses}</span>` : ''}
            ${best ? `<span class="tag">Dernier : ${esc(formatSet(best, e.type))}</span>` : ''}
          </span>
        </span>${icon('chevron', 'muted')}
      </button>`;
    }).join('')}</div>`).join('');
}

const libraryList = () => groupedList(lib.q, 'ex-edit', { muscle: lib.muscle, family: lib.family, rich: true });

export function renderExercisesTab() {
  const ex = data().exercises;
  const inFamily = ex.filter((e) => !lib.family || (lib.family === 'cardio' ? e.type === 'cardio' : STRENGTH_TYPES.includes(e.type)));
  const muscles = MUSCLES.filter((m) => inFamily.some((e) => e.muscle === m));
  if (lib.muscle && !muscles.includes(lib.muscle)) lib.muscle = '';
  return `<header class="page-head"><h1 class="large-title">Exercices</h1>
      <button type="button" class="btn btn-primary btn-sm" data-action="ex-new">${icon('plus')} Nouveau</button></header>
    ${segmented([{ v: 'strength', label: `Musculation` }, { v: 'cardio', label: 'Cardio' }, { v: '', label: `Tous (${ex.length})` }], lib.family, 'lib-family')}
    <input class="search" type="search" placeholder="Rechercher un exercice, un muscle, du matériel" data-bind="lib-q" value="${esc(lib.q)}" autocomplete="off">
    <div class="chip-row">
      <button type="button" class="filter-chip ${!lib.muscle ? 'on' : ''}" data-action="lib-muscle" data-v="">Tous</button>
      ${muscles.map((m) => `<button type="button" class="filter-chip ${lib.muscle === m ? 'on' : ''}" data-action="lib-muscle" data-v="${esc(m)}">${esc(m)}</button>`).join('')}
    </div>
    <p class="muted small pad">Touche un exercice pour le renommer, changer son muscle ou ses réglages (banc, poulie, TEP…), le fusionner avec un doublon ou le supprimer.</p>
    <div id="lib-list">${libraryList()}</div>`;
}

on({
  'lib-family': (el) => { lib.family = el.dataset.v; lib.muscle = ''; refresh(); },
  'lib-muscle': (el) => { lib.muscle = el.dataset.v; refresh(); },
  'open-library': () => actions['go-tab']({ dataset: { tab: 'exercises' } }),
});

// ---------- Editor ----------

let draft = null;
let onSaved = null;

export function openExerciseEditor(ex = null, cb = null, preset = {}) {
  draft = ex ? { ...ex } : { name: '', muscle: 'Autre', type: 'weight', equipment: '', notes: '', ...preset };
  onSaved = cb;
  openSheet(editorView, { full: true });
}

/** Rest category the app would pick for this exercise without a manual choice (loaded sets). */
const autoRest = () => guessRest(draft.id, draft.type, { weight: 1 });

function editorView() {
  const isNew = !draft.id || !exById(draft.id);
  const usage = isNew ? null : exerciseUsage(draft.id);
  return `${sheetBar(
    '<button type="button" class="link" data-action="close-sheet">Annuler</button>',
    isNew ? 'Nouvel exercice' : 'Exercice',
    '<button type="button" class="link strong" data-action="ex-save">Enregistrer</button>',
  )}
  <div class="form">
    <label class="field"><span>Nom</span>
      <input data-bind="ex-draft" data-field="name" value="${esc(draft.name)}" placeholder="Ex : Hip thrust à la barre"></label>
    <div class="row2">
      <label class="field"><span>Muscle</span><select data-bind="ex-draft" data-field="muscle">
        ${MUSCLES.map((m) => `<option ${m === draft.muscle ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select></label>
      <label class="field"><span>Matériel</span>
        <input data-bind="ex-draft" data-field="equipment" value="${esc(draft.equipment)}" placeholder="Haltères, machine…"></label>
    </div>
    <label class="field"><span>Type de suivi</span><select data-bind="ex-draft" data-field="type">
      ${Object.entries(EX_TYPES).map(([k, l]) => `<option value="${k}" ${k === draft.type ? 'selected' : ''}>${esc(l)}</option>`).join('')}
    </select></label>
    <label class="field"><span>Repos après une série</span><select data-bind="ex-draft" data-field="rest">
      <option value="" ${!draft.rest ? 'selected' : ''}>Automatique (${esc(REST_CATS[autoRest()].label.toLowerCase())} · ${fmtRest(restSeconds(autoRest()))})</option>
      ${Object.entries(EXERCISE_REST_CATS).map(([k, c]) => `<option value="${k}" ${draft.rest === k ? 'selected' : ''}>${esc(c.label)} · ${fmtRest(restSeconds(k))}</option>`).join('')}
    </select></label>
    ${draft.type === 'weight' || draft.type === 'bodyweight' ? `<label class="field"><span>Pas des boutons − / + (kg)</span>
      <input inputmode="decimal" data-bind="ex-draft" data-field="step" value="${esc(inputVal(draft.step))}" placeholder="${/halt[eè]re/i.test(`${draft.equipment} ${draft.name}`) ? '2' : '2,5'} (auto)"></label>` : ''}
    <label class="field"><span>Réglages / consignes</span>
      <textarea rows="3" data-bind="ex-draft" data-field="notes" placeholder="Banc P30, ceinture, TEP 18 kg ×2…">${esc(draft.notes)}</textarea></label>
  </div>
  ${isNew ? '' : `
    <h4 class="group-title">Utilisation</h4>
    <div class="list">
      ${data().templates.filter((t) => t.items.some((i) => i.exerciseId === draft.id)).map((t) => `
        <button type="button" class="list-row" data-action="edit-template" data-id="${t.id}">${icon('edit')}
          <span class="grow">${esc(t.name)}<small class="muted">Programme · ${esc(t.time || '')} · modifier séries et charges</small></span>${icon('chevron', 'muted')}</button>`).join('')}
      <button type="button" class="list-row" data-action="open-exercise-progress" data-id="${draft.id}" ${usage.sessions ? '' : 'disabled'}>${icon('scale')}
        <span class="grow">Voir la progression<small class="muted">${usage.sessions} séance${usage.sessions > 1 ? 's' : ''} enregistrée${usage.sessions > 1 ? 's' : ''}</small></span>${icon('chevron', 'muted')}</button>
    </div>
    <h4 class="group-title">Nettoyage</h4>
    <div class="list">
      <button type="button" class="list-row" data-action="ex-merge">${icon('compare')}<span class="grow">Fusionner dans un autre exercice…
        <small class="muted">Pour un doublon ou un nom pas assez précis : l’historique est transféré.</small></span></button>
      <button type="button" class="list-row danger" data-action="ex-delete">${icon('trash')}<span class="grow">Supprimer l’exercice</span></button>
    </div>`}`;
}

on({
  'ex-new': () => openExerciseEditor(null, null, {
    type: lib.family === 'cardio' ? 'cardio' : 'weight',
    muscle: lib.muscle || (lib.family === 'cardio' ? 'Cardio' : 'Autre'),
  }),
  'ex-edit': (el) => openExerciseEditor(exById(el.dataset.id)),
  'ex-save': () => {
    if (!draft.name.trim()) return toast('Donne un nom à l’exercice');
    draft.name = draft.name.trim();
    const saved = saveExercise(draft);
    const cb = onSaved;
    closeSheet();
    toast('Exercice enregistré');
    cb?.(saved.id);
    refresh();
  },
  'ex-delete': async () => {
    const u = exerciseUsage(draft.id);
    const ok = await confirmSheet(`Supprimer « ${draft.name} » ?`,
      `Il sera retiré de ${u.templates} séance(s) du programme. Les ${u.sessions} séance(s) déjà enregistrées gardent leur historique.`);
    if (!ok) return;
    deleteExercise(draft.id);
    closeSheet();
    toast('Exercice supprimé');
    refresh();
  },
  'ex-merge': () => {
    const from = { ...draft };
    openExercisePicker(async (toId) => {
      if (toId === from.id) return toast('Choisis un autre exercice');
      const ok = await confirmSheet(`Fusionner dans « ${exById(toId).name} » ?`,
        `« ${from.name} » disparaîtra ; ses séances et sa place dans le programme seront rattachées à l’exercice choisi.`, 'Fusionner');
      if (!ok) return;
      mergeExercise(from.id, toId);
      closeSheet();
      toast('Exercices fusionnés');
      refresh();
    }, 'Fusionner dans…');
  },
  'picker-choose': (el) => {
    const cb = picker.cb;
    closeSheet();
    cb?.(el.dataset.id);
  },
  'picker-create': () => {
    const cb = picker.cb;
    openExerciseEditor(null, (id) => { closeSheet(); cb?.(id); }, { name: picker.q.trim() });
  },
});
