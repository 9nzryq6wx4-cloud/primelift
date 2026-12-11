// Live workout logger (full-screen overlay), past-session entry and session editing.
import {
  data, exById, exName, save, saveSession, saveSoon, sessionById, tplById, uid,
} from '../store.js';
import { formatSet, lastEntry, parseRange, readyToProgress, recordsInSession, sessionStats } from '../stats.js';
import {
  blockCfg, emomStations, fmtSec, FORMATS, groupBlocks, loadHint, parseRest, restBetween, restInput, sameKind, SET_KIND_LABELS,
  setKind, setRest, setSetKind, warmupSummary,
} from '../training.js';
import {
  $, actions, bind, choiceSheet, closeAllSheets, closeSheet, commit, confirmSheet, esc, FIELDS, fmtClock, fmtDate, fmtDuration, fmtNum,
  fmtRest, fmtVolume, icon, inputVal, menuSheet, on, openSheet, parseNum, refresh, sheetBar, sheetOpen, toast, toLocalInput,
} from '../ui.js';
import { openExercisePicker } from './exercises.js';
import {
  addInBlockBtn, blockHeader, blockRecap, cleanBlocks, defaultSets, openPlacement, setRowClass, setTag,
} from './program.js';

let open = false;
let rest = null; // { endAt, total, label }

const active = () => data()?.activeWorkout ?? null;
const typeOf = (e) => exById(e.exerciseId)?.type || 'weight';
const clone = (o) => JSON.parse(JSON.stringify(o));

// ---------- Building a workout ----------

/**
 * A set carries what was planned (`target` reps, `plan` loads) separately from
 * what was done (reps, weight, time…), so the plan stays visible as a reference.
 */
function buildSet(t) {
  return {
    warmup: !!t.warmup,
    ...(t.warmup && t.wu === 'E' ? { wu: 'E' } : {}),
    target: t.reps != null ? String(t.reps) : null,
    plan: { weight: t.weight ?? null, time: t.time ?? null, distance: t.distance ?? null, duration: t.duration ?? null },
    weight: null, reps: null, time: null, distance: null, duration: null,
    done: false,
  };
}

/** `rest` (s): rest after each working set (classic block) or before the next exercise (circuit); null = automatic. */
function buildEntry(exerciseId, targets, block = '', note = '', rest = null) {
  const ex = exById(exerciseId);
  const sets = (targets?.length ? targets : defaultSets(ex?.type || 'weight')).map(buildSet);
  return {
    id: uid(), exerciseId, name: ex?.name ?? 'Exercice', block, note, rest: rest ?? null,
    planWork: sets.filter((s) => !s.warmup).length,
    sets,
  };
}

const steps = (src) => ({
  prep: src?.prep ? { ...src.prep, done: false } : null,
  stretch: src?.stretch ? { ...src.stretch, done: false } : null,
});

function begin(w) {
  if (active()) {
    toast('Une séance est déjà en cours');
    openWorkout();
    return;
  }
  closeAllSheets();
  data().activeWorkout = {
    id: uid(), notes: '', kind: 'strength', templateId: null, startedAt: new Date().toISOString(), blocks: {}, steps: steps(null), ...w,
  };
  save();
  openWorkout();
}

/** Start a workout from an ad-hoc list of program-like items (used by the generator). */
export function startCustom({ name, kind = 'strength', items, blocks = {}, prep = null, stretch = null }) {
  begin({
    name, kind, blocks: clone(blocks), steps: steps({ prep, stretch }),
    entries: items.map((i) => buildEntry(i.exerciseId, i.sets, i.block, i.note, i.rest)),
  });
}

export function openWorkout() {
  open = true;
  refresh();
  $('#workout .wo-body')?.scrollTo(0, 0);
}

on({
  'start-workout': (el) => {
    const t = tplById(el.dataset.id);
    begin({
      templateId: t.id, name: t.name, kind: t.kind, blocks: clone(t.blocks || {}), steps: steps(t),
      entries: t.items.map((i) => buildEntry(i.exerciseId, i.sets, i.block, i.note, i.rest)),
    });
  },
  'start-empty': () => begin({ name: 'Séance libre', entries: [] }),
  'start-past': () => begin({ name: 'Séance', mode: 'past', date: new Date().toISOString(), durationMin: 60, entries: [] }),
  'start-from-session': (el) => {
    const s = sessionById(el.dataset.id);
    const t = tplById(s.templateId);
    begin({
      templateId: s.templateId, name: s.name, kind: s.kind, blocks: clone(s.blocks || t?.blocks || {}), steps: steps(t),
      entries: s.entries.map((e) => buildEntry(e.exerciseId, e.sets.map((x) => ({ ...x, reps: x.reps ?? x.target })), e.block, e.note, e.rest)),
    });
  },
  'edit-session': (el) => {
    const s = clone(sessionById(el.dataset.id));
    begin({
      ...s, id: uid(), mode: 'edit', editingId: s.id, blocks: s.blocks || {}, steps: steps(null),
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
  const idx = entry.sets.slice(0, j).filter((x) => !!x.warmup === !!s.warmup).length;
  return prev.sets.filter((x) => !!x.warmup === !!s.warmup)[idx] ?? null;
}

/** Done vs planned: 'up' (green), 'down' (red) or ''. */
const markOf = (done, planned) => (done == null || planned == null || done === planned ? '' : done > planned ? 'up' : 'down');

/** What the program asks for this set, e.g. "48 × 6-8", "+10 × 4-6", "30 s", "0,15 km". */
function planLabel(s, type, mark = '') {
  const p = s.plan || {};
  const w = (v, plus = false) => `<b class="${mark}">${plus ? '+' : ''}${fmtNum(v)}</b>`;
  switch (type) {
    case 'cardio': return esc(formatSet(p, 'cardio'));
    case 'time': return `${p.time ?? '–'} s${p.weight ? ` ${w(p.weight, true)}` : ''}`;
    case 'bodyweight': return p.weight ? `${w(p.weight, true)} × ${esc(s.target ?? '–')}` : `${esc(s.target ?? '–')} reps`;
    default: return `${p.weight != null ? w(p.weight) : '–'} × ${esc(s.target ?? '–')}`;
  }
}

// ---------- Stepper (− / + on the current set) ----------

const STEPPABLE = ['weight', 'bodyweight', 'time'];

/** The set the − / + bar is attached to: the one picked by tapping its number, else the first one left to do. */
function activeSet(w) {
  if (w.mode) return null;
  const ok = (i, j) => {
    const e = w.entries[i];
    return e && e.sets[j] && !e.sets[j].done && STEPPABLE.includes(typeOf(e)) && !blockCfg(w, e.block);
  };
  if (w.focus && ok(w.focus.i, w.focus.j)) return w.focus;
  for (let i = 0; i < w.entries.length; i++) {
    for (let j = 0; j < w.entries[i].sets.length; j++) if (ok(i, j)) return { i, j };
  }
  return null;
}

/** Increment for a field: reps 1, seconds 5, load from the exercise (2 kg dumbbells, 2,5 kg otherwise). */
function stepOf(e, f) {
  if (f === 'reps') return 1;
  if (f === 'time') return 5;
  const ex = exById(e.exerciseId);
  const own = parseNum(ex?.step);
  if (own > 0) return own;
  return /halt[eè]re/i.test(`${ex?.equipment} ${ex?.name}`) ? 2 : 2.5;
}

/** Value the stepper starts from when the field is still empty: plan, then last session. */
function stepBase(e, j, f, w) {
  const s = e.sets[j];
  if (s[f] != null) return s[f];
  if (f === 'reps') return parseRange(s.target)?.[0] ?? prevSetFor(e, j, lastEntry(e.exerciseId, w.editingId))?.reps ?? 0;
  return s.plan?.[f] ?? prevSetFor(e, j, lastEntry(e.exerciseId, w.editingId))?.[f] ?? (f === 'time' ? 30 : 0);
}

function stepperBar(w, e, i, j) {
  const [f1, f2] = FIELDS[typeOf(e)];
  const s = e.sets[j];
  const unit = { weight: typeOf(e) === 'weight' ? 'kg' : '+kg', reps: 'reps', time: 's' };
  const group = (f) => {
    const v = stepBase(e, j, f, w);
    const st = stepOf(e, f);
    return `<div class="stp">
      <button type="button" class="stp-btn" data-action="wo-stp" data-i="${i}" data-j="${j}" data-f="${f}" data-d="-1" aria-label="Moins ${fmtNum(st)}">−</button>
      <button type="button" class="stp-val ${s[f] == null ? 'unset' : ''}" data-action="wo-stp" data-i="${i}" data-j="${j}" data-f="${f}" data-d="0">
        <b class="${f === 'weight' ? markOf(s.weight, s.plan?.weight) : ''}">${esc(inputVal(v))}</b><small>${unit[f]}</small></button>
      <button type="button" class="stp-btn" data-action="wo-stp" data-i="${i}" data-j="${j}" data-f="${f}" data-d="1" aria-label="Plus ${fmtNum(st)}">+</button>
    </div>`;
  };
  const rest = e.sets.filter((x, k) => k !== j && !x.done && sameKind(x, s) && (x.weight ?? x.plan?.weight) !== s.weight);
  return `<div class="stepper">
    <div class="stp-row">${group(f1.key)}${group(f2.key)}</div>
    ${s.weight != null && rest.length ? `<button type="button" class="link stp-all" data-action="wo-stp-all" data-i="${i}" data-j="${j}">${icon('repeat')} ${esc(inputVal(s.weight))} kg ${rest.length > 1 ? `sur les ${rest.length} autres séries` : 'sur l’autre série'} ${s.warmup ? `en ${setKind(s)}` : 'de travail'}</button>` : ''}
  </div>`;
}

on({
  'wo-stp': (el) => {
    const w = active();
    const e = w.entries[+el.dataset.i];
    const j = +el.dataset.j;
    const f = el.dataset.f;
    const d = Number(el.dataset.d);
    const v = stepBase(e, j, f, w) + d * stepOf(e, f);
    e.sets[j][f] = Math.max(0, Math.round(v * 100) / 100);
    w.focus = { i: +el.dataset.i, j };
    rerender();
  },
  'wo-stp-all': (el) => {
    const e = active().entries[+el.dataset.i];
    const s = e.sets[+el.dataset.j];
    e.sets.forEach((x) => { if (x !== s && !x.done && sameKind(x, s)) x.weight = s.weight; });
    rerender();
  },
  // Tap a set number: the − / + bar moves to it; tap again for the set options.
  'wo-set-tag': (el) => {
    const w = active();
    const cur = activeSet(w);
    const i = +el.dataset.i;
    const j = +el.dataset.j;
    if ((cur && cur.i === i && cur.j === j) || w.entries[i].sets[j].done || w.mode) return actions['wo-set-menu'](el);
    w.focus = { i, j };
    rerender();
  },
});

/** Smaller text in a set box when its value or placeholder is long ("10-12", "12,5"). */
const fit = (v, ph) => (String(inputVal(v ?? ph) ?? '').length > 3 ? 'fit' : '');


function entryCard(w, e, i) {
  const ex = exById(e.exerciseId);
  const type = ex?.type || 'weight';
  const [f1, f2] = FIELDS[type];
  const prev = lastEntry(e.exerciseId, w.editingId);
  const prog = !w.mode && readyToProgress({
    exerciseId: e.exerciseId, sets: e.sets.map((s) => ({ ...s, reps: s.target, weight: s.plan?.weight ?? null })),
  });
  // Item 3 of the feedback: what changed last time vs the plan (load, number of sets).
  const prevWork = prev?.sets.filter((x) => !x.warmup).length ?? null;
  const setsMark = markOf(prevWork, prev?.planWork ?? null);
  let loadUp = false;
  let loadDown = false;
  let n = 0;
  const act = activeSet(w);
  const rows = e.sets.map((s, j) => {
    const p = prevSetFor(e, j, prev);
    const pm = markOf(p?.weight, p?.plan?.weight);
    if (pm === 'up') loadUp = true;
    if (pm === 'down') loadDown = true;
    const plan = s.plan || {};
    const live = markOf(s[f1.key], plan[f1.key]);
    const isAct = act && act.i === i && act.j === j;
    return `<div class="set-row wo-grid ${s.done ? 'done' : ''} ${setRowClass(s)} ${isAct ? 'act' : ''}">
      <button type="button" class="set-tag" data-action="wo-set-tag" data-i="${i}" data-j="${j}" aria-label="${s.warmup ? esc(SET_KIND_LABELS[setKind(s)]) : `Série ${n + 1}`}">${setTag(s, s.warmup ? n : ++n)}</button>
      <button type="button" class="plan-cell" data-action="wo-plan" data-i="${i}" data-j="${j}" aria-label="Modifier le prévu">
        <span class="plan-main">${planLabel(s, type, pm)}</span>
        <span class="plan-prev">${p ? `préc. ${esc(formatSet(p, type))}` : 'préc. –'}</span>
      </button>
      <input class="num ${live} ${fit(s[f1.key], plan[f1.key] ?? p?.[f1.key])}" inputmode="${f1.mode}" data-bind="wo-set" data-commit="wo-set-scope" data-i="${i}" data-j="${j}" data-field="${f1.key}"
        value="${esc(inputVal(s[f1.key]))}" placeholder="${esc(inputVal(plan[f1.key] ?? p?.[f1.key]))}">
      <input class="num ${fit(s[f2.key], f2.key === 'reps' ? (s.target ?? p?.reps) : (plan[f2.key] ?? p?.[f2.key]))}" inputmode="${f2.mode}" data-bind="wo-set" data-i="${i}" data-j="${j}" data-field="${f2.key}"
        value="${esc(inputVal(s[f2.key]))}" placeholder="${esc(inputVal(f2.key === 'reps' ? (s.target ?? p?.reps) : (plan[f2.key] ?? p?.[f2.key])))}">
      <button type="button" class="check-btn ${s.done ? 'on' : ''}" data-action="wo-check" data-i="${i}" data-j="${j}" aria-label="Valider la série">${icon('check')}</button>
    </div>${isAct ? stepperBar(w, e, i, j) : ''}`;
  }).join('');
  const notes = [ex?.notes, e.note, loadHint(e.exerciseId)].filter(Boolean).join(' · ');
  const work = e.sets.filter((s) => !s.warmup).length;
  const warm = warmupSummary(e.sets);
  const lastTime = [
    loadUp && 'charge augmentée',
    loadDown && 'charge réduite',
    setsMark === 'up' && 'série en plus',
    setsMark === 'down' && 'série en moins',
  ].filter(Boolean);
  return `<div class="card entry">
    <div class="entry-head">
      <div class="grow">
        <strong class="entry-name">${esc(ex?.name ?? e.name)}</strong>
        ${notes ? `<small class="muted">${esc(notes)}</small>` : ''}
        <span class="entry-meta">${work ? `<span class="count ${setsMark}">${work} série${work > 1 ? 's' : ''}</span>${warm ? ` + ${warm}` : ''}` : `Séries : ${warm}`}${e.rest != null && !w.mode ? ` · repos ${fmtSec(e.rest)}` : ''}</span>
        ${lastTime.length ? `<span class="badge ${loadDown || setsMark === 'down' ? (loadUp || setsMark === 'up' ? 'mixed' : 'bad') : 'good'}">La dernière fois : ${esc(lastTime.join(', '))}</span>` : ''}
        ${prog ? `<span class="badge good">${icon('arrowUp')} PROG OK · tente plus lourd</span>` : ''}
      </div>
      <button type="button" class="icon-btn" data-action="wo-entry-menu" data-i="${i}" aria-label="Options">${icon('more')}</button>
    </div>
    <div class="sets-head wo-grid"><span>Série</span><span>Prévu</span><span>${f1.label}</span><span>${f2.label}</span><span></span></div>
    ${rows}
    <button type="button" class="link" data-action="wo-add-set" data-i="${i}">${icon('plus')} Ajouter une série</button>
  </div>`;
}

// ---------- Circuits (rounds, EMOM, AMRAP, for time) ----------

const blockEntries = (w, name) => w.entries.map((e, i) => ({ e, i })).filter(({ e }) => (e.block || '') === name);
const roundCount = (list, cfg) => Math.max(cfg.rounds || 1, ...list.map(({ e }) => e.sets.length));
const roundDone = (list, r) => list.every(({ e }) => !e.sets[r] || e.sets[r].done);

/** An entry that lands in a circuit gets one set per round (working sets already logged are kept), and a rest. */
function fitEntryToBlock(w, e) {
  const cfg = blockCfg(w, e.block);
  if (!cfg) return;
  const others = blockEntries(w, e.block).filter((x) => x.e !== e);
  const rounds = Math.max(cfg.rounds || 1, ...others.map((x) => x.e.sets.length));
  const work = e.sets.filter((s) => !s.warmup);
  const base = work.at(-1) || e.sets[0] || buildEntry(e.exerciseId).sets[0];
  e.sets = Array.from({ length: rounds }, (_, r) => work[r] || { ...buildSet({}), target: base.target, plan: { ...(base.plan || {}) } });
  if (restBetween(cfg) && e.rest == null) e.rest = others[0]?.e.rest ?? 30;
}

/** In a circuit: after an exercise, its own rest before the next one; after the last one of a round, the end-of-round rest. */
function circuitRest(w, e, r) {
  const cfg = blockCfg(w, e.block);
  if (w.mode || !restBetween(cfg)) return;
  const list = blockEntries(w, e.block);
  if (roundDone(list, r)) {
    if (r < roundCount(list, cfg) - 1 && cfg.restSec) startRest(cfg.restSec, 'Récup fin de tour');
    return;
  }
  const k = list.findIndex((x) => x.e === e);
  const next = list.slice(k + 1).find((x) => x.e.sets[r] && !x.e.sets[r].done) || list.find((x) => x.e.sets[r] && !x.e.sets[r].done);
  if (e.rest && next) startRest(e.rest, `Repos · ensuite ${exName(next.e.exerciseId, next.e.name)}`);
}

function circuitTarget(e) {
  const type = typeOf(e);
  const s = e.sets[0];
  if (!s) return '';
  if (type === 'cardio') return formatSet(s.plan || {}, 'cardio');
  if (type === 'time') return `${s.plan?.time ?? '–'} s${s.plan?.weight ? ` · +${fmtNum(s.plan.weight)} kg` : ''}`;
  const load = s.plan?.weight ? `${type === 'bodyweight' ? '+' : ''}${fmtNum(s.plan.weight)} kg` : '';
  return [`${s.target ?? '–'} reps`, load].filter(Boolean).join(' · ');
}

function timerPanel(w, name, cfg, list) {
  if (cfg.format === 'rounds' || w.mode) return '';
  const t = w.timer?.block === name ? w.timer : null;
  const verb = { emom: `Démarrer l’EMOM (${fmtRest(emomTotal(list, cfg))})`, amrap: `Démarrer l’AMRAP (${cfg.capMin || 12} min)`, fortime: 'Démarrer le chrono' }[cfg.format];
  if (!t) {
    const log = w.circuitLog?.[name];
    return `<div class="ctimer idle">
      ${log ? `<p class="ctimer-log">${icon('trophy')} ${esc(log)}</p>` : ''}
      <button type="button" class="btn btn-primary btn-block" data-action="wo-ctimer-start" data-block="${esc(name)}">${icon('play')} ${esc(verb)}</button>
    </div>`;
  }
  return `<div class="ctimer run ${t.pausedAt ? 'paused' : ''}">
    <strong class="ctimer-clock" data-ctimer-clock></strong>
    <span class="ctimer-sub" data-ctimer-sub></span>
    <div class="ctimer-btns">
      <button type="button" class="pill" data-action="wo-ctimer-pause">${t.pausedAt ? 'Reprendre' : 'Pause'}</button>
      <button type="button" class="pill" data-action="wo-ctimer-stop">${cfg.format === 'fortime' ? 'Terminé' : 'Arrêter'}</button>
    </div>
  </div>`;
}

function circuitCard(w, name, cfg) {
  const list = blockEntries(w, name);
  const rounds = roundCount(list, cfg);
  const emom = w.timer?.block === name && cfg.format === 'emom' ? emomPos(w, list, cfg) : null;
  const firstOpen = [...Array(rounds).keys()].find((r) => !roundDone(list, r));
  return `${blockHeader(name, cfg, '')}
  <div class="card circuit">
    <ol class="circuit-list">${list.map(({ e, i }, k) => `
      <li><button type="button" class="circuit-ex ${emom?.entry === e ? 'live' : ''}" data-action="wo-plan" data-i="${i}" data-j="0" data-all="1">
        <span class="cx-n">${k + 1}</span>
        <span class="grow"><strong>${esc(exName(e.exerciseId, e.name))}</strong>
          <small class="muted">${esc([circuitTarget(e), e.note, loadHint(e.exerciseId)].filter(Boolean).join(' · '))}</small>
          ${restBetween(cfg) && k < list.length - 1 && e.rest ? `<small class="cx-rest">${icon('timer')} ${esc(fmtSec(e.rest))} de repos</small>` : ''}</span>
        ${icon('edit', 'muted')}</button>
        <button type="button" class="icon-btn" data-action="wo-entry-menu" data-i="${i}" aria-label="Options">${icon('more')}</button></li>`).join('')}
      ${cfg.restSec ? `<li class="circuit-rest"><span class="cx-n">${icon('timer')}</span><span class="grow muted">Récupération ${fmtRest(cfg.restSec)}${cfg.format === 'emom' ? ' (dernière minute du tour)' : ' en fin de tour'}</span></li>` : ''}
    </ol>
    ${timerPanel(w, name, cfg, list)}
    <div class="rounds">${[...Array(rounds).keys()].map((r) => {
      const done = roundDone(list, r);
      return `<div class="round-row ${done ? 'done' : ''} ${r === firstOpen ? 'cur' : ''} ${emom?.round === r ? 'live' : ''}">
        <span class="round-tag">Tour ${r + 1}</span>
        <span class="round-chips">${list.map(({ e, i }, k) => (e.sets[r]
          ? `<button type="button" class="rchip ${e.sets[r].done ? 'on' : ''} ${emom?.round === r && emom.entry === e ? 'live' : ''}" data-action="wo-rchip" data-i="${i}" data-j="${r}" aria-label="Exercice ${k + 1}, tour ${r + 1}">${k + 1}</button>`
          : '<span class="rchip off"></span>')).join('')}</span>
        <button type="button" class="check-btn ${done ? 'on' : ''}" data-action="wo-round" data-block="${esc(name)}" data-r="${r}" aria-label="Valider le tour ${r + 1}">${icon('check')}</button>
      </div>`;
    }).join('')}</div>
    <button type="button" class="link" data-action="wo-round-add" data-block="${esc(name)}">${icon('plus')} Ajouter un tour</button>
    ${list.length ? addInBlockBtn('wo-add-exercise', { name, items: [{ idx: list.at(-1).i }] }, cfg) : ''}
  </div>`;
}

function stepCard(w, key, title) {
  const st = w.steps?.[key];
  if (!st || w.mode) return '';
  return `<div class="card step ${st.done ? 'done' : ''}">
    <div class="grow"><strong>${esc(title)}</strong><small class="muted">${esc([st.text, st.min ? `${fmtNum(st.min)} min` : ''].filter(Boolean).join(' · '))}</small></div>
    ${st.min ? `<button type="button" class="pill" data-action="wo-step-timer" data-k="${key}">${icon('timer')} ${fmtClock(st.min * 60)}</button>` : ''}
    <button type="button" class="check-btn ${st.done ? 'on' : ''}" data-action="wo-step" data-k="${key}" aria-label="Fait">${icon('check')}</button>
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
  const blocks = groupBlocks(w.entries).map((g) => {
    const cfg = blockCfg(w, g.name);
    if (cfg) return circuitCard(w, g.name, cfg);
    return `${blockHeader(g.name, null, '')}
      ${g.items.map(({ it, idx }) => entryCard(w, it, idx)).join('')}
      ${addInBlockBtn('wo-add-exercise', g, null)}
      ${blockRecap(g.items.map((x) => x.it), null)}`;
  }).join('');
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
    ${stepCard(w, 'prep', 'Échauffement')}
    ${!w.entries.length ? '<p class="empty">Ajoute ton premier exercice pour commencer.</p>' : ''}
    ${blocks}
    ${stepCard(w, 'stretch', 'Étirements')}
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

commit({
  // Item 5 of the feedback: a new load on one set can be applied to the remaining sets of the exercise.
  'wo-set-scope': async (el) => {
    const w = active();
    const e = w?.entries[+el.dataset.i];
    const j = +el.dataset.j;
    const s = e?.sets[j];
    const f = el.dataset.field;
    if (!s || s[f] == null) return;
    // Typing then tapping ✓ fires this first: let the ✓ dialog win.
    await new Promise((r) => { setTimeout(r, 300); });
    if (sheetOpen() || active() !== w) return;
    const others = e.sets.filter((x, k) => k !== j && !x.done && !!x.warmup === !!s.warmup && (x[f] ?? x.plan?.[f]) !== s[f]);
    if (!others.length) return;
    const unit = { weight: 'kg', time: 's', distance: 'km' }[f] || '';
    const v = await choiceSheet(`${inputVal(s[f])} ${unit} : appliquer aux séries restantes ?`, '', [
      { v: 'all', label: `Toutes les séries restantes (${others.length})`, style: 'primary' },
      { v: 'one', label: 'Seulement cette série' },
    ]);
    if (v !== 'all' || active() !== w) return;
    others.forEach((x) => { x[f] = s[f]; });
    rerender();
  },
});

function rerender() {
  save();
  renderWorkout();
}

/** Fills empty fields of a set with the plan (or last session) and marks it done. Returns an error message or ''. */
function fillSet(e, j, w, reps = null) {
  const s = e.sets[j];
  const type = typeOf(e);
  const plan = s.plan || {};
  const p = prevSetFor(e, j, lastEntry(e.exerciseId, w.editingId));
  if (type === 'weight' || type === 'bodyweight') {
    if (s.reps == null) s.reps = reps ?? parseRange(s.target)?.[0] ?? p?.reps ?? null;
    if (s.reps == null) return 'Indique le nombre de répétitions';
    if (s.weight == null) s.weight = plan.weight ?? (type === 'weight' ? p?.weight : null) ?? null;
    if (type === 'weight' && s.weight == null) return 'Indique la charge';
  }
  if (type === 'time') {
    if (s.time == null) s.time = plan.time ?? p?.time ?? null;
    if (s.weight == null) s.weight = plan.weight ?? null;
    if (s.time == null) return 'Indique la durée';
  }
  if (type === 'cardio') {
    if (s.distance == null && s.duration == null) {
      s.distance = plan.distance ?? null;
      s.duration = plan.duration ?? null;
    }
    if (s.distance == null && s.duration == null) return 'Indique une distance ou une durée';
  }
  s.done = true;
  return '';
}

/** Item 7 of the feedback: for a "6-8" target, ask how many reps were done instead of picking the lowest. */
async function askReps(e, j) {
  const s = e.sets[j];
  const r = parseRange(s.target);
  if (s.reps != null || !r || r[0] === r[1]) return true;
  const [lo, hi] = r;
  const opts = [];
  for (let v = Math.max(1, lo - 2); v <= hi + 2; v++) opts.push({ v: String(v), label: String(v), style: v >= lo && v <= hi ? 'primary' : 'secondary' });
  const load = s.weight ?? s.plan?.weight;
  const v = await choiceSheet(`Reps réalisées · objectif ${s.target}`,
    `${exName(e.exerciseId, e.name)}${load != null ? ` · ${inputVal(load)} kg` : ''}`, opts, { grid: true });
  if (v == null || v === false) return false;
  s.reps = Number(v);
  return true;
}

on({
  'wo-check': async (el) => {
    const w = active();
    const e = w.entries[+el.dataset.i];
    const j = +el.dataset.j;
    const s = e.sets[j];
    if (s.done) {
      s.done = false;
      return rerender();
    }
    if (!(await askReps(e, j)) || active() !== w) return;
    const err = fillSet(e, j, w);
    if (err) return toast(err);
    // Item 2 of the feedback: warm-ups start the rest timer too, with a duration that depends on the exercise.
    if (!w.mode && typeOf(e) !== 'cardio') startRest(setRest(e, s));
    w.focus = null;
    rerender();
  },
  'wo-add-set': (el) => {
    const e = active().entries[+el.dataset.i];
    const last = [...e.sets].reverse().find((s) => !s.warmup) || e.sets.at(-1);
    e.sets.push(last ? { ...buildSet({}), target: last.target, plan: { ...(last.plan || {}) } } : buildEntry(e.exerciseId).sets[0]);
    rerender();
  },
  'wo-set-menu': (el) => {
    const s = active().entries[+el.dataset.i].sets[+el.dataset.j];
    const d = { i: el.dataset.i, j: el.dataset.j };
    menuSheet('Série', [
      { label: 'Modifier le prévu (charge, reps cible)', action: 'wo-plan', data: d, icon: 'edit' },
      ...['', 'E', 'MEC'].filter((k) => k !== setKind(s)).map((k) => ({ label: `Passer en ${SET_KIND_LABELS[k].toLowerCase()}`, action: 'wo-set-warm', data: { ...d, k } })),
      { label: 'Dupliquer la série', action: 'wo-set-dup', data: d, icon: 'plus' },
      { label: 'Supprimer la série', action: 'wo-set-del', data: d, icon: 'trash', danger: true },
    ]);
  },
  'wo-set-warm': (el) => {
    const s = active().entries[+el.dataset.i].sets[+el.dataset.j];
    setSetKind(s, el.dataset.k || '');
    closeSheet();
    rerender();
  },
  'wo-set-dup': (el) => {
    const sets = active().entries[+el.dataset.i].sets;
    sets.splice(+el.dataset.j + 1, 0, { ...clone(sets[+el.dataset.j]), done: false });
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
    const d = { i };
    menuSheet(exName(e.exerciseId, e.name), [
      { label: 'Déplacer (bloc, circuit ou seul)…', action: 'wo-entry-place', data: d, icon: 'move' },
      { label: 'Monter dans le bloc', action: 'wo-entry-move', data: { ...d, dir: -1 }, icon: 'up' },
      { label: 'Descendre dans le bloc', action: 'wo-entry-move', data: { ...d, dir: 1 }, icon: 'down' },
      { label: 'Modifier le prévu et le repos', action: 'wo-plan', data: { ...d, j: 0, all: 1 }, icon: 'edit' },
      { label: 'Remplacer par un autre exercice', action: 'wo-entry-replace', data: d, icon: 'repeat' },
      { label: 'Retirer de la séance', action: 'wo-entry-remove', data: d, icon: 'trash', danger: true },
    ]);
  },
  'wo-entry-move': (el) => {
    const list = active().entries;
    const i = +el.dataset.i;
    const j = i + Number(el.dataset.dir);
    closeSheet();
    if (j < 0 || j >= list.length) return;
    if ((list[i].block || '') !== (list[j].block || '')) return toast('Pour changer de bloc, utilise « Déplacer »');
    [list[i], list[j]] = [list[j], list[i]];
    rerender();
  },
  'wo-entry-place': (el) => {
    const w = active();
    const e = w.entries[+el.dataset.i];
    closeSheet();
    openPlacement({
      owner: w, items: w.entries.filter((x) => x !== e), exerciseId: e.exerciseId, note: e.note,
      preset: { at: +el.dataset.i, block: e.block || '' }, title: 'Déplacer', verb: 'Déplacer',
    }, ({ at, block }) => {
      if (active() !== w) return;
      const was = !!blockCfg(w, e.block);
      w.entries.splice(w.entries.indexOf(e), 1);
      e.block = block;
      if (was !== !!blockCfg(w, block)) e.rest = null;
      w.entries.splice(Math.min(at, w.entries.length), 0, e);
      fitEntryToBlock(w, e);
      cleanBlocks(w);
      rerender();
    });
  },
  'wo-entry-replace': (el) => {
    const e = active().entries[+el.dataset.i];
    closeSheet();
    openExercisePicker((exId) => {
      const fresh = buildEntry(exId, null, e.block);
      if (blockCfg(active(), e.block)) fresh.sets = e.sets.map(() => clone(fresh.sets[0]));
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
  // « + Ajouter un exercice » (end of the session by default) or « + Exercice dans ce bloc / ce circuit » (end of that block).
  'wo-add-exercise': (el) => {
    const preset = el.dataset.at != null ? { at: +el.dataset.at, block: el.dataset.block } : null;
    openExercisePicker((exId) => {
      const w = active();
      openPlacement({ owner: w, items: w.entries, exerciseId: exId, preset }, ({ at, block }) => {
        if (active() !== w) return;
        const e = buildEntry(exId, null, block);
        w.entries.splice(Math.min(at, w.entries.length), 0, e);
        fitEntryToBlock(w, e);
        rerender();
      });
    });
  },
  'wo-step': (el) => {
    const st = active().steps?.[el.dataset.k];
    if (!st) return;
    st.done = !st.done;
    rerender();
  },
  'wo-step-timer': (el) => {
    const st = active().steps?.[el.dataset.k];
    if (st?.min) startRest(st.min * 60, el.dataset.k === 'prep' ? 'Échauffement' : 'Étirements');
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

// ---------- Planned values ("Prévu") ----------

let planEdit = null; // { i, j, all, draft, toProgram }

function planView() {
  const w = active();
  const e = w?.entries[planEdit.i];
  if (!e) return '';
  const type = typeOf(e);
  const circuit = !!blockCfg(w, e.block);
  const s = e.sets[planEdit.j];
  const d = planEdit.draft;
  const field = (k, label, mode) => `<label class="field"><span>${label}</span>
    <input class="input" ${mode === 'text' ? 'inputmode="text" autocapitalize="off" autocomplete="off"' : `inputmode="${mode}"`}
      data-bind="wo-plan" data-field="${k}" value="${esc(inputVal(d[k]))}"></label>`;
  const fields = {
    weight: [field('weight', 'Charge prévue (kg)', 'decimal'), field('target', 'Reps cible (ex : 6-8)', 'text')],
    bodyweight: [field('weight', 'Lest prévu (+kg)', 'decimal'), field('target', 'Reps cible (ex : 6-8)', 'text')],
    time: [field('weight', 'Lest prévu (+kg)', 'decimal'), field('time', 'Durée prévue (s)', 'numeric')],
    cardio: [field('distance', 'Distance (km)', 'decimal'), field('duration', 'Durée (min)', 'decimal')],
  }[type];
  const kind = circuit ? 'tours' : s.warmup ? `séries ${setKind(s)}` : 'séries de travail';
  const count = e.sets.filter((x) => circuit || sameKind(x, s)).length;
  const rl = restLabel(w, e);
  return `${sheetBar('<button type="button" class="link" data-action="close-sheet">Annuler</button>', exName(e.exerciseId, e.name))}
  <p class="muted small pad">Le prévu reste affiché comme repère ; ce que tu fais vraiment se saisit dans les cases de la série.${loadHint(e.exerciseId) ? ` Charges en ${esc(loadHint(e.exerciseId))}.` : ''}</p>
  <div class="card form"><div class="row2">${fields.join('')}</div>
    ${rl ? `<label class="field"><span>${rl}</span><input class="input" inputmode="text" autocomplete="off" data-bind="wo-plan-rest"
      value="${esc(restInput(planEdit.rest))}" placeholder="${circuit ? '0' : 'Automatique'}"></label>` : ''}
    ${w.templateId && tplById(w.templateId) ? `<label class="toggle"><input type="checkbox" data-bind="wo-plan-prog" ${planEdit.toProgram ? 'checked' : ''}>
      <span>Enregistrer aussi dans le programme</span></label>` : ''}
  </div>
  <button type="button" class="btn btn-primary btn-block" data-action="wo-plan-apply" data-scope="all">Appliquer à toutes les ${kind} (${count})</button>
  ${count > 1 ? `<button type="button" class="btn btn-secondary btn-block" data-action="wo-plan-apply" data-scope="one">${circuit ? 'Seulement ce tour' : 'Seulement cette série'}</button>` : ''}`;
}

bind({
  'wo-plan': (el) => {
    const f = el.dataset.field;
    planEdit.draft[f] = f === 'target' ? (el.value.trim() || null) : parseNum(el.value);
  },
  'wo-plan-prog': (el) => { planEdit.toProgram = el.checked; },
  'wo-plan-rest': (el) => { planEdit.restText = el.value; },
});

/** Label of the rest field of the plan sheet, '' when the entry has none (cardio, EMOM, AMRAP). */
function restLabel(w, e) {
  const cfg = blockCfg(w, e.block);
  if (!cfg) return typeOf(e) === 'cardio' ? '' : 'Repos entre les séries de travail (vide = automatique)';
  if (!restBetween(cfg)) return '';
  return isLastInBlock(w, e) ? 'Récup en fin de tour (bloc entier)' : 'Repos avant l’exercice suivant';
}
const isLastInBlock = (w, e) => blockEntries(w, e.block).at(-1)?.e === e;

/** Program item matching a workout entry (same exercise and block, same note when possible). */
function programItem(w, e) {
  const same = (x) => x.exerciseId === e.exerciseId && (x.block || '') === (e.block || '');
  const items = tplById(w.templateId)?.items || [];
  return items.find((x) => same(x) && (x.note || '') === (e.note || '')) || items.find(same) || null;
}

/** Template sets matching the workout sets (same item, same kind, same position). */
function programSets(w, e, sets) {
  const it = programItem(w, e);
  if (!it) return [];
  return sets.map((s) => {
    const k = e.sets.filter((x) => !!x.warmup === !!s.warmup).indexOf(s);
    return it.sets.filter((x) => !!x.warmup === !!s.warmup)[k];
  }).filter(Boolean);
}

on({
  'wo-plan': (el) => {
    const w = active();
    const e = w.entries[+el.dataset.i];
    const s = e.sets[+el.dataset.j];
    if (!s) return;
    if (el.closest('.sheet')) closeSheet();
    const cfg = blockCfg(w, e.block);
    const rest = cfg && isLastInBlock(w, e) ? (cfg.restSec ?? 0) : e.rest;
    planEdit = { i: +el.dataset.i, j: +el.dataset.j, toProgram: false, draft: { ...(s.plan || {}), target: s.target }, rest, restText: null };
    openSheet(planView);
  },
  'wo-plan-apply': (el) => {
    const w = active();
    const e = w.entries[planEdit.i];
    const s = e.sets[planEdit.j];
    const cfg = blockCfg(w, e.block);
    const circuit = !!cfg;
    const { target, ...plan } = planEdit.draft;
    let rest = planEdit.rest;
    if (planEdit.restText != null) {
      rest = parseRest(planEdit.restText);
      if (planEdit.restText.trim() && rest == null) return toast('Repos : écris par ex. 30, 1:30 ou 3 min');
    }
    const endRest = circuit && isLastInBlock(w, e);
    if (restLabel(w, e)) {
      if (endRest) cfg.restSec = rest ?? 0;
      else e.rest = circuit ? (rest ?? 0) : rest;
    }
    const sets = el.dataset.scope === 'all' ? e.sets.filter((x) => circuit || !!x.warmup === !!s.warmup) : [s];
    sets.forEach((x) => {
      x.plan = { ...(x.plan || {}), ...plan };
      if (typeOf(e) === 'weight' || typeOf(e) === 'bodyweight') x.target = target;
    });
    if (planEdit.toProgram) {
      programSets(w, e, sets).forEach((x) => {
        Object.assign(x, plan);
        if (x.reps !== undefined || target != null) x.reps = target;
      });
      const t = tplById(w.templateId);
      const it = programItem(w, e);
      if (restLabel(w, e) && it) {
        if (endRest) { if (blockCfg(t, e.block)) blockCfg(t, e.block).restSec = cfg.restSec; }
        else if (e.rest == null) delete it.rest;
        else it.rest = e.rest;
      }
    }
    closeSheet();
    rerender();
    toast(planEdit.toProgram ? 'Prévu et programme mis à jour' : 'Prévu mis à jour');
  },
});

// ---------- Circuit actions & timer ----------

function emomTotal(list, cfg) {
  const st = emomStations(list.map((x) => x.e), cfg);
  return st.reduce((a, x) => a + x.sec, 0) * roundCount(list, cfg);
}

const timerElapsed = (t) => ((t.pausedAt ?? Date.now()) - t.startedAt) / 1000;

/** Where an EMOM stands: round, station, seconds left in the station. */
function emomPos(w, list, cfg) {
  const st = emomStations(list.map((x) => x.e), cfg);
  const roundLen = st.reduce((a, x) => a + x.sec, 0);
  const rounds = roundCount(list, cfg);
  const el = timerElapsed(w.timer);
  if (!roundLen || el >= roundLen * rounds) return { finished: true, step: st.length * rounds, stations: st };
  const round = Math.floor(el / roundLen);
  let rem = el - round * roundLen;
  let k = 0;
  while (rem >= st[k].sec) { rem -= st[k].sec; k++; }
  return { round, k, entry: st[k].entry, left: st[k].sec - rem, step: round * st.length + k, stations: st, rounds };
}

function stopTimer(w, log = '') {
  if (log) (w.circuitLog ??= {})[w.timer.block] = log;
  w.timer = null;
  rerender();
}

function validateRound(w, name, r, auto = false) {
  const cfg = blockCfg(w, name);
  const list = blockEntries(w, name);
  if (!auto && roundDone(list, r)) {
    list.forEach(({ e }) => { if (e.sets[r]) e.sets[r].done = false; });
    return rerender();
  }
  for (const { e } of list) {
    if (!e.sets[r] || e.sets[r].done) continue;
    const err = fillSet(e, r, w);
    if (err) return toast(`${exName(e.exerciseId)} : ${err.toLowerCase()}`);
  }
  const rounds = roundCount(list, cfg);
  const allDone = [...Array(rounds).keys()].every((x) => roundDone(list, x));
  if (!w.mode && cfg.format === 'fortime' && allDone && w.timer?.block === name) {
    return stopTimer(w, `Chrono : ${fmtClock(timerElapsed(w.timer))} pour ${rounds} tours`);
  }
  if (!w.mode && !auto && cfg.restSec && cfg.format !== 'amrap' && cfg.format !== 'emom' && r < rounds - 1) startRest(cfg.restSec, 'Récup fin de tour');
  rerender();
}

on({
  'wo-rchip': (el) => {
    const w = active();
    const e = w.entries[+el.dataset.i];
    const s = e.sets[+el.dataset.j];
    if (s.done) s.done = false;
    else {
      const err = fillSet(e, +el.dataset.j, w);
      if (err) return toast(err);
      circuitRest(w, e, +el.dataset.j);
    }
    rerender();
  },
  'wo-round': (el) => validateRound(active(), el.dataset.block, +el.dataset.r),
  'wo-round-add': (el) => {
    const w = active();
    for (const { e } of blockEntries(w, el.dataset.block)) {
      const last = e.sets.at(-1);
      e.sets.push(last ? { ...buildSet({}), target: last.target, plan: { ...(last.plan || {}) } } : buildEntry(e.exerciseId).sets[0]);
    }
    rerender();
  },
  'wo-ctimer-start': (el) => {
    const w = active();
    stopRest();
    w.timer = { block: el.dataset.block, startedAt: Date.now(), pausedAt: null, step: 0 };
    beep(1);
    rerender();
  },
  'wo-ctimer-pause': () => {
    const t = active()?.timer;
    if (!t) return;
    if (t.pausedAt) {
      t.startedAt += Date.now() - t.pausedAt;
      t.pausedAt = null;
    } else t.pausedAt = Date.now();
    rerender();
  },
  'wo-ctimer-stop': () => {
    const w = active();
    const t = w?.timer;
    if (!t) return;
    const cfg = blockCfg(w, t.block);
    const list = blockEntries(w, t.block);
    const full = [...Array(roundCount(list, cfg)).keys()].filter((r) => roundDone(list, r)).length;
    const el = fmtClock(timerElapsed(t));
    stopTimer(w, cfg?.format === 'fortime' ? `Chrono : ${el} (${full} tours)` : cfg?.format === 'amrap' ? `AMRAP : ${full} tours complets` : '');
  },
});

/** Advances a running circuit timer: EMOM stations, AMRAP cap. Called by the 500 ms tick. */
function tickCircuit(w) {
  const t = w.timer;
  const cfg = blockCfg(w, t.block);
  const list = blockEntries(w, t.block);
  if (!cfg || !list.length) { w.timer = null; return; }
  const clock = document.querySelector('[data-ctimer-clock]');
  const sub = document.querySelector('[data-ctimer-sub]');
  const el = timerElapsed(t);
  if (t.pausedAt && sub) queueMicrotask(() => { sub.textContent = `En pause · ${sub.textContent}`; });

  if (cfg.format === 'emom') {
    const pos = emomPos(w, list, cfg);
    if (pos.step > t.step) {
      // Each station that just ended counts as done for its round.
      for (let k = t.step; k < pos.step; k++) {
        const st = pos.stations[k % pos.stations.length];
        const r = Math.floor(k / pos.stations.length);
        if (st.entry && st.entry.sets[r] && !st.entry.sets[r].done) fillSet(st.entry, r, w);
      }
      t.step = pos.step;
      if (pos.finished) {
        beep(3);
        toast('EMOM terminé, bravo !');
        return stopTimer(w, `EMOM terminé : ${pos.step / pos.stations.length} tours`);
      }
      beep(1);
      rerender();
      return;
    }
    if (clock) clock.textContent = fmtClock(Math.ceil(pos.left));
    if (sub) {
      const next = pos.stations[(pos.k + 1) % pos.stations.length];
      const name = (x) => (x?.entry ? exName(x.entry.exerciseId, x.entry.name) : 'Récup');
      sub.textContent = `Tour ${pos.round + 1}/${pos.rounds} · ${name(pos.stations[pos.k])} — ensuite : ${name(next)}`;
    }
    return;
  }
  if (cfg.format === 'amrap') {
    const left = (cfg.capMin || 12) * 60 - el;
    if (left <= 0) {
      const full = [...Array(roundCount(list, cfg)).keys()].filter((r) => roundDone(list, r)).length;
      beep(3);
      toast('Temps écoulé !');
      return stopTimer(w, `AMRAP : ${full} tours complets en ${cfg.capMin || 12} min`);
    }
    if (clock) clock.textContent = fmtClock(Math.ceil(left));
    if (sub) sub.textContent = 'Valide chaque tour terminé · « Ajouter un tour » si tu dépasses le prévu';
    return;
  }
  if (clock) clock.textContent = fmtClock(el);
  if (sub) sub.textContent = 'Valide chaque tour : le chrono s’arrête au dernier';
}

// ---------- Finish ----------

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
  if (!all.length) {
    if (await confirmSheet('Séance vide', 'Aucun exercice dans la séance. Abandonner ?', 'Abandonner')) discard();
    return;
  }
  // Sets left unticked are kept (filled with the plan): deleting them is up to the user, never automatic.
  if (pending && !(await confirmSheet('Terminer la séance ?',
    `${pending} série${pending > 1 ? 's' : ''} non cochée${pending > 1 ? 's' : ''} : ${pending > 1 ? 'elles seront enregistrées' : 'elle sera enregistrée'} avec les valeurs prévues. Tu pourras ${pending > 1 ? 'les' : 'la'} supprimer en modifiant la séance dans l’historique.`,
    'Terminer', false))) return;
  for (const e of w.entries) {
    e.sets.forEach((s, j) => { if (!s.done) fillSet(e, j, w); }); // if nothing can be filled, the set is still kept
  }

  const now = new Date();
  const logs = Object.entries(w.circuitLog || {}).map(([b, txt]) => `${b} — ${txt}`);
  const session = {
    id: w.editingId || uid(),
    templateId: w.templateId || null,
    name: (w.name || '').trim() || 'Séance',
    kind: w.kind || 'strength',
    date: w.mode ? (w.date || now.toISOString()) : w.startedAt,
    durationMin: w.mode ? (w.durationMin ?? null) : Math.max(1, Math.round((now - new Date(w.startedAt)) / 60000)),
    notes: [w.notes || '', ...logs].filter(Boolean).join('\n'),
    blocks: w.blocks || {},
    entries: w.entries
      .map((e) => ({
        exerciseId: e.exerciseId,
        name: exName(e.exerciseId, e.name),
        block: e.block || '',
        ...(e.note ? { note: e.note } : {}),
        ...(e.rest != null ? { rest: e.rest } : {}),
        planWork: e.planWork ?? null,
        sets: e.sets.map(({ done, ...s }) => s),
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

/** Program items whose loads or number of working sets differ from what was actually done. */
function programChanges(session) {
  const t = tplById(session.templateId);
  if (!t) return [];
  const changes = [];
  const usedEntries = new Set();
  for (const it of t.items) {
    const e = session.entries.find((x) => !usedEntries.has(x) && x.exerciseId === it.exerciseId && (x.block || '') === (it.block || ''))
      || session.entries.find((x) => !usedEntries.has(x) && x.exerciseId === it.exerciseId);
    if (!e) continue;
    usedEntries.add(e);
    const name = exName(it.exerciseId, e.name);
    for (const warm of [true, false]) {
      const targets = it.sets.filter((s) => !!s.warmup === warm);
      const used = e.sets.filter((s) => !!s.warmup === warm);
      targets.forEach((s, k) => {
        if (used[k]?.weight != null && s.weight != null && used[k].weight !== s.weight) changes.push({ kind: 'weight', name, set: s, from: s.weight, to: used[k].weight });
      });
    }
    if (!blockCfg(t, it.block)) {
      const from = it.sets.filter((s) => !s.warmup).length;
      const to = e.sets.filter((s) => !s.warmup).length;
      if (to && to !== from) changes.push({ kind: 'sets', name, item: it, from, to });
    }
  }
  return changes;
}

function changeLine(c) {
  const cls = c.to > c.from ? 'up' : 'down';
  return c.kind === 'weight'
    ? `<div class="list-row"><span class="grow">${esc(c.name)}</span><span>${fmtNum(c.from)} → <b class="${cls}">${fmtNum(c.to)} kg</b></span></div>`
    : `<div class="list-row"><span class="grow">${esc(c.name)}</span><span>${c.from} → <b class="${cls}">${c.to} séries</b></span></div>`;
}

function summaryView() {
  const s = sessionById(summaryId);
  if (!s) return '';
  const st = sessionStats(s);
  const recs = recordsInSession(s);
  const changes = programChanges(s);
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
        <p class="muted small">Ces valeurs diffèrent du programme. À la prochaine séance, elles s’affichent en vert (en hausse) ou en rouge (en baisse).</p>
        <div class="list compact">${changes.map(changeLine).join('')}</div>
        <button type="button" class="btn btn-secondary btn-block" data-action="apply-loads">${icon('arrowUp')} Reporter dans le programme</button>
      </div>` : ''}
    <button type="button" class="btn btn-primary btn-block" data-action="close-sheet">Fermer</button>
    <button type="button" class="btn btn-ghost btn-block" data-action="open-session" data-id="${s.id}">Voir le détail</button>`;
}

on({
  'apply-loads': () => {
    for (const c of programChanges(sessionById(summaryId))) {
      if (c.kind === 'weight') c.set.weight = c.to;
      else {
        const work = c.item.sets.filter((s) => !s.warmup);
        if (c.to > c.from) {
          const base = work.at(-1) || c.item.sets.at(-1);
          for (let k = c.from; k < c.to; k++) c.item.sets.push({ ...base, warmup: false });
        } else {
          work.slice(c.to).forEach((s) => c.item.sets.splice(c.item.sets.indexOf(s), 1));
        }
      }
    }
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

function beep(count = 3) {
  if (!audio) return;
  const t0 = audio.currentTime;
  [0, 0.22, 0.44].slice(0, count).forEach((d) => {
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
  navigator.vibrate?.(count > 1 ? 300 : 120);
}

/** Rest presets offered on the timer: 30 s, 1 min 30, 2 min (MEC), 3 min, then ±30 s. */
const PRESETS = [30, 90, 120, 180];

function startRest(sec, label = 'Repos') {
  rest = { endAt: Date.now() + sec * 1000, total: sec, label };
  const el = $('#rest');
  el.hidden = false;
  el.innerHTML = `<div class="rest-bar"></div>
    <div class="rest-top">${icon('timer')}<span class="rest-label">${esc(label)}</span><strong class="rest-time"></strong>
      <button type="button" class="pill" data-action="rest-skip">Passer</button></div>
    <div class="rest-btns">
      ${PRESETS.map((v) => `<button type="button" class="pill" data-action="rest-set" data-v="${v}">${fmtClock(v)}</button>`).join('')}
      <button type="button" class="pill" data-action="rest-add" data-v="-30">−30</button>
      <button type="button" class="pill" data-action="rest-add" data-v="30">+30</button>
    </div>`;
  tickWorkout();
}

function stopRest() {
  rest = null;
  $('#rest').hidden = true;
}

on({
  'rest-add': (el) => {
    if (!rest) return;
    const v = Number(el.dataset.v);
    const left = (rest.endAt - Date.now()) / 1000;
    if (left + v <= 0) return stopRest();
    rest.endAt += v * 1000;
    rest.total = Math.max(rest.total + v, 1);
    tickWorkout();
  },
  'rest-set': (el) => {
    if (!rest) return;
    const v = Number(el.dataset.v);
    rest.endAt = Date.now() + v * 1000;
    rest.total = v;
    tickWorkout();
  },
  'rest-skip': () => stopRest(),
});

/** Called every 500 ms: updates elapsed clocks, the rest countdown and circuit timers in place. */
export function tickWorkout() {
  const w = active();
  if (w && !w.mode) {
    const txt = fmtClock((Date.now() - new Date(w.startedAt)) / 1000);
    document.querySelectorAll('[data-elapsed]').forEach((n) => { n.textContent = txt; });
    if (w.timer) tickCircuit(w);
  }
  if (!rest) return;
  const left = (rest.endAt - Date.now()) / 1000;
  if (left <= 0) {
    const label = rest.label;
    stopRest();
    beep();
    const next = label.match(/ensuite (.+)$/)?.[1];
    toast(next ? `Go : ${next} !` : /^(Repos|Récup)/.test(label) ? 'Repos terminé · série suivante !' : `${label} : c’est fini !`);
    return;
  }
  const el = $('#rest');
  el.querySelector('.rest-time').textContent = fmtClock(Math.ceil(left));
  el.querySelector('.rest-bar').style.width = `${Math.min(100, (left / rest.total) * 100)}%`;
}
