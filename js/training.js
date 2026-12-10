// Training rules shared by the program editor and the live workout:
// blocks (classic vs circuit), circuit formats, rest times, set counts.
import { CATALOG } from './generator.js';
import { exById, settings } from './store.js';

// ---------- Blocks & circuits ----------

/** Circuit formats. A block without config is a classic block (sets, then rest). */
export const FORMATS = {
  rounds: { label: 'Tours', hint: 'Enchaîne les exercices, puis récupère entre les tours.' },
  emom: { label: 'EMOM', hint: 'Un exercice par intervalle (1 min par défaut). Le chrono passe à l’exercice suivant tout seul.' },
  amrap: { label: 'AMRAP', hint: 'Le plus de tours possible dans le temps imparti.' },
  fortime: { label: 'Chrono', hint: 'Tous les tours le plus vite possible (for time) : le chrono enregistre ton temps.' },
};

export const defaultCircuit = (rounds = 3) => ({ format: 'rounds', rounds, restSec: 30, intervalSec: 60, capMin: 12 });

/** Circuit config of a block, or null for a classic block. `owner` = template, workout or session. */
export const blockCfg = (owner, name) => (name && owner?.blocks?.[name]) || null;

/** Contiguous runs of items sharing the same block name: [{ name, items: [{ it, idx }] }]. */
export function groupBlocks(items) {
  const out = [];
  items.forEach((it, idx) => {
    const last = out.at(-1);
    if (last && last.name === (it.block || '')) last.items.push({ it, idx });
    else out.push({ name: it.block || '', items: [{ it, idx }] });
  });
  return out;
}

/** "4 tours · 30 s récup", "EMOM 4 tours · 1 min / exercice · 1 min récup"… */
export function circuitLabel(cfg, count = null) {
  const r = `${cfg.rounds} tour${cfg.rounds > 1 ? 's' : ''}`;
  const rest = cfg.restSec ? `${fmtSec(cfg.restSec)} récup` : 'sans récup';
  switch (cfg.format) {
    case 'emom': return `EMOM ${r} · ${fmtSec(cfg.intervalSec || 60)} / exercice · ${rest}`;
    case 'amrap': return `AMRAP ${cfg.capMin || 12} min · max de tours`;
    case 'fortime': return `Chrono · ${r} · ${rest}`;
    default: return `${r}${count ? ` × ${count} exercices` : ''} · ${rest} entre les tours`;
  }
}

const fmtSec = (s) => (s < 60 ? `${s} s` : s % 60 ? `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')}` : `${s / 60} min`);

/** EMOM stations of a block, in order: exercises then the rest slot. */
export function emomStations(entries, cfg) {
  const st = entries.map((e) => ({ entry: e, sec: cfg.intervalSec || 60 }));
  if (cfg.restSec) st.push({ entry: null, sec: cfg.restSec });
  return st;
}

/** Totals for the PDF recap: every set, and sets without warm-ups (MEC). */
export function setTotals(items) {
  let all = 0;
  let work = 0;
  for (const it of items) {
    all += it.sets.length;
    work += it.sets.filter((s) => !s.warmup).length;
  }
  return { all, work };
}

// ---------- Rest times ----------

export const REST_CATS = {
  heavy: { label: 'Gros exercice', key: 'restHeavy', def: 180 },
  warm: { label: 'Gros exercice · MEC', key: 'restWarm', def: 120 },
  iso: { label: 'Isolation', key: 'restIso', def: 90 },
  light: { label: 'Poids du corps, gainage, circuit', key: 'restLight', def: 30 },
};

/** Big multi-joint lifts of the Prime Physique program (3 min rest). */
const HEAVY = new Set(['pullup', 'db-bench', 'db-incline-press', 'db-shoulder-press', 'incline-db-row', 'one-arm-db-row',
  'back-squat', 'barbell-deadlift', 'db-split-squat', 'barbell-bench', 'clean-and-press', 'dips']);

/** Categories an exercise can be given (the MEC one is derived from "Gros exercice"). */
export const EXERCISE_REST_CATS = Object.fromEntries(Object.entries(REST_CATS).filter(([k]) => k !== 'warm'));

/** Rest category for a set: the exercise's own setting, otherwise guessed. Warm-ups (MEC) of big lifts rest less. */
export function restCategory(exerciseId, set = {}) {
  const ex = exById(exerciseId);
  const cat = ex?.rest && EXERCISE_REST_CATS[ex.rest] ? ex.rest : guessRest(exerciseId, ex?.type || 'weight', set);
  return cat === 'heavy' && set.warmup ? 'warm' : cat;
}

/** Category picked automatically: big lifts 3 min (2 min in MEC), other loaded exercises 1 min 30, the rest 30 s. */
export function guessRest(exerciseId, type, set = {}) {
  const role = CATALOG.find((c) => c.id === exerciseId)?.role;
  const big = HEAVY.has(exerciseId) || role === 'main' || role === 'compound';
  if (type === 'bodyweight') return big && (set.weight || set.warmup) ? 'heavy' : 'light'; // tractions/dips lestées ou en MEC = gros exo
  if (type !== 'weight') return 'light';
  return big ? 'heavy' : 'iso';
}

export const restSeconds = (cat) => {
  const c = REST_CATS[cat] || REST_CATS.iso;
  return Number(settings()[c.key]) || c.def;
};

// ---------- Units ----------

/** Item 8 of the feedback: dumbbells are per dumbbell, barbells are total plates without the bar. */
export function loadHint(exerciseId) {
  const ex = exById(exerciseId);
  if (!ex || ex.type !== 'weight') return '';
  const eq = `${ex.equipment} ${ex.name}`.toLowerCase();
  if (/halt[eè]re/.test(eq)) return 'kg par haltère';
  if (/barre/.test(eq) && !/barre fixe/.test(eq)) return 'kg hors barre';
  return '';
}
