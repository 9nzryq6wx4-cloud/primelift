// Rule-based workout generator, built on the coaching logic of the "Prime Physique" PDF:
// structure (warm-up → main lifts with ramp-up sets → accessories → core circuit → stretching),
// rep ranges by exercise role, "PROG OK" load progression, and a time budget.
import { data, exById } from './store.js';
import { entryStats, exerciseHistory, parseRange, startOfWeek } from './stats.js';
import { norm } from './ui.js';

// ---------- Exercise catalogue (movement pattern, role, equipment) ----------
// eq: db = dumbbells, bb = barbell, cable, machine, bar = pull-up/dip bars, bw = bodyweight.
// role: main (heavy compound, gets ramp-up sets), compound, iso.
// Ids match the seeded library; the others are added to the library the first time they are used.

const C = (id, name, muscle, type, equipment, eq, pattern, role, notes = '') => ({ id, name, muscle, type, equipment, eq, pattern, role, notes });

export const CATALOG = [
  // Push
  C('barbell-bench', 'Développé couché barre', 'Pectoraux', 'weight', 'Barre', 'bb', 'h-push', 'main'),
  C('db-bench', 'Développé couché haltères', 'Pectoraux', 'weight', 'Haltères', 'db', 'h-push', 'main'),
  C('db-incline-press', 'Développé incliné haltères', 'Pectoraux', 'weight', 'Haltères', 'db', 'h-push', 'compound'),
  C('incline-barbell-bench', 'Développé incliné barre', 'Pectoraux', 'weight', 'Barre', 'bb', 'h-push', 'compound'),
  C('machine-chest-press', 'Presse pectoraux machine', 'Pectoraux', 'weight', 'Machine', 'machine', 'h-push', 'compound'),
  C('push-up', 'Pompes', 'Pectoraux', 'bodyweight', 'Poids du corps', 'bw', 'h-push', 'compound'),
  C('cable-fly-high', 'Écartés à la poulie haute', 'Pectoraux', 'weight', 'Poulie', 'cable', 'chest-iso', 'iso'),
  C('db-fly', 'Écartés haltères', 'Pectoraux', 'weight', 'Haltères', 'db', 'chest-iso', 'iso'),
  C('pec-deck', 'Pec deck', 'Pectoraux', 'weight', 'Machine', 'machine', 'chest-iso', 'iso'),
  C('barbell-ohp', 'Développé militaire barre', 'Épaules', 'weight', 'Barre', 'bb', 'v-push', 'main', 'Ceinture'),
  C('db-shoulder-press', 'Développé militaire debout haltères', 'Épaules', 'weight', 'Haltères', 'db', 'v-push', 'compound'),
  C('db-lateral-raise', 'Élévations latérales haltères', 'Épaules', 'weight', 'Haltères', 'db', 'lateral', 'iso'),
  C('cable-lateral-raise', 'Élévations latérales poulie', 'Épaules', 'weight', 'Poulie', 'cable', 'lateral', 'iso'),
  C('upright-row', 'Rowing debout à la barre', 'Épaules', 'weight', 'Barre', 'bb', 'lateral', 'iso'),
  C('dips', 'Dips', 'Triceps', 'bodyweight', 'Barres parallèles', 'bar', 'triceps', 'compound'),
  C('db-overhead-triceps', 'Extension triceps haltère au-dessus de la tête (assis)', 'Triceps', 'weight', 'Haltère', 'db', 'triceps', 'iso'),
  C('cable-triceps-pushdown', 'Extension triceps poulie haute', 'Triceps', 'weight', 'Poulie', 'cable', 'triceps', 'iso'),
  C('skull-crusher', 'Barre au front', 'Triceps', 'weight', 'Barre EZ', 'bb', 'triceps', 'iso'),
  // Pull
  C('pullup', 'Tractions pronation', 'Dos', 'bodyweight', 'Barre fixe', 'bar', 'v-pull', 'main'),
  C('lat-pulldown', 'Tirage vertical poulie', 'Dos', 'weight', 'Poulie', 'cable', 'v-pull', 'compound'),
  C('barbell-row', 'Rowing barre', 'Dos', 'weight', 'Barre', 'bb', 'h-pull', 'main', 'Ceinture'),
  C('incline-db-row', 'Rowing banc incliné haltères', 'Dos', 'weight', 'Haltères', 'db', 'h-pull', 'compound'),
  C('one-arm-db-row', 'Rowing unilatéral haltère', 'Dos', 'weight', 'Haltère', 'db', 'h-pull', 'compound'),
  C('seated-cable-row', 'Tirage horizontal poulie', 'Dos', 'weight', 'Poulie', 'cable', 'h-pull', 'compound'),
  C('db-pullover', 'Pull-over haltère', 'Dos', 'weight', 'Haltère', 'db', 'lat-iso', 'iso'),
  C('incline-reverse-fly', 'Reverse fly incliné haltères', 'Épaules', 'weight', 'Haltères', 'db', 'rear-delt', 'iso'),
  C('face-pull', 'Face pull poulie', 'Épaules', 'weight', 'Poulie', 'cable', 'rear-delt', 'iso'),
  C('incline-db-curl', 'Curl incliné haltères', 'Biceps', 'weight', 'Haltères', 'db', 'biceps', 'iso'),
  C('hammer-curl', 'Curl marteau', 'Biceps', 'weight', 'Haltères', 'db', 'biceps', 'iso'),
  C('barbell-curl', 'Curl à la barre', 'Biceps', 'weight', 'Barre', 'bb', 'biceps', 'iso'),
  C('cable-curl', 'Curl poulie basse', 'Biceps', 'weight', 'Poulie', 'cable', 'biceps', 'iso'),
  // Legs
  C('back-squat', 'Squat à la barre', 'Quadriceps', 'weight', 'Barre', 'bb', 'squat', 'main', 'Ceinture'),
  C('leg-press', 'Presse à cuisses', 'Quadriceps', 'weight', 'Machine', 'machine', 'squat', 'compound'),
  C('goblet-squat', 'Goblet squat', 'Quadriceps', 'weight', 'Haltère', 'db', 'squat', 'compound'),
  C('barbell-deadlift', 'Soulevé de terre (SDT) à la barre', 'Ischios', 'weight', 'Barre', 'bb', 'hinge', 'compound', 'Ceinture'),
  C('romanian-deadlift', 'Soulevé de terre roumain haltères', 'Ischios', 'weight', 'Haltères', 'db', 'hinge', 'compound'),
  C('hip-thrust', 'Hip thrust barre', 'Fessiers', 'weight', 'Barre', 'bb', 'glute', 'compound'),
  C('db-split-squat', 'Split squat haltères', 'Quadriceps', 'weight', 'Haltères', 'db', 'lunge', 'compound', 'Reps par jambe'),
  C('walking-lunge', 'Fentes marchées haltères', 'Quadriceps', 'weight', 'Haltères', 'db', 'lunge', 'compound', 'Reps par jambe'),
  C('leg-extension', 'Leg extension', 'Quadriceps', 'weight', 'Machine', 'machine', 'quad-iso', 'iso'),
  C('lying-leg-curl', 'Leg curl allongé', 'Ischios', 'weight', 'Machine', 'machine', 'ham-iso', 'iso'),
  C('seated-calf-raise', 'Extension mollets assis', 'Mollets', 'weight', 'Machine', 'machine', 'calf', 'iso'),
  C('standing-calf-raise', 'Extension mollets debout', 'Mollets', 'bodyweight', 'Marche / step', 'bw', 'calf', 'iso'),
  // Core (circuit)
  C('lying-leg-raise', 'Relevés de jambes allongés', 'Abdos', 'bodyweight', 'Tapis', 'bw', 'core', 'iso'),
  C('flutter-kicks', 'Ciseaux de jambes', 'Abdos', 'bodyweight', 'Tapis', 'bw', 'core', 'iso'),
  C('oblique-crunch-l', 'Crunch oblique jambes en L', 'Abdos', 'bodyweight', 'Tapis', 'bw', 'core', 'iso'),
  C('tuck-v-crunch', 'Crunch en V groupé', 'Abdos', 'bodyweight', 'Tapis', 'bw', 'core', 'iso'),
  C('hanging-leg-raise', 'Relevés de jambes suspendus', 'Abdos', 'bodyweight', 'Barre fixe', 'bar', 'core', 'iso'),
  C('russian-twist', 'Russian twist avec poids', 'Abdos', 'weight', 'Disque / haltère', 'db', 'core', 'iso'),
  C('plank', 'Gainage planche sur les coudes', 'Abdos', 'time', 'Tapis', 'bw', 'core', 'iso'),
  C('side-plank', 'Gainage latéral G/D', 'Abdos', 'time', 'Tapis', 'bw', 'core', 'iso'),
  C('mountain-climber', 'Mountain climber', 'Abdos', 'time', 'Poids du corps', 'bw', 'core', 'iso'),
];

export const EQUIPMENT = [
  { v: 'db', label: 'Haltères' },
  { v: 'bb', label: 'Barre' },
  { v: 'cable', label: 'Poulie' },
  { v: 'machine', label: 'Machines' },
  { v: 'bar', label: 'Barre fixe / dips' },
];

export const SESSION_TYPES = [
  { v: 'push', label: 'Push' },
  { v: 'pull', label: 'Pull' },
  { v: 'legs', label: 'Legs' },
  { v: 'upper', label: 'Upper' },
  { v: 'full', label: 'Full body' },
];

export const GOALS = [
  { v: 'strength', label: 'Force' },
  { v: 'hypertrophy', label: 'Muscle' },
  { v: 'cut', label: 'Sèche' },
];

// Slots in priority order (the first ones are kept when time is short); `o` is the execution order.
const S = (pattern, role, o) => ({ pattern, role, o });
const PLANS = {
  push: [S('h-push', 'main', 1), S('v-push', 'compound', 3), S('lateral', 'iso', 5), S('triceps', 'iso', 6),
    S('h-push', 'compound', 2), S('chest-iso', 'iso', 4), S('triceps', 'iso', 7)],
  pull: [S('v-pull', 'main', 1), S('h-pull', 'compound', 2), S('biceps', 'iso', 6), S('rear-delt', 'iso', 5),
    S('h-pull', 'compound', 3), S('biceps', 'iso', 7), S('lat-iso', 'iso', 4)],
  legs: [S('squat', 'main', 1), S('hinge', 'compound', 2), S('quad-iso', 'iso', 4), S('ham-iso', 'iso', 5),
    S('lunge', 'compound', 3), S('calf', 'iso', 7), S('glute', 'compound', 3.5)],
  upper: [S('h-push', 'main', 1), S('h-pull', 'compound', 2), S('v-push', 'compound', 3), S('v-pull', 'compound', 4),
    S('lateral', 'iso', 5), S('biceps', 'iso', 6), S('triceps', 'iso', 7)],
  full: [S('squat', 'main', 1), S('h-push', 'compound', 2), S('h-pull', 'compound', 3), S('hinge', 'compound', 4),
    S('v-push', 'compound', 5), S('v-pull', 'compound', 6), S('lunge', 'compound', 7)],
};

const SLOTS_BY_DURATION = { 30: 4, 45: 5, 60: 6, 75: 7 };

/** Sets × reps and rest (s) by goal and role. */
const SCHEME = {
  strength: { main: [4, '4-6', 180], compound: [3, '6-8', 120], iso: [2, '10-12', 75], rounds: 3 },
  hypertrophy: { main: [3, '6-8', 120], compound: [3, '8-10', 90], iso: [3, '12-15', 60], rounds: 3 },
  cut: { main: [3, '8-10', 90], compound: [3, '10-12', 60], iso: [3, '15-20', 45], rounds: 4 },
};

const INCREMENT = { db: 2, bb: 2.5, cable: 2.5, machine: 2.5, bar: 2.5, bw: 2.5 };

/** Custom library exercises (not in the catalogue) are matched to slots through their muscle. */
const MUSCLE_PATTERNS = {
  Pectoraux: ['h-push', 'chest-iso'], Dos: ['v-pull', 'h-pull', 'lat-iso'], Épaules: ['v-push', 'lateral', 'rear-delt'],
  Biceps: ['biceps'], Triceps: ['triceps'], Quadriceps: ['squat', 'lunge', 'quad-iso'], Ischios: ['hinge', 'ham-iso'],
  Fessiers: ['glute', 'hinge'], Mollets: ['calf'], Abdos: ['core'],
};

function inferEq(text) {
  const t = norm(text);
  if (/haltere/.test(t)) return 'db';
  if (/barre fixe|parallele|dips|traction/.test(t)) return 'bar';
  if (/barre/.test(t)) return 'bb';
  if (/poulie|cable/.test(t)) return 'cable';
  if (/machine|presse/.test(t)) return 'machine';
  return 'bw';
}

// ---------- Helpers ----------

/** Small seeded PRNG so "Régénérer" gives a new but reproducible variation. */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const roundTo = (w, inc) => Math.max(inc, Math.floor(w / inc + 1e-9) * inc);
const fmt = (n) => String(Math.round(n * 10) / 10).replace('.', ',');

/** Every exercise the generator may use: catalogue + the user's own exercises. */
function candidatePool() {
  const d = data();
  const removed = new Set(d.removedExerciseIds || []);
  const catalogIds = new Set(CATALOG.map((c) => c.id));
  const fromCatalog = CATALOG.filter((c) => !removed.has(c.id)).map((c) => {
    const lib = exById(c.id) || d.exercises.find((e) => norm(e.name) === norm(c.name));
    return { ...c, id: lib?.id ?? c.id, name: lib?.name ?? c.name, type: lib?.type ?? c.type, muscle: lib?.muscle ?? c.muscle, inLibrary: !!lib, catalog: c };
  });
  const seen = new Set(fromCatalog.map((c) => c.id));
  const custom = d.exercises
    .filter((e) => !catalogIds.has(e.id) && !seen.has(e.id) && e.type !== 'cardio')
    .flatMap((e) => (MUSCLE_PATTERNS[e.muscle] || []).map((pattern) => ({
      ...e, eq: inferEq(`${e.equipment} ${e.name}`), pattern, role: 'custom', inLibrary: true,
    })));
  return [...fromCatalog, ...custom];
}

function programWeight(exId) {
  for (const t of data().templates) {
    const it = t.items.find((i) => i.exerciseId === exId);
    const w = it?.sets.filter((s) => !s.warmup && s.weight != null).map((s) => s.weight);
    if (w?.length) return Math.max(...w);
  }
  return null;
}

/** Working load + an explanation, from history (PROG OK / e1RM) or the program's CHG column. */
function suggestLoad(ex, reps) {
  const inc = INCREMENT[ex.eq] || 2.5;
  const range = parseRange(reps) || [8, 8];
  const hist = exerciseHistory(ex.id);
  const last = hist.at(-1);
  if (last && ex.type === 'weight') {
    const work = last.entry.sets.filter((s) => !s.warmup && s.weight);
    const lastW = Math.max(0, ...work.map((s) => s.weight));
    const lastRange = parseRange(work[0]?.target);
    const progOk = work.length && lastRange && lastRange[0] !== lastRange[1] && work.every((s) => (s.reps || 0) >= lastRange[1]);
    const sameRange = lastRange && lastRange[0] === range[0] && lastRange[1] === range[1];
    if (sameRange && lastW) {
      if (progOk) return { weight: lastW + inc, reason: `PROG OK la dernière fois (${fmt(lastW)} kg) → +${fmt(inc)} kg` };
      return { weight: lastW, reason: `Même charge que la dernière fois : vise ${range[1]} reps partout` };
    }
    const e1rm = Math.max(...hist.slice(-3).map((h) => h.stats.bestE1rm));
    if (e1rm) {
      const mid = (range[0] + range[1]) / 2;
      return { weight: roundTo(e1rm / (1 + mid / 30), inc), reason: `Calculé sur ton 1RM estimé (${fmt(e1rm)} kg) pour ${reps} reps` };
    }
  }
  if (last && ex.type === 'bodyweight') {
    const s = entryStats(last.entry);
    return { weight: s.maxWeight || null, reason: `Dernière fois : ${s.maxReps} reps max${s.maxWeight ? ` à +${fmt(s.maxWeight)} kg` : ''}` };
  }
  const pw = programWeight(ex.id);
  if (pw != null) return { weight: pw, reason: 'Charge de ton programme' };
  if (ex.type === 'bodyweight') return { weight: null, reason: `Au poids du corps : vise ${range[1]} reps, ajoute du lest quand c’est facile` };
  return { weight: null, reason: 'Nouvel exercice : choisis une charge qui laisse 2 reps en réserve' };
}

/** Ramp-up sets before a main lift, like the PDF's MEC (≈ 62 % × 10, 83 % × 5, 92 % × 2). */
function rampUp(weight, eq) {
  const inc = INCREMENT[eq] || 2.5;
  if (!weight) return [{ reps: '10', weight: null, warmup: true }, { reps: '5', weight: null, warmup: true }];
  return [[0.62, '10'], [0.83, '5'], [0.92, '2']] // same ratios as the PDF: 30 / 40 / 44 kg before 48 kg
    .map(([p, reps]) => ({ reps, weight: Math.max(inc, Math.round((weight * p) / inc) * inc), warmup: true }))
    .filter((s, i, arr) => s.weight < weight && (i === 0 || s.weight > arr[i - 1].weight));
}

/** Working sets done per muscle over the current week (Monday → today). */
export function weeklySetsByMuscle() {
  const since = startOfWeek().toISOString();
  const out = {};
  for (const s of data().sessions) {
    if (s.date < since) continue;
    for (const e of s.entries) {
      const m = exById(e.exerciseId)?.muscle;
      if (m) out[m] = (out[m] || 0) + e.sets.filter((x) => !x.warmup).length;
    }
  }
  return out;
}

// ---------- Main entry ----------

/**
 * opts: { type, duration, goal, equipment: string[], avoid: string[], rampUp: bool, core: bool, seed }
 * Returns a draft: { name, kind, notes, minutes, items: [{ exerciseId, name, catalog, block, sets, note, alts, role }] }
 */
const CORE_BLOCK = 'Bloc B · Circuit core';

export function generateWorkout(opts) {
  const rand = rng(opts.seed || 1);
  const scheme = SCHEME[opts.goal] || SCHEME.hypertrophy;
  const equip = new Set([...(opts.equipment || []), 'bw']);
  const avoid = new Set(opts.avoid || []);
  const pool = candidatePool().filter((c) => equip.has(c.eq) && !avoid.has(c.muscle));
  const history = new Set(data().sessions.flatMap((s) => s.entries.map((e) => e.exerciseId)));
  const inProgram = new Set(data().templates.flatMap((t) => t.items.map((i) => i.exerciseId)));

  const score = (c, slot) => (c.role === slot.role ? 1.5 : 0) + (c.role === 'custom' ? -0.5 : 0)
    + (history.has(c.id) ? 1.5 : 0) + (inProgram.has(c.id) ? 1 : 0) + (c.inLibrary ? 1 : 0) + rand() * 2.2;
  const fits = (c, slot) => c.pattern === slot.pattern
    && (slot.role === 'iso' || c.role !== 'iso')
    && (slot.role !== 'main' || c.role === 'main' || c.role === 'compound');

  const used = new Set();
  const picked = [];
  const wanted = SLOTS_BY_DURATION[opts.duration] || 6;
  for (const slot of PLANS[opts.type] || PLANS.push) {
    if (picked.length >= wanted) break;
    const ranked = pool.filter((c) => fits(c, slot) && !used.has(c.id))
      .map((c) => ({ c, s: score(c, slot) })).sort((a, b) => b.s - a.s).map((x) => x.c);
    if (!ranked.length) continue;
    used.add(ranked[0].id);
    picked.push({ slot, ex: ranked[0], alts: ranked.map((c) => c.id) });
  }
  picked.sort((a, b) => a.slot.o - b.slot.o);

  // Sets, reps, loads.
  const items = picked.map(({ slot, ex, alts }) => buildItem(ex, slot.role, scheme, opts, alts));

  // Core circuit (PDF bloc B).
  let core = [];
  if (opts.core && !avoid.has('Abdos')) {
    const cores = pool.filter((c) => c.pattern === 'core').map((c) => ({ c, s: rand() + (history.has(c.id) ? 0.3 : 0) }))
      .sort((a, b) => b.s - a.s).map((x) => x.c);
    const n = opts.duration >= 60 ? 4 : 3;
    const block = CORE_BLOCK;
    core = cores.slice(0, n).map((c) => ({
      exerciseId: c.id, name: c.name, catalog: c.catalog || null, block, role: 'core', alts: cores.map((x) => x.id), note: '',
      sets: Array.from({ length: scheme.rounds }, () => (c.type === 'time' ? { time: 30, weight: null, warmup: false }
        : { reps: c.id === 'russian-twist' ? '10' : '15', weight: c.id === 'russian-twist' ? 8 : null, warmup: false })),
    }));
  }

  // Fit the time budget, cutting the least valuable work first.
  const budget = opts.duration || 60;
  const minutes = () => estimateMinutes([...items, ...core], scheme, budget);
  const workOf = (i) => i.sets.filter((x) => !x.warmup).length;
  const trimSet = (role, min) => {
    const it = [...items].reverse().find((i) => i.role === role && workOf(i) > min);
    if (!it) return false;
    it.sets.splice(it.sets.findLastIndex((x) => !x.warmup), 1);
    return true;
  };
  const reducers = [
    () => trimSet('iso', 2),
    () => { if (core.length && core[0].sets.length > 2) { core.forEach((c) => c.sets.pop()); return true; } return false; },
    () => trimSet('compound', 2),
    () => { if (core.length) { core = []; return true; } return false; },
    () => { const k = items.findLastIndex((i) => i.role !== 'main'); if (items.length > 3 && k >= 0) { items.splice(k, 1); return true; } return false; },
    () => trimSet('main', 2),
    () => { if (items.length > 2) { items.splice(items.findLastIndex((i) => i.role !== 'main'), 1); return true; } return false; },
  ];
  while (minutes() > budget + 2 && reducers.some((r) => r()));

  const typeLabel = SESSION_TYPES.find((t) => t.v === opts.type)?.label || 'Séance';
  const goalLabel = GOALS.find((g) => g.v === opts.goal)?.label || '';
  const all = [...items, ...core];
  return {
    name: `${typeLabel} généré`,
    kind: 'strength',
    notes: `Généré · ${goalLabel} · ~${minutes()} min.`,
    prep: budget <= 30 ? { text: 'Mobilité', min: 4 } : { text: 'Cardio léger 3 min + mobilité 5 min', min: 8 },
    stretch: { text: 'Étirements', min: budget <= 30 ? 2 : 5 },
    blocks: core.length ? { [CORE_BLOCK]: { format: 'rounds', rounds: core[0].sets.length, restSec: 30, intervalSec: 60, capMin: 12 } } : {},
    minutes: minutes(),
    items: all,
    workSets: all.reduce((a, i) => a + i.sets.filter((s) => !s.warmup).length, 0),
  };
}

function buildItem(ex, role, scheme, opts, alts) {
  const r = role === 'main' ? 'main' : role === 'iso' ? 'iso' : 'compound';
  const [sets, reps] = scheme[r];
  const load = ex.type === 'time' ? { weight: null, reason: '' } : suggestLoad(ex, reps);
  const work = Array.from({ length: sets }, () => ({ reps, weight: load.weight, warmup: false }));
  const warm = r === 'main' && opts.rampUp && ex.type === 'weight' ? rampUp(load.weight, ex.eq) : [];
  return {
    exerciseId: ex.id, name: ex.name, catalog: ex.catalog || null, block: 'Bloc A · Musculation', role: r, alts,
    note: load.reason, sets: [...warm, ...work], eq: ex.eq,
  };
}

/** Rough session length in minutes, used to respect the time budget. */
export function estimateMinutes(items, scheme = SCHEME.hypertrophy, duration = 60) {
  // Warm-up + stretching, shortened for short sessions (PDF: 8 + 5 min).
  let sec = (duration <= 30 ? 6 : duration <= 45 ? 10 : 13) * 60;
  for (const it of items) {
    sec += 60; // set-up / transition
    const rest = it.role === 'core' ? 0 : scheme[it.role]?.[2] ?? 60;
    for (const s of it.sets) sec += s.warmup ? 75 : it.role === 'core' ? 40 : 45 + rest;
  }
  const coreItems = items.filter((i) => i.role === 'core');
  if (coreItems.length) sec += coreItems[0].sets.length * 30;
  return Math.round(sec / 60);
}

/** Swap one generated item for the next alternative of the same pattern. */
export function swapItem(draft, index, opts) {
  const it = draft.items[index];
  const usedIds = new Set(draft.items.map((i) => i.exerciseId));
  const next = it.alts.find((id, k) => k > it.alts.indexOf(it.exerciseId) && !usedIds.has(id))
    ?? it.alts.find((id) => !usedIds.has(id));
  if (!next) return false;
  const pool = candidatePool();
  const ex = pool.find((c) => c.id === next);
  if (!ex) return false;
  if (it.role === 'core') {
    Object.assign(it, { exerciseId: ex.id, name: ex.name, catalog: ex.catalog || null });
    it.sets = it.sets.map(() => (ex.type === 'time' ? { time: 30, weight: null, warmup: false } : { reps: '15', weight: null, warmup: false }));
    return true;
  }
  const scheme = SCHEME[opts.goal] || SCHEME.hypertrophy;
  const fresh = buildItem(ex, it.role, scheme, opts, it.alts);
  const workCount = it.sets.filter((s) => !s.warmup).length;
  fresh.sets = [...fresh.sets.filter((s) => s.warmup), ...fresh.sets.filter((s) => !s.warmup).slice(0, workCount)];
  draft.items[index] = { ...fresh, block: it.block };
  return true;
}

