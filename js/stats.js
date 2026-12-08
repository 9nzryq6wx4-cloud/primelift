// Derived numbers: per-exercise stats, history, records, progression hints.
import { data, exById } from './store.js';
import { fmtNum, fmtPace } from './ui.js';

/** "6-8" → [6, 8], "10" → [10, 10], otherwise null. */
export function parseRange(r) {
  if (r == null || r === '') return null;
  const m = String(r).match(/(\d+)\s*[-–à]\s*(\d+)/);
  if (m) return [+m[1], +m[2]];
  const v = parseInt(r, 10);
  return Number.isNaN(v) ? null : [v, v];
}

/** Epley estimated one-rep max. */
export const epley = (w, r) => (w > 0 && r > 0 ? (r === 1 ? w : w * (1 + r / 30)) : 0);

export function entryStats(entry) {
  const work = entry.sets.filter((s) => !s.warmup);
  const sets = work.length ? work : entry.sets;
  const max = (f) => sets.reduce((m, s) => Math.max(m, f(s) || 0), 0);
  const sum = (f) => sets.reduce((a, s) => a + (f(s) || 0), 0);
  const distance = sum((s) => s.distance);
  const duration = sum((s) => s.duration);
  return {
    maxWeight: max((s) => s.weight),
    bestE1rm: max((s) => epley(s.weight, s.reps)),
    volume: sum((s) => (s.weight || 0) * (s.reps || 0)),
    totalReps: sum((s) => s.reps),
    maxReps: max((s) => s.reps),
    maxTime: max((s) => s.time),
    distance,
    duration,
    pace: distance > 0 && duration > 0 ? duration / distance : null,
    workSets: work.length,
  };
}

export function sessionStats(s) {
  let sets = 0;
  let volume = 0;
  for (const e of s.entries) {
    for (const x of e.sets) {
      if (x.warmup) continue;
      sets++;
      volume += (x.weight || 0) * (x.reps || 0);
    }
  }
  return { sets, volume, exercises: s.entries.length };
}

/** Chronological list of every session containing the exercise. */
export function exerciseHistory(exId) {
  return data().sessions
    .filter((s) => s.entries.some((e) => e.exerciseId === exId))
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((s) => {
      const entry = s.entries.find((e) => e.exerciseId === exId);
      return { session: s, date: s.date, entry, stats: entryStats(entry) };
    });
}

export function lastEntry(exId, excludeSessionId = null) {
  const h = exerciseHistory(exId).filter((x) => x.session.id !== excludeSessionId);
  return h.length ? h[h.length - 1].entry : null;
}

/** Metrics offered on the progress chart, per exercise type. First one is the headline. */
export const METRICS = {
  weight: [
    { key: 'maxWeight', label: 'Charge max', unit: 'kg' },
    { key: 'bestE1rm', label: '1RM estimé', unit: 'kg' },
    { key: 'volume', label: 'Volume', unit: 'kg', decimals: 0 },
  ],
  bodyweight: [
    { key: 'maxReps', label: 'Reps max', unit: 'reps', decimals: 0 },
    { key: 'maxWeight', label: 'Lest max', unit: 'kg' },
    { key: 'totalReps', label: 'Reps totales', unit: 'reps', decimals: 0 },
  ],
  time: [
    { key: 'maxTime', label: 'Durée max', unit: 's', decimals: 0 },
    { key: 'maxWeight', label: 'Lest max', unit: 'kg' },
  ],
  cardio: [
    { key: 'distance', label: 'Distance', unit: 'km' },
    { key: 'duration', label: 'Durée', unit: 'min', decimals: 0 },
    { key: 'pace', label: 'Allure', unit: 'min/km', lowerIsBetter: true, format: (v) => `${fmtPace(v)} /km` },
  ],
};

export const formatMetric = (m, v) =>
  v == null || v === 0 ? '–' : m.format ? m.format(v) : `${fmtNum(v, m.decimals ?? 1)} ${m.unit}`;

/** Compact set label, e.g. "48 × 8", "+10 × 6", "30 s", "8,5 km · 52 min". */
export function formatSet(s, type = 'weight') {
  switch (type) {
    case 'cardio':
      return [s.distance != null && `${fmtNum(s.distance)} km`, s.duration != null && `${fmtNum(s.duration)} min`]
        .filter(Boolean).join(' · ') || '–';
    case 'time':
      return `${s.time ?? '–'} s${s.weight ? ` +${fmtNum(s.weight)}` : ''}`;
    case 'bodyweight':
      return s.weight ? `+${fmtNum(s.weight)} × ${s.reps ?? '–'}` : `${s.reps ?? '–'} reps`;
    default:
      return `${fmtNum(s.weight)} × ${s.reps ?? '–'}`;
  }
}

/**
 * "PROG OK" from the PDF: last time, every working set reached the top of the
 * rep range at (at least) the target load → time to add weight.
 */
export function readyToProgress(item) {
  const last = lastEntry(item.exerciseId);
  if (!last) return false;
  const targets = item.sets.filter((s) => !s.warmup);
  const done = last.sets.filter((s) => !s.warmup);
  if (!targets.length || done.length < targets.length) return false;
  return targets.every((t, i) => {
    const r = parseRange(t.reps);
    if (!r || r[0] === r[1]) return false;
    return (done[i].reps || 0) >= r[1] && (done[i].weight || 0) >= (t.weight || 0);
  });
}

const RECORD_KEY = { weight: 'bestE1rm', bodyweight: 'maxReps', time: 'maxTime', cardio: 'distance' };

/** Exercise ids for which this session beat every earlier session. */
export function recordsInSession(session) {
  const out = new Set();
  for (const e of session.entries) {
    const key = RECORD_KEY[exById(e.exerciseId)?.type ?? 'weight'];
    const prev = exerciseHistory(e.exerciseId).filter((h) => h.date < session.date);
    if (!prev.length) continue;
    const best = Math.max(...prev.map((h) => h.stats[key] || 0));
    if ((entryStats(e)[key] || 0) > best) out.add(e.exerciseId);
  }
  return out;
}

export function startOfWeek(d = new Date()) {
  const s = new Date(d);
  s.setHours(0, 0, 0, 0);
  s.setDate(s.getDate() - ((s.getDay() + 6) % 7));
  return s;
}

/** US Navy body-fat estimate (cm). Returns null when inputs are missing. */
export function navyBodyFat({ sex, heightCm, neckCm, hipCm }, waistCm) {
  if (!heightCm || !neckCm || !waistCm) return null;
  const log = Math.log10;
  if (sex === 'm' && waistCm > neckCm) {
    return 495 / (1.0324 - 0.19077 * log(waistCm - neckCm) + 0.15456 * log(heightCm)) - 450;
  }
  if (sex === 'f' && hipCm && waistCm + hipCm > neckCm) {
    return 495 / (1.29579 - 0.35004 * log(waistCm + hipCm - neckCm) + 0.221 * log(heightCm)) - 450;
  }
  return null;
}
