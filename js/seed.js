// Default exercise library + "Prime Physique" weekly program, transcribed from the PDF.
// Set fields: reps (target, may be a range "6-8"), weight (kg), warmup (E = échauffement, wu: 'E'; MEC = montée en charge),
// time (seconds), distance (km), duration (minutes).
// Weights: dumbbells = per dumbbell; barbells = total plates, bar excluded.
// "P…" = setting of the bench (incline), seat or bar height.

const EXERCISES = [
  // id, name, muscle, type, equipment, notes
  ['pullup', 'Tractions pronation', 'Dos', 'bodyweight', 'Barre fixe', 'PDC ou lestées (ceinture de lest)'],
  ['db-bench', 'Développé couché haltères', 'Pectoraux', 'weight', 'Haltères', ''],
  ['cable-fly-high', 'Écartés à la poulie haute', 'Pectoraux', 'weight', 'Poulie', ''],
  ['db-incline-press', 'Développé incliné haltères', 'Pectoraux', 'weight', 'Haltères', 'Banc P30'],
  ['db-shoulder-press', 'Développé militaire debout haltères', 'Épaules', 'weight', 'Haltères', 'Debout · TEP 18 kg ×2 · 8 reps'],
  ['db-lateral-raise', 'Élévations latérales haltères', 'Épaules', 'weight', 'Haltères', ''],
  ['db-overhead-triceps', 'Extension triceps haltère au-dessus de la tête (assis)', 'Triceps', 'weight', 'Haltère', 'Assis · banc P60'],
  ['lying-leg-raise', 'Relevés de jambes allongés', 'Abdos', 'bodyweight', 'Tapis', ''],
  ['flutter-kicks', 'Ciseaux de jambes', 'Abdos', 'bodyweight', 'Tapis', ''],
  ['oblique-crunch-l', 'Crunch oblique jambes en L', 'Abdos', 'bodyweight', 'Tapis', ''],
  ['tuck-v-crunch', 'Crunch en V groupé', 'Abdos', 'bodyweight', 'Tapis', ''],
  ['incline-db-row', 'Rowing banc incliné haltères', 'Dos', 'weight', 'Haltères', 'Banc P30'],
  ['one-arm-db-row', 'Rowing unilatéral haltère', 'Dos', 'weight', 'Haltère', ''],
  ['db-pullover', 'Pull-over haltère', 'Dos', 'weight', 'Haltère', ''],
  ['incline-reverse-fly', 'Reverse fly incliné haltères', 'Épaules', 'weight', 'Haltères', 'Banc P15'],
  ['incline-db-curl', 'Curl incliné haltères', 'Biceps', 'weight', 'Haltères', 'Banc P30'],
  ['hammer-curl', 'Curl marteau', 'Biceps', 'weight', 'Haltères', 'Reps par bras'],
  ['hanging-leg-raise', 'Relevés de jambes suspendus', 'Abdos', 'bodyweight', 'Barre fixe', ''],
  ['cable-crunch', 'Crunch à la poulie', 'Abdos', 'weight', 'Poulie', ''],
  ['oblique-bench', 'Flexions obliques au banc à lombaires', 'Abdos', 'bodyweight', 'Banc à lombaires', ''],
  ['russian-twist', 'Russian twist avec poids', 'Abdos', 'weight', 'Disque / haltère', ''],
  ['side-plank', 'Gainage latéral lesté', 'Abdos', 'time', 'Disque', ''],
  ['dead-bug', 'Dead bug', 'Abdos', 'bodyweight', 'Tapis', ''],
  ['plank', 'Gainage planche sur les coudes', 'Abdos', 'time', 'Tapis', ''],
  ['back-squat', 'Squat à la barre', 'Quadriceps', 'weight', 'Barre', 'Rack P17 (hauteur barre) · Ceinture · TEP 75 kg hors barre · 8 reps'],
  ['barbell-deadlift', 'Soulevé de terre (SDT) à la barre', 'Ischios', 'weight', 'Barre', 'Ceinture · TEP 55 kg hors barre · 8 reps'],
  ['leg-extension', 'Leg extension', 'Quadriceps', 'weight', 'Machine', 'Réglages P5S · P4B'],
  ['lying-leg-curl', 'Leg curl allongé', 'Ischios', 'weight', 'Machine', 'Réglages P1 · P4'],
  ['db-split-squat', 'Split squat haltères', 'Quadriceps', 'weight', 'Haltères', 'TEP 15 kg ×2 · 8 reps · reps par jambe'],
  ['seated-calf-raise', 'Extension mollets assis', 'Mollets', 'weight', 'Machine', ''],
  ['clean-and-press', 'Clean and press', 'Full body', 'weight', 'Barre', 'Ceinture'],
  ['push-press', 'Push press', 'Épaules', 'weight', 'Barre', 'Ceinture'],
  ['dips', 'Dips', 'Triceps', 'bodyweight', 'Barres parallèles', 'Lestés · hauteur P13'],
  ['upright-row', 'Rowing debout à la barre', 'Épaules', 'weight', 'Barre', 'Ceinture'],
  ['barbell-bench', 'Développé couché barre', 'Pectoraux', 'weight', 'Barre', 'Banc P8 (hauteur barre) · TEP 55 kg hors barre · 8 reps'],
  ['barbell-curl', 'Curl à la barre', 'Biceps', 'weight', 'Barre', 'Ceinture'],
  ['push-up', 'Pompes', 'Pectoraux', 'bodyweight', 'Poids du corps', ''],
  ['wallball', 'Wall ball', 'Full body', 'weight', 'Médecine-ball', ''],
  ['box-jump', 'Box jump', 'Quadriceps', 'bodyweight', 'Box', ''],
  ['mountain-climber', 'Mountain climber', 'Cardio', 'time', 'Poids du corps', ''],
  ['rower', 'Rameur', 'Cardio', 'cardio', 'Rameur', '150 m = 0,15 km'],
  ['treadmill-walk', 'Marche sur tapis', 'Cardio', 'cardio', 'Tapis', ''],
  ['run', 'Course à pied', 'Cardio', 'cardio', '', ''],
  ['interval-run', 'Course fractionnée', 'Cardio', 'cardio', '', ''],
  ['swim', 'Natation', 'Cardio', 'cardio', 'Piscine', ''],
  ['group-class', 'Cours collectif', 'Cardio', 'cardio', '', ''],
];

// --- tiny builders ---
const E = (reps, weight = null) => ({ reps: String(reps), weight, warmup: true, wu: 'E' });
const W = (reps, weight = null) => ({ reps: String(reps), weight, warmup: true });
const S = (reps, weight = null) => ({ reps: String(reps), weight, warmup: false });
const n = (count, set) => Array.from({ length: count }, () => ({ ...set }));
const T = (time, weight = null) => ({ time, weight, warmup: false });
const C = (distance, duration) => ({ distance, duration, warmup: false });

let itemSeq = 0;
/** `rest` (s): in a circuit, rest after this exercise (the last one's is the block's end-of-round rest). */
const item = (exerciseId, block, sets, note = '', rest = undefined) =>
  ({ id: `it-${++itemSeq}`, exerciseId, block, sets, note, ...(rest != null ? { rest } : {}) });

/** Steps shown in the live workout before / after the exercises. */
const PREP = { text: 'Cardio léger 3 min + mobilité 5 min', min: 8 };
const STRETCH = { text: 'Étirements', min: 5 };

const A = 'Bloc A · Musculation';
const CORE = 'Bloc B · Circuit core';
/** Circuit "par tours": each exercise has its own rest (item.rest), restSec = rest at the end of the round. */
const tours = (rounds, restSec) => ({ format: 'rounds', rounds, restSec, intervalSec: 60, capMin: 12 });

/** Program revision: bump it to replace the seeded templates of existing profiles (see store.migrate). */
export const PROGRAM_REV = 5;
/** Ids of every template ever seeded, so old ones can be swapped for the new program. */
export const SEED_TEMPLATE_IDS = ['tpl-push', 'tpl-class-mon', 'tpl-swim', 'tpl-pull', 'tpl-coaching', 'tpl-intervals',
  'tpl-legs', 'tpl-run-fri', 'tpl-run-thu', 'tpl-upper', 'tpl-run-sun', 'tpl-run-wed'];

function templates() {
  const UP = 'Bloc A · Circuit upper power';
  const TECH = 'Bloc technique · DC barre';
  const HYP = 'Bloc B · Circuit upper hypertrophy';
  const COND = 'Bloc C · Circuit conditioning';
  const LCOND = 'Bloc B · Circuit conditioning';
  const ALT = 'Une semaine sur deux.';
  return [
    {
      id: 'tpl-push', name: 'Push', day: 1, time: '06:00', kind: 'strength', notes: '', prep: { ...PREP }, stretch: { ...STRETCH },
      blocks: { [CORE]: tours(3, 30) },
      items: [
        item('pullup', A, n(2, E(4)), 'PDC'),
        item('db-bench', A, [E(10, 30), W(5, 40), W(2, 44), S('6-8', 48), S('6-8', 46)]),
        item('cable-fly-high', A, n(3, S('12-15', 12.5))),
        item('db-incline-press', A, n(2, S('6-8', 36))),
        item('db-shoulder-press', A, n(2, S('6-8', 18))),
        item('db-lateral-raise', A, n(3, S('12-15', 10))),
        item('db-overhead-triceps', A, n(3, S('10-12', 20))),
        item('cable-crunch', CORE, n(3, S(10, 10)), '', 15),
        item('mountain-climber', CORE, n(3, T(30)), '', 15),
        item('side-plank', CORE, n(3, T(30, 6)), 'Gauche', 15),
        item('side-plank', CORE, n(3, T(30, 6)), 'Droite', 30),
      ],
    },
    {
      id: 'tpl-class-mon', name: 'Cours collectif', day: 1, time: '19:00', kind: 'class', notes: '',
      items: [item('group-class', '', [C(null, 45)])],
    },
    {
      id: 'tpl-pull', name: 'Pull', day: 2, time: '06:00', kind: 'strength', notes: '', prep: { ...PREP }, stretch: { ...STRETCH },
      blocks: { [CORE]: tours(3, 30) },
      items: [
        item('pullup', A, [E(4), E(4), S('4-6', 10), S('4-6', 10)], 'Lestées'),
        item('incline-db-row', A, n(3, S('6-8', 22))),
        item('one-arm-db-row', A, n(2, S('6-8', 26))),
        item('db-pullover', A, n(2, S('6-8', 26))),
        item('incline-reverse-fly', A, n(3, S('12-15', 7))),
        item('incline-db-curl', A, n(2, S('10-12', 16))),
        item('hammer-curl', A, n(2, S('8-10', 22))),
        item('hanging-leg-raise', CORE, n(3, S(10)), '', 15),
        item('dead-bug', CORE, n(3, S(10)), '', 15),
        item('plank', CORE, n(3, T(60)), '', 30),
      ],
    },
    {
      id: 'tpl-run-wed', name: 'Run EF', day: 3, time: '06:30', kind: 'run',
      notes: 'Endurance fondamentale · max 140 BPM.',
      items: [item('run', '', [C(8.5, null)])],
    },
    {
      id: 'tpl-swim', name: 'Natation', day: 3, time: '18:00', kind: 'swim', notes: `${ALT} Alterne avec le coaching.`,
      items: [item('swim', '', [C(null, 40)])],
    },
    {
      id: 'tpl-coaching', name: 'Coaching cours co', day: 3, time: '18:00', kind: 'coaching', notes: `${ALT} Alterne avec la natation.`,
      items: [item('group-class', '', [C(null, 60)])],
    },
    {
      id: 'tpl-upper', name: 'Upper Conditioning', day: 5, time: '06:00', kind: 'strength', notes: '', prep: { ...PREP }, stretch: { ...STRETCH },
      blocks: { [UP]: tours(2, 180), [HYP]: tours(3, 120), [COND]: tours(3, 30) },
      items: [
        item('pullup', '', n(2, E(4)), 'PDC'),
        item('pullup', UP, n(2, S(8)), 'PDC', 30),
        item('dips', UP, n(2, S(8, 10)), '', 30),
        item('upright-row', UP, n(2, S(8, 25)), '', 30),
        item('push-press', UP, n(2, S(6, 25)), '', 180),
        item('barbell-bench', TECH, [E(8, 40), W(8, 50), S('8-10', 60), S('8-10', 60)]),
        item('db-lateral-raise', HYP, n(3, S(8, 10)), '', 30),
        item('barbell-curl', HYP, n(3, S(8, 20)), '', 120),
        item('hanging-leg-raise', COND, n(3, S(10)), '', 15),
        item('push-up', COND, n(3, S(10)), '', 15),
        item('side-plank', COND, n(3, T(30, 6)), 'Gauche', 15),
        item('side-plank', COND, n(3, T(30, 6)), 'Droite', 30),
      ],
    },
    {
      id: 'tpl-legs', name: 'Lower Conditioning', day: 6, time: '09:00', kind: 'strength', notes: '', prep: { ...PREP }, stretch: { ...STRETCH },
      blocks: { [LCOND]: { format: 'emom', rounds: 5, restSec: 0, intervalSec: 60, capMin: 20 } },
      items: [
        item('back-squat', A, [E(8, 40), W(8, 60), S('6-8', 75), S('6-8', 60)]),
        item('barbell-deadlift', A, n(3, S('6-8', 60))),
        item('leg-extension', A, n(3, S('12-15', 45))),
        item('lying-leg-curl', A, n(3, S('10-12', 40))),
        item('db-split-squat', A, n(2, S(8, 15))),
        item('seated-calf-raise', A, n(3, S('12-15', 35))),
        item('wallball', LCOND, n(5, S(15, 9))),
        item('box-jump', LCOND, n(5, S(6))),
        item('plank', LCOND, n(5, T(60))),
        item('rower', LCOND, n(5, C(0.15, null))),
        item('treadmill-walk', 'Retour au calme', [C(1.75, 15)], '7 km/h'),
      ],
    },
  ];
}

/** Fresh deep copies every call, so each profile gets its own objects. */
export function buildExerciseLibrary() {
  return EXERCISES.map(([id, name, muscle, type, equipment, notes]) => ({ id, name, muscle, type, equipment, notes }));
}

export function buildPrimePhysique() {
  return { exercises: buildExerciseLibrary(), templates: templates(), programRev: PROGRAM_REV };
}

/** Old seeded notes that changed with the new program (only replaced if the user kept them). */
const OLD_NOTES = {
  'incline-reverse-fly': 'Banc P30',
  'db-overhead-triceps': 'Banc P60',
  'db-shoulder-press': 'TEP 18 kg ×2 · 8 reps',
  'back-squat': 'Rack P17 · Ceinture · TEP 75 kg hors barre · 8 reps',
  dips: 'Lestés · P13',
  'barbell-bench': 'Banc P8 · TEP 55 kg hors barre · 8 reps',
};

/** Old seeded names that changed with the new program (only replaced if the user kept them). */
const OLD_NAMES = { 'side-plank': 'Gainage latéral lesté G/D' };

/**
 * Swaps the seeded templates of a profile for the current program (history untouched).
 * Templates the user created or generated are kept. Returns true if something changed.
 */
export function upgradeSeedProgram(pd) {
  if ((pd.programRev || 1) >= PROGRAM_REV) return false;
  pd.programRev = PROGRAM_REV;
  if (!pd.templates?.some((t) => SEED_TEMPLATE_IDS.includes(t.id))) return true;
  const fresh = templates();
  const used = new Set(fresh.flatMap((t) => t.items.map((i) => i.exerciseId)));
  for (const ex of buildExerciseLibrary()) {
    const mine = pd.exercises.find((e) => e.id === ex.id);
    if (!mine) {
      // The new program needs it: bring it back even if it had been removed.
      if (!used.has(ex.id)) continue;
      pd.exercises.push(ex);
      pd.removedExerciseIds = (pd.removedExerciseIds || []).filter((id) => id !== ex.id);
    } else {
      if (OLD_NOTES[ex.id] != null && mine.notes === OLD_NOTES[ex.id]) mine.notes = ex.notes;
      if (OLD_NAMES[ex.id] === mine.name) mine.name = ex.name;
    }
  }
  pd.templates = [...fresh, ...pd.templates.filter((t) => !SEED_TEMPLATE_IDS.includes(t.id))];
  return true;
}

/** "Bilan hebdomadaire" page of the PDF: past measures, and the 24/12 line as the goal. Neck for the body-fat estimate. */
const BILAN = {
  metrics: [
    { date: '2026-10-07', weight: 90.5, waist: 88 },
    { date: '2026-11-05', weight: 89.6, waist: 87 },
    { date: '2026-12-03', weight: 91.75, waist: 87 },
  ],
  goals: { weight: 88, waist: 85, date: '2026-12-24' },
  neckCm: 41,
};

/**
 * One-shot import of the PDF measures into the profile that follows the Prime Physique program.
 * Dates already measured are left alone. Returns true if something changed.
 */
export function importPdfBilan(pd, settings) {
  if (pd.bilanImported) return false;
  pd.bilanImported = true;
  if (!pd.templates?.some((t) => SEED_TEMPLATE_IDS.includes(t.id))) return true;
  pd.metrics ??= [];
  for (const m of BILAN.metrics) {
    if (!pd.metrics.some((x) => x.date === m.date)) pd.metrics.push({ id: `bilan-${m.date}`, ...m });
  }
  pd.goals = { ...(pd.goals || {}), ...BILAN.goals };
  if (settings && settings.neckCm == null) settings.neckCm = BILAN.neckCm;
  return true;
}
