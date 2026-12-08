// Default exercise library + "Prime Physique" weekly program, transcribed from the PDF.
// Set fields: reps (target, may be a range "6-8"), weight (kg), warmup (= "MEC", mise en charge),
// time (seconds), distance (km), duration (minutes).

const EXERCISES = [
  // id, name, muscle, type, equipment, notes
  ['pullup', 'Tractions pronation', 'Dos', 'bodyweight', 'Barre fixe', 'PDC ou lestées (ceinture de lest)'],
  ['db-bench', 'Développé couché haltères', 'Pectoraux', 'weight', 'Haltères', ''],
  ['cable-fly-high', 'Écartés à la poulie haute', 'Pectoraux', 'weight', 'Poulie', ''],
  ['db-incline-press', 'Développé incliné haltères', 'Pectoraux', 'weight', 'Haltères', 'Banc P30'],
  ['db-shoulder-press', 'Développé militaire debout haltères', 'Épaules', 'weight', 'Haltères', 'TEP 18 kg ×2 · 8 reps'],
  ['db-lateral-raise', 'Élévations latérales haltères', 'Épaules', 'weight', 'Haltères', ''],
  ['db-overhead-triceps', 'Extension triceps haltère au-dessus de la tête (assis)', 'Triceps', 'weight', 'Haltère', 'Banc P60'],
  ['lying-leg-raise', 'Relevés de jambes allongés', 'Abdos', 'bodyweight', 'Tapis', ''],
  ['flutter-kicks', 'Ciseaux de jambes', 'Abdos', 'bodyweight', 'Tapis', ''],
  ['oblique-crunch-l', 'Crunch oblique jambes en L', 'Abdos', 'bodyweight', 'Tapis', ''],
  ['tuck-v-crunch', 'Crunch en V groupé', 'Abdos', 'bodyweight', 'Tapis', ''],
  ['incline-db-row', 'Rowing banc incliné haltères', 'Dos', 'weight', 'Haltères', 'Banc P30'],
  ['one-arm-db-row', 'Rowing unilatéral haltère', 'Dos', 'weight', 'Haltère', ''],
  ['db-pullover', 'Pull-over haltère', 'Dos', 'weight', 'Haltère', ''],
  ['incline-reverse-fly', 'Reverse fly incliné haltères', 'Épaules', 'weight', 'Haltères', 'Banc P30'],
  ['incline-db-curl', 'Curl incliné haltères', 'Biceps', 'weight', 'Haltères', 'Banc P30'],
  ['hammer-curl', 'Curl marteau', 'Biceps', 'weight', 'Haltères', 'Reps par bras'],
  ['hanging-leg-raise', 'Relevés de jambes suspendus', 'Abdos', 'bodyweight', 'Barre fixe', ''],
  ['russian-twist', 'Russian twist avec poids', 'Abdos', 'weight', 'Disque / haltère', ''],
  ['side-plank', 'Gainage latéral lesté G/D', 'Abdos', 'time', 'Disque', ''],
  ['plank', 'Gainage planche sur les coudes', 'Abdos', 'time', 'Tapis', ''],
  ['back-squat', 'Squat à la barre', 'Quadriceps', 'weight', 'Barre', 'Rack P17 · Ceinture · TEP 75 kg hors barre · 8 reps'],
  ['barbell-deadlift', 'Soulevé de terre (SDT) à la barre', 'Ischios', 'weight', 'Barre', 'Ceinture · TEP 55 kg hors barre · 8 reps'],
  ['leg-extension', 'Leg extension', 'Quadriceps', 'weight', 'Machine', 'Réglages P5S · P4B'],
  ['lying-leg-curl', 'Leg curl allongé', 'Ischios', 'weight', 'Machine', 'Réglages P1 · P4'],
  ['db-split-squat', 'Split squat haltères', 'Quadriceps', 'weight', 'Haltères', 'TEP 15 kg ×2 · 8 reps · reps par jambe'],
  ['seated-calf-raise', 'Extension mollets assis', 'Mollets', 'weight', 'Machine', ''],
  ['clean-and-press', 'Clean and press', 'Full body', 'weight', 'Barre', 'Ceinture'],
  ['dips', 'Dips', 'Triceps', 'bodyweight', 'Barres parallèles', 'Lestés · P13'],
  ['upright-row', 'Rowing debout à la barre', 'Épaules', 'weight', 'Barre', 'Ceinture'],
  ['barbell-bench', 'Développé couché barre', 'Pectoraux', 'weight', 'Barre', 'Banc P8 · TEP 55 kg hors barre · 8 reps'],
  ['barbell-curl', 'Curl à la barre', 'Biceps', 'weight', 'Barre', 'Ceinture'],
  ['push-up', 'Pompes', 'Pectoraux', 'bodyweight', 'Poids du corps', ''],
  ['mountain-climber', 'Mountain climber', 'Cardio', 'time', 'Poids du corps', ''],
  ['rower', 'Rameur', 'Cardio', 'cardio', 'Rameur', '150 m = 0,15 km'],
  ['treadmill-walk', 'Marche sur tapis', 'Cardio', 'cardio', 'Tapis', ''],
  ['run', 'Course à pied', 'Cardio', 'cardio', '', ''],
  ['interval-run', 'Course fractionnée', 'Cardio', 'cardio', '', ''],
  ['swim', 'Natation', 'Cardio', 'cardio', 'Piscine', ''],
  ['group-class', 'Cours collectif', 'Cardio', 'cardio', '', ''],
];

// --- tiny builders ---
const W = (reps, weight = null) => ({ reps: String(reps), weight, warmup: true });
const S = (reps, weight = null) => ({ reps: String(reps), weight, warmup: false });
const n = (count, set) => Array.from({ length: count }, () => ({ ...set }));
const T = (time, weight = null) => ({ time, weight, warmup: false });
const C = (distance, duration) => ({ distance, duration, warmup: false });

let itemSeq = 0;
const item = (exerciseId, block, sets, note = '') => ({ id: `it-${++itemSeq}`, exerciseId, block, sets, note });

const WARMUP_NOTE = 'Échauffement : cardio léger 3 min + mobilité 5 min. Étirements 5 min en fin de séance.';
const CORE_A = 'Bloc B · Circuit core (4 tours, 30 s récup)';

const coreFloor = () => [
  item('lying-leg-raise', CORE_A, n(4, S(15))),
  item('flutter-kicks', CORE_A, n(4, S(15))),
  item('oblique-crunch-l', CORE_A, n(4, S(15))),
  item('tuck-v-crunch', CORE_A, n(4, S(15))),
];

function templates() {
  const A = 'Bloc A · Musculation';
  return [
    {
      id: 'tpl-push', name: 'Push', day: 1, time: '06:00', kind: 'strength', notes: WARMUP_NOTE,
      items: [
        item('pullup', A, n(2, W('6-8'))),
        item('db-bench', A, [W(10, 30), W(5, 40), W(2, 44), S('6-8', 48), S('6-8', 46)]),
        item('cable-fly-high', A, n(3, S('12-15', 12.5))),
        item('db-incline-press', A, n(2, S('6-8', 36))),
        item('db-shoulder-press', A, n(2, S('6-8', 18))),
        item('db-lateral-raise', A, n(3, S('12-15', 10))),
        item('db-overhead-triceps', A, n(3, S('10-12', 20))),
        ...coreFloor(),
      ],
    },
    {
      id: 'tpl-class-mon', name: 'Cours collectif', day: 1, time: '19:00', kind: 'class', notes: '19 h ou 20 h',
      items: [item('group-class', '', [C(null, 45)])],
    },
    {
      id: 'tpl-swim', name: 'Natation (Jean Zay)', day: 2, time: '18:00', kind: 'swim', notes: '',
      items: [item('swim', '', [C(null, 60)])],
    },
    {
      id: 'tpl-pull', name: 'Pull', day: 3, time: '06:00', kind: 'strength', notes: WARMUP_NOTE,
      items: [
        item('pullup', A, [W(4), W(4), S('4-6', 10), S('4-6', 10)]),
        item('incline-db-row', A, n(3, S('6-8', 20))),
        item('one-arm-db-row', A, n(2, S('6-8', 24))),
        item('db-pullover', A, n(2, S('6-8', 24))),
        item('incline-reverse-fly', A, n(3, S('12-15', 6))),
        item('incline-db-curl', A, n(2, S('10-12', 14))),
        item('hammer-curl', A, n(2, S('8-10', 22))),
        item('hanging-leg-raise', CORE_A, n(4, S(10))),
        item('russian-twist', CORE_A, n(4, S(10, 8))),
        item('side-plank', CORE_A, n(4, T(30, 6))),
        item('plank', CORE_A, n(4, T(30))),
      ],
    },
    {
      id: 'tpl-coaching', name: 'Coaching cours co', day: 3, time: '18:00', kind: 'coaching',
      notes: 'Une semaine sur deux (alterne avec le fractionné).',
      items: [item('group-class', '', [C(null, 60)])],
    },
    {
      id: 'tpl-intervals', name: 'Run fractionné', day: 3, time: '18:00', kind: 'run',
      notes: 'Une semaine sur deux. Échauffement 10 min EF (6:00–6:30/km) · 5 × (1 min rapide 5:30/km + 1 min récup 7–8 min/km) · Retour au calme 5 min EF.',
      items: [item('interval-run', '', [C(null, 25)])],
    },
    {
      id: 'tpl-legs', name: 'Legs', day: 5, time: '09:00', kind: 'strength', notes: WARMUP_NOTE,
      items: [
        item('back-squat', A, [W(8, 40), W('6-8', 60), S('6-8', 75), S('6-8', 60)]),
        item('barbell-deadlift', A, n(3, S('6-8', 60))),
        item('leg-extension', A, n(3, S('12-15', 42.5))),
        item('lying-leg-curl', A, n(3, S('10-12', 40))),
        item('db-split-squat', A, n(2, S(8, 15))),
        item('seated-calf-raise', A, n(3, S('12-15', 35))),
        ...coreFloor(),
      ],
    },
    {
      id: 'tpl-run-fri', name: 'Run EF', day: 5, time: '17:30', kind: 'run',
      notes: 'Endurance fondamentale · max 140 BPM.',
      items: [item('run', '', [C(2, null)])],
    },
    {
      id: 'tpl-upper', name: 'Upper Conditioning', day: 6, time: '09:00', kind: 'strength', notes: WARMUP_NOTE,
      items: [
        item('pullup', 'Bloc A · Circuit upper power (2 tours)', n(2, S(10))),
        item('clean-and-press', 'Bloc A · Circuit upper power (2 tours)', n(2, S(6, 25))),
        item('dips', 'Bloc A · Circuit upper power (2 tours)', n(2, S(8, 10))),
        item('upright-row', 'Bloc A · Circuit upper power (2 tours)', n(2, S(8, 25))),
        item('barbell-bench', 'Bloc force · DC barre', [W(8, 40), W(8, 50), W(8, 60), S(8, 70), S(8, 60)]),
        item('db-lateral-raise', 'Bloc B · Circuit upper hypertrophy (3 tours)', n(3, S(12, 10))),
        item('barbell-curl', 'Bloc B · Circuit upper hypertrophy (3 tours)', n(3, S(8, 20))),
        item('push-up', 'Bloc C · Conditioning EMOM (4 tours, 1 min récup)', n(4, S(15))),
        item('plank', 'Bloc C · Conditioning EMOM (4 tours, 1 min récup)', n(4, T(30))),
        item('mountain-climber', 'Bloc C · Conditioning EMOM (4 tours, 1 min récup)', n(4, T(30))),
        item('rower', 'Bloc C · Conditioning EMOM (4 tours, 1 min récup)', n(4, C(0.15, null))),
        item('treadmill-walk', 'Retour au calme', [C(1.75, 15)], '7 km/h'),
      ],
    },
    {
      id: 'tpl-run-sun', name: 'Run EF', day: 7, time: '18:00', kind: 'run',
      notes: 'Endurance fondamentale · max 140 BPM.',
      items: [item('run', '', [C(8.5, null)])],
    },
  ];
}

/** Fresh deep copies every call, so each profile gets its own objects. */
export function buildExerciseLibrary() {
  return EXERCISES.map(([id, name, muscle, type, equipment, notes]) => ({ id, name, muscle, type, equipment, notes }));
}

export function buildPrimePhysique() {
  return { exercises: buildExerciseLibrary(), templates: templates() };
}
