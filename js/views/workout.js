// Live workout logger (full-screen overlay), past-session entry and session editing.
import {
  data, exById, exName, save, saveSession, saveSoon, sessionById, settings, tplById, uid,
} from '../store.js';
import { formatSet, lastEntry, parseRange, readyToProgress, recordsInSession, sessionStats } from '../stats.js';
import {
  $, bind, closeAllSheets, closeSheet, confirmSheet, esc, FIELDS, fmtClock, fmtDate, fmtDuration, fmtVolume, icon, inputVal,
  menuSheet, on, openSheet, parseNum, refresh, toast, toLocalInput,
} from '../ui.js';
import { openExercisePicker } from './exercises.js';
import { defaultSets } from './program.js';

let open = false;
let rest = null; // { endAt, total }

const active = () => data()?.activeWorkout ?? null;

// ---------- Building a workout ----------

function buildEntry(exerciseId, targets, block = '', note = '') {
  const ex = exById(exerciseId);
  const type = ex?.type || 'weight';
  return {
    id: uid(), exerciseId, name: ex?.name ?? 'Exercice', block, note,
    sets: (targets?.length ? targets : defaultSets(type)).map((t) => ({
      warmup: !!t.warmup,
      target: t.reps != null ? String(t.reps) : null,
      weight: t.weight ?? null,
      reps: null,
      time: t.time ?? null,
      distance: t.distance ?? null,
      duration: t.duration ?? null,
      done: false,
    })),
  };
}

function begin(w) {
  if (active()) {
    toast('Une séance est déjà en cours');
    openWorkout();
    return;
  }
  closeAllSheets();
  data().activeWorkout = { id: uid(), notes: '', kind: 'strength', templateId: null, startedAt: new Date().toISOString(), ...w };
  save();
  openWorkout();
}

/** Start a workout from an ad-hoc list of program-like items (used by the generator). */
export function startCustom({ name, kind = 'strength', items }) {
  begin({ name, kind, entries: items.map((i) => buildEntry(i.exerciseId, i.sets, i.block, i.note)) });
}

export function openWorkout() {
  open = true;
  refresh();
  $('#workout .wo-body')?.scrollTo(0, 0);
}

on({
  'start-workout': (el) => {
    const t = tplById(el.dataset.id);
    begin({ templateId: t.id, name: t.name, kind: t.kind, entries: t.items.map((i) => buildEntry(i.exerciseId, i.sets, i.block, i.note)) });
  },
  'start-empty': () => begin({ name: 'Séance libre', entries: [] }),
  'start-past': () => begin({ name: 'Séance', mode: 'past', date: new Date().toISOString(), durationMin: 60, entries: [] }),
  'start-from-session': (el) => {
    const s = sessionById(el.dataset.id);
    begin({
      templateId: s.templateId, name: s.name, kind: s.kind,
      entries: s.entries.map((e) => buildEntry(e.exerciseId, e.sets.map((x) => ({ ...x, reps: x.reps ?? x.target })), e.block)),
    });
  },
  'edit-session': (el) => {
    const s = JSON.parse(JSON.stringify(sessionById(el.dataset.id)));
    begin({
      ...s, id: uid(), mode: 'edit', editingId: s.id,
      entries: s.entries.map((e) => ({ ...e, id: uid(), sets: e.sets.map((x) => ({ ...x, done: true })) })),
    });
  },
  'resume-workout': () => openWorkout(),
  'wo-minimize': () => { open = false; refresh(); },
});

// ---------- Rendering ----------

/** Previous-session set matching set j of the entry (warm-ups matched with warm-ups). */
function prevSetFor(entry, j, prev) {
  if (!prev) return null;
  const s = entry.sets[j];
  const idx = entry.sets.slice(0, j).filter((x) => x.warmup === s.warmup).length;
  return prev.sets.filter((x) => !!x.warmup === !!s.warmup)[idx] ?? null;
}

function entryCard(w, e, i) {
  const ex = exById(e.exerciseId);
  const type = ex?.type || 'weight';
  const [f1, f2] = FIELDS[type];
  const prev = lastEntry(e.exerciseId, w.editingId);
  const prog = !w.mode && readyToProgress({ exerciseId: e.exerciseId, sets: e.sets.map((s) => ({ ...s, reps: s.target })) });
  const prevBlock = i > 0 ? w.entries[i - 1].block : null;
  let n = 0;
  const rows = e.sets.map((s, j) => {
    const p = prevSetFor(e, j, prev);
    const ph2 = f2.key === 'reps' ? (s.target ?? p?.reps ?? '') : (p?.[f2.key] ?? '');
    return `<div class="set-row wo-grid ${s.done ? 'done' : ''} ${s.warmup ? 'warm' : ''}">
      <button type="button" class="set-tag" data-action="wo-set-menu" data-i="${i}" data-j="${j}">${s.warmup ? 'É' : ++n}</button>
      <span class="prev">${p ? esc(formatSet(p, type)) : '–'}</span>
      <input class="num" inputmode="${f1.mode}" data-bind="wo-set" data-i="${i}" data-j="${j}" data-field="${f1.key}"
        value="${esc(inputVal(s[f1.key]))}" placeholder="${esc(inputVal(p?.[f1.key]))}">
      <input class="num" inputmode="${f2.mode}" data-bind="wo-set" data-i="${i}" data-j="${j}" data-field="${f2.key}"
        value="${esc(inputVal(s[f2.key]))}" placeholder="${esc(inputVal(ph2))}">
      <button type="button" class="check-btn ${s.done ? 'on' : ''}" data-action="wo-check" data-i="${i}" data-j="${j}" aria-label="Valider la série">${icon('check')}</button>
    </div>`;
  }).join('');
  const notes = [ex?.notes, e.note].filter(Boolean).join(' · ');
  return `${e.block && e.block !== prevBlock ? `<h3 class="block-title">${esc(e.block)}</h3>` : ''}
  <div class="card entry">
    <div class="entry-head">
      <div class="grow">
        <strong class="entry-name">${esc(ex?.name ?? e.name)}</strong>
        ${notes ? `<small class="muted">${esc(notes)}</small>` : ''}
        ${prog ? `<span class="badge good">${icon('arrowUp')} PROG OK · tente plus lourd</span>` : ''}
      </div>
      <button type="button" class="icon-btn" data-action="wo-entry-menu" data-i="${i}" aria-label="Options">${icon('more')}</button>
    </div>
    <div class="sets-head wo-grid"><span>Série</span><span>Précédent</span><span>${f1.label}</span><span>${f2.label}</span><span></span></div>
    ${rows}
    <button type="button" class="link" data-action="wo-add-set" data-i="${i}">${icon('plus')} Ajouter une série</button>
  </div>`;
}

export function renderWorkout() {
  const el = $('#workout');
  const w = active();
  if (!w || !open) {
    el.hidden = true;
    document.body.classList.remove('in-workout');
    return;
  }
  el.hidden = false;
  document.body.classList.add('in-workout');
  const scroll = el.querySelector('.wo-body')?.scrollTop ?? 0;
  const done = w.entries.reduce((a, e) => a + e.sets.filter((s) => s.done).length, 0);
  const total = w.entries.reduce((a, e) => a + e.sets.length, 0);
  el.innerHTML = `
  <header class="wo-head">
    <button type="button" class="icon-btn" data-action="wo-minimize" aria-label="Réduire">${icon('down')}</button>
    <div class="wo-title">
      <input class="wo-name" data-bind="wo" data-field="name" value="${esc(w.name)}" aria-label="Nom de la séance">
      <small class="muted">${w.mode ? (w.mode === 'edit' ? 'Modification' : 'Séance passée') : '<span data-elapsed></span>'} · ${done}/${total} séries</small>
    </div>
    <button type="button" class="btn btn-primary btn-sm" data-action="wo-finish">${w.mode === 'edit' ? 'Enregistrer' : 'Terminer'}</button>
  </header>
  <div class="progress-line"><span style="width:${total ? (done / total) * 100 : 0}%"></span></div>
  <div class="wo-body">
    ${w.mode ? `<div class="card form"><div class="row2">
      <label class="field"><span>Date</span><input type="datetime-local" data-bind="wo" data-field="date" value="${toLocalInput(w.date)}"></label>
      <label class="field"><span>Durée (min)</span><input inputmode="numeric" data-bind="wo" data-field="durationMin" value="${w.durationMin ?? ''}"></label>
    </div></div>` : ''}
    ${!w.entries.length ? '<p class="empty">Ajoute ton premier exercice pour commencer.</p>' : ''}
    ${w.entries.map((e, i) => entryCard(w, e, i)).join('')}
    <button type="button" class="btn btn-secondary btn-block" data-action="wo-add-exercise">${icon('plus')} Ajouter un exercice</button>
    <label class="field"><span>Notes de séance</span>
      <textarea rows="3" data-bind="wo" data-field="notes" placeholder="Sensations, énergie, douleurs…">${esc(w.notes || '')}</textarea></label>
    <button type="button" class="btn btn-ghost danger btn-block" data-action="wo-discard">${w.mode === 'edit' ? 'Annuler les modifications' : 'Abandonner la séance'}</button>
  </div>`;
  el.querySelector('.wo-body').scrollTop = scroll;
  tickWorkout();
}

// ---------- Editing ----------

bind({
  'wo-set': (el) => {
    const s = active().entries[+el.dataset.i].sets[+el.dataset.j];
    s[el.dataset.field] = parseNum(el.value);
    saveSoon();
  },
  wo: (el) => {
    const w = active();
    const f = el.dataset.field;
    if (f === 'date') w.date = el.value ? new Date(el.value).toISOString() : w.date;
    else if (f === 'durationMin') w.durationMin = parseNum(el.value);
    else w[f] = el.value;
    saveSoon();
  },
});

function rerender() {
  save();
  renderWorkout();
}

on({
  'wo-check': (el) => {
    const w = active();
    const e = w.entries[+el.dataset.i];
    const j = +el.dataset.j;
    const s = e.sets[j];
    const type = exById(e.exerciseId)?.type || 'weight';
    if (s.done) {
      s.done = false;
      return rerender();
    }
    // Empty fields fall back to what's shown in grey: target reps / last session.
    const p = prevSetFor(e, j, lastEntry(e.exerciseId, w.editingId));
    if (type === 'weight' || type === 'bodyweight') {
      if (s.reps == null) s.reps = parseRange(s.target)?.[0] ?? p?.reps ?? null;
      if (s.reps == null) return toast('Indique le nombre de répétitions');
      if (type === 'weight' && s.weight == null) s.weight = p?.weight ?? null;
      if (type === 'weight' && s.weight == null) return toast('Indique la charge');
    }
    if (type === 'time' && s.time == null) s.time = p?.time ?? null;
    if (type === 'time' && s.time == null) return toast('Indique la durée');
    if (type === 'cardio' && s.distance == null && s.duration == null) return toast('Indique une distance ou une durée');
    s.done = true;
    if (!s.warmup && !w.mode && type !== 'cardio') startRest();
    rerender();
  },
  'wo-add-set': (el) => {
    const e = active().entries[+el.dataset.i];
    const last = e.sets.at(-1);
    e.sets.push(last ? { ...last, warmup: false, done: false, reps: null } : buildEntry(e.exerciseId).sets[0]);
    rerender();
  },
  'wo-set-menu': (el) => {
    const s = active().entries[+el.dataset.i].sets[+el.dataset.j];
    const data = { i: el.dataset.i, j: el.dataset.j };
    menuSheet('Série', [
      { label: s.warmup ? 'Marquer comme série de travail' : 'Marquer comme échauffement', action: 'wo-set-warm', data },
      { label: 'Dupliquer la série', action: 'wo-set-dup', data, icon: 'plus' },
      { label: 'Supprimer la série', action: 'wo-set-del', data, icon: 'trash', danger: true },
    ]);
  },
  'wo-set-warm': (el) => {
    const s = active().entries[+el.dataset.i].sets[+el.dataset.j];
    s.warmup = !s.warmup;
    closeSheet();
    rerender();
  },
  'wo-set-dup': (el) => {
    const sets = active().entries[+el.dataset.i].sets;
    sets.splice(+el.dataset.j + 1, 0, { ...sets[+el.dataset.j], done: false });
    closeSheet();
    rerender();
  },
  'wo-set-del': (el) => {
    active().entries[+el.dataset.i].sets.splice(+el.dataset.j, 1);
    closeSheet();
    rerender();
  },
  'wo-entry-menu': (el) => {
    const i = +el.dataset.i;
    const e = active().entries[i];
    const data = { i };
    menuSheet(exName(e.exerciseId, e.name), [
      { label: 'Monter', action: 'wo-entry-move', data: { ...data, dir: -1 }, icon: 'up' },
      { label: 'Descendre', action: 'wo-entry-move', data: { ...data, dir: 1 }, icon: 'down' },
      { label: 'Remplacer par un autre exercice', action: 'wo-entry-replace', data, icon: 'repeat' },
      { label: 'Retirer de la séance', action: 'wo-entry-remove', data, icon: 'trash', danger: true },
    ]);
  },
  'wo-entry-move': (el) => {
    const list = active().entries;
    const i = +el.dataset.i;
    const j = i + Number(el.dataset.dir);
    closeSheet();
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    rerender();
  },
  'wo-entry-replace': (el) => {
    const e = active().entries[+el.dataset.i];
    closeSheet();
    openExercisePicker((exId) => {
      const fresh = buildEntry(exId, null, e.block);
      const sameType = exById(exId)?.type === exById(e.exerciseId)?.type;
      Object.assign(e, { exerciseId: exId, name: fresh.name, sets: sameType ? e.sets : fresh.sets });
      rerender();
    }, 'Remplacer par…');
  },
  'wo-entry-remove': (el) => {
    active().entries.splice(+el.dataset.i, 1);
    closeSheet();
    rerender();
  },
  'wo-add-exercise': () => {
    openExercisePicker((exId) => {
      const w = active();
      w.entries.push(buildEntry(exId, null, w.entries.at(-1)?.block ?? ''));
      rerender();
      const body = $('#workout .wo-body');
      body?.scrollTo({ top: body.scrollHeight, behavior: 'smooth' });
    });
  },
  'wo-discard': async () => {
    const w = active();
    const ok = await confirmSheet(w.mode === 'edit' ? 'Annuler les modifications ?' : 'Abandonner la séance ?',
      w.mode === 'edit' ? 'La séance enregistrée reste inchangée.' : 'Les séries saisies seront perdues.',
      w.mode === 'edit' ? 'Annuler les modifications' : 'Abandonner');
    if (!ok) return;
    discard();
  },
  'wo-finish': () => finish(),
});

function discard() {
  data().activeWorkout = null;
  save();
  open = false;
  stopRest();
  refresh();
}

async function finish() {
  const w = active();
  const all = w.entries.flatMap((e) => e.sets);
  const pending = all.filter((s) => !s.done).length;
  if (!all.length || pending === all.length) {
    if (await confirmSheet('Aucune série validée', 'Valide au moins une série avec ✓ pour enregistrer la séance. Abandonner ?', 'Abandonner')) discard();
    return;
  }
  if (pending && !(await confirmSheet('Terminer la séance ?',
    `${pending} série${pending > 1 ? 's' : ''} non validée${pending > 1 ? 's' : ''} ne ${pending > 1 ? 'seront' : 'sera'} pas enregistrée${pending > 1 ? 's' : ''}.`,
    'Terminer', false))) return;

  const now = new Date();
  const session = {
    id: w.editingId || uid(),
    templateId: w.templateId || null,
    name: (w.name || '').trim() || 'Séance',
    kind: w.kind || 'strength',
    date: w.mode ? (w.date || now.toISOString()) : w.startedAt,
    durationMin: w.mode ? (w.durationMin ?? null) : Math.max(1, Math.round((now - new Date(w.startedAt)) / 60000)),
    notes: w.notes || '',
    entries: w.entries
      .map((e) => ({
        exerciseId: e.exerciseId,
        name: exName(e.exerciseId, e.name),
        block: e.block || '',
        sets: e.sets.filter((s) => s.done).map(({ done, ...s }) => s),
      }))
      .filter((e) => e.sets.length),
  };
  saveSession(session);
  data().activeWorkout = null;
  save();
  open = false;
  stopRest();
  refresh();
  if (w.mode === 'edit') toast('Séance mise à jour');
  else openSummary(session.id);
}

// ---------- Summary ----------

let summaryId = null;

function openSummary(id) {
  summaryId = id;
  openSheet(summaryView, { full: true });
}

/** Program items whose target loads differ from what was actually lifted. */
function loadChanges(session) {
  const t = tplById(session.templateId);
  if (!t) return [];
  const changes = [];
  for (const it of t.items) {
    const e = session.entries.find((x) => x.exerciseId === it.exerciseId);
    if (!e) continue;
    for (const warm of [true, false]) {
      const targets = it.sets.filter((s) => !!s.warmup === warm);
      const used = e.sets.filter((s) => !!s.warmup === warm);
      targets.forEach((s, k) => {
        if (used[k]?.weight != null && used[k].weight !== s.weight) changes.push({ set: s, weight: used[k].weight });
      });
    }
  }
  return changes;
}

function summaryView() {
  const s = sessionById(summaryId);
  if (!s) return '';
  const st = sessionStats(s);
  const recs = recordsInSession(s);
  const changes = loadChanges(s);
  return `<div class="summary-hero">
      <div class="hero-icon">${icon('trophy')}</div>
      <h2>Séance terminée</h2>
      <p class="muted">${esc(s.name)} · ${esc(fmtDate(s.date, { weekday: 'long', day: 'numeric', month: 'long' }))}</p>
    </div>
    <div class="tiles">
      <div class="tile"><strong>${fmtDuration(s.durationMin)}</strong><small>durée</small></div>
      <div class="tile"><strong>${st.sets}</strong><small>séries</small></div>
      <div class="tile"><strong>${fmtVolume(st.volume)}</strong><small>volume</small></div>
    </div>
    ${recs.size ? `<h3 class="section-title">${icon('trophy')} Nouveaux records</h3>
      <div class="list">${[...recs].map((id) => `<div class="list-row"><span class="badge gold">PR</span><span class="grow">${esc(exName(id))}</span></div>`).join('')}</div>` : ''}
    ${changes.length ? `<div class="card callout">
        <strong>Mettre à jour le programme ?</strong>
        <p class="muted small">${changes.length} charge${changes.length > 1 ? 's' : ''} différente${changes.length > 1 ? 's' : ''} de la colonne CHG du programme. Reporter les charges utilisées comme nouvelles cibles ?</p>
        <button type="button" class="btn btn-secondary btn-block" data-action="apply-loads">${icon('arrowUp')} Reporter les charges</button>
      </div>` : ''}
    <button type="button" class="btn btn-primary btn-block" data-action="close-sheet">Fermer</button>
    <button type="button" class="btn btn-ghost btn-block" data-action="open-session" data-id="${s.id}">Voir le détail</button>`;
}

on({
  'apply-loads': () => {
    const changes = loadChanges(sessionById(summaryId));
    changes.forEach((c) => { c.set.weight = c.weight; });
    save();
    toast('Programme mis à jour');
    refresh();
  },
});

// ---------- Rest timer & clocks ----------

let audio = null;
if (typeof document !== 'undefined') {
  // iOS only allows audio after a user gesture: unlock on first touch.
  document.addEventListener('pointerdown', () => {
    try {
      audio ??= new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') audio.resume();
    } catch { /* no audio */ }
  }, { capture: true });
}

function beep() {
  if (!audio) return;
  const t0 = audio.currentTime;
  [0, 0.22, 0.44].forEach((d) => {
    const o = audio.createOscillator();
    const g = audio.createGain();
    o.frequency.value = 880;
    g.gain.setValueAtTime(0.0001, t0 + d);
    g.gain.exponentialRampToValueAtTime(0.35, t0 + d + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + d + 0.18);
    o.connect(g).connect(audio.destination);
    o.start(t0 + d);
    o.stop(t0 + d + 0.2);
  });
  navigator.vibrate?.(300);
}

function startRest() {
  const sec = Number(settings().restSec) || 90;
  rest = { endAt: Date.now() + sec * 1000, total: sec };
  const el = $('#rest');
  el.hidden = false;
  el.innerHTML = `<div class="rest-bar"></div>
    ${icon('timer')}<span class="rest-label">Repos</span><strong class="rest-time"></strong>
    <button type="button" class="pill" data-action="rest-add" data-v="-15">−15</button>
    <button type="button" class="pill" data-action="rest-add" data-v="15">+15</button>
    <button type="button" class="pill" data-action="rest-skip">Passer</button>`;
  tickWorkout();
}

function stopRest() {
  rest = null;
  $('#rest').hidden = true;
}

on({
  'rest-add': (el) => {
    if (!rest) return;
    rest.endAt += Number(el.dataset.v) * 1000;
    rest.total = Math.max(rest.total + Number(el.dataset.v), 1);
    tickWorkout();
  },
  'rest-skip': () => stopRest(),
});

/** Called every 500 ms: updates elapsed clocks and the rest countdown in place. */
export function tickWorkout() {
  const w = active();
  if (w && !w.mode) {
    const txt = fmtClock((Date.now() - new Date(w.startedAt)) / 1000);
    document.querySelectorAll('[data-elapsed]').forEach((n) => { n.textContent = txt; });
  }
  if (!rest) return;
  const left = (rest.endAt - Date.now()) / 1000;
  if (left <= 0) {
    stopRest();
    beep();
    toast('Repos terminé · série suivante !');
    return;
  }
  const el = $('#rest');
  el.querySelector('.rest-time').textContent = fmtClock(Math.ceil(left));
  el.querySelector('.rest-bar').style.width = `${Math.min(100, (left / rest.total) * 100)}%`;
}
