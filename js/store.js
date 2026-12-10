// Local persistence (localStorage). Several profiles can live on one device,
// each with its own exercises, program, sessions and body metrics.
import { buildExerciseLibrary, buildPrimePhysique, importPdfBilan, PROGRAM_REV, upgradeSeedProgram } from './seed.js';
import { norm } from './ui.js';

const KEY = 'primelift.v1';
export const APP_ID = 'PrimeLift';

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const clone = (o) => JSON.parse(JSON.stringify(o));
/** Default sports (session kinds), colour-coded like the PDF. Editable in admin mode. */
export const DEFAULT_KINDS = [
  { id: 'strength', label: 'Musculation', color: '#FFD60A' },
  { id: 'run', label: 'Course', color: '#FF6FB1' },
  { id: 'swim', label: 'Natation', color: '#0A84FF' },
  { id: 'class', label: 'Cours collectif', color: '#30D158' },
  { id: 'coaching', label: 'Coaching', color: '#FF8A7A' },
  { id: 'other', label: 'Autre', color: '#8E8E93' },
];

const emptyData = () => ({
  exercises: [], templates: [], sessions: [], metrics: [], goals: {}, activeWorkout: null, kinds: clone(DEFAULT_KINDS),
});
const emptyDb = () => ({ version: 1, activeProfileId: null, profiles: [], data: {} });

/** Brings older saved data up to the current shape. */
function migrate(d) {
  for (const pd of Object.values(d.data || {})) {
    pd.kinds ??= clone(DEFAULT_KINDS);
    if (!pd.kinds.some((k) => k.id === 'other')) pd.kinds.push(clone(DEFAULT_KINDS.at(-1)));
    upgradeSeedProgram(pd);
  }
  for (const p of d.profiles || []) {
    p.settings ??= {};
    p.settings.restHeavy ??= 180;
    p.settings.restWarm ??= 120;
    p.settings.restIso ??= 90;
    p.settings.restLight ??= 30;
    if (d.data?.[p.id]) importPdfBilan(d.data[p.id], p.settings);
  }
  return d;
}

function read() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return migrate(JSON.parse(raw));
  } catch (e) {
    console.error('PrimeLift: unreadable storage', e);
  }
  return emptyDb();
}

let db = read();

export function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(db));
  } catch (e) {
    console.error(e);
    alert('Impossible d’enregistrer (stockage plein ?). Exporte une sauvegarde depuis l’onglet Profil.');
  }
}
let saveTimer;
export function saveSoon() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(save, 250);
}
// Never lose the last keystrokes when the app is backgrounded.
if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', save);
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
}

// ---------- Profiles ----------

export const profiles = () => db.profiles;
export const profile = () => db.profiles.find((p) => p.id === db.activeProfileId) || null;
export const data = () => db.data[db.activeProfileId];
export const settings = () => profile()?.settings ?? {};

export function createProfile(name, { program = true } = {}) {
  const p = {
    id: uid(),
    name: name.trim() || 'Moi',
    createdAt: new Date().toISOString(),
    settings: { restHeavy: 180, restWarm: 120, restIso: 90, restLight: 30, sex: '', heightCm: null, neckCm: null, hipCm: null },
  };
  const d = { ...emptyData(), bilanImported: true }; // the PDF measures belong to the existing profile only
  if (program) Object.assign(d, buildPrimePhysique());
  else {
    d.exercises = buildExerciseLibrary();
    d.programRev = PROGRAM_REV;
  }
  db.profiles.push(p);
  db.data[p.id] = d;
  db.activeProfileId = p.id;
  save();
  return p;
}

export function switchProfile(id) {
  db.activeProfileId = id;
  save();
}

export function deleteProfile(id) {
  db.profiles = db.profiles.filter((p) => p.id !== id);
  delete db.data[id];
  if (db.activeProfileId === id) db.activeProfileId = db.profiles[0]?.id ?? null;
  save();
}

// ---------- Exercises ----------

export const exById = (id) => data().exercises.find((e) => e.id === id);
export const exName = (id, fallback) => exById(id)?.name ?? fallback ?? 'Exercice supprimé';
export const exType = (id, fallback = 'weight') => exById(id)?.type ?? fallback;

export function saveExercise(ex) {
  const list = data().exercises;
  const i = ex.id ? list.findIndex((e) => e.id === ex.id) : -1;
  if (i >= 0) list[i] = { ...list[i], ...ex };
  else list.push((ex = { ...ex, id: ex.id || uid() }));
  save();
  return ex;
}

export function exerciseUsage(id) {
  const d = data();
  return {
    sessions: d.sessions.filter((s) => s.entries.some((e) => e.exerciseId === id)).length,
    templates: d.templates.filter((t) => t.items.some((i) => i.exerciseId === id)).length,
  };
}

/** Removes the exercise from the library and the program. Past sessions keep their copy of the name. */
export function deleteExercise(id) {
  const d = data();
  d.exercises = d.exercises.filter((e) => e.id !== id);
  d.templates.forEach((t) => { t.items = t.items.filter((i) => i.exerciseId !== id); });
  forget(id);
  save();
}

/** Remember removed ids so the generator never brings them back. */
function forget(id) {
  const d = data();
  d.removedExerciseIds = [...new Set([...(d.removedExerciseIds || []), id])];
}

/** Returns the library id for a catalogue exercise, adding it to the library on first use. */
export function ensureExercise(c) {
  const d = data();
  const found = d.exercises.find((e) => e.id === c.id) || d.exercises.find((e) => norm(e.name) === norm(c.name));
  if (found) return found.id;
  const { id, name, muscle, type, equipment, notes = '' } = c;
  d.exercises.push({ id, name, muscle, type, equipment, notes });
  save();
  return id;
}

/** Fold a vague/duplicate exercise into another one, history included. */
export function mergeExercise(fromId, toId) {
  const d = data();
  const target = exById(toId);
  const swap = (o) => {
    if (o.exerciseId !== fromId) return;
    o.exerciseId = toId;
    if ('name' in o) o.name = target.name;
  };
  d.sessions.forEach((s) => s.entries.forEach(swap));
  d.templates.forEach((t) => t.items.forEach(swap));
  d.activeWorkout?.entries.forEach(swap);
  d.exercises = d.exercises.filter((e) => e.id !== fromId);
  forget(fromId);
  save();
}

// ---------- Program templates ----------

export const tplById = (id) => data().templates.find((t) => t.id === id);
export const sortedTemplates = () =>
  [...data().templates].sort((a, b) => ((a.day || 8) - (b.day || 8)) || (a.time || '99').localeCompare(b.time || '99'));

export function newTemplate(day = 1) {
  const t = { id: uid(), name: 'Nouvelle séance', day, time: '', kind: 'strength', notes: '', items: [] };
  data().templates.push(t);
  save();
  return t;
}

export function duplicateTemplate(id) {
  const t = clone(tplById(id));
  t.id = uid();
  t.name += ' (copie)';
  t.items.forEach((i) => { i.id = uid(); });
  data().templates.push(t);
  save();
  return t;
}

export function deleteTemplate(id) {
  data().templates = data().templates.filter((t) => t.id !== id);
  save();
}

// ---------- Sports (session kinds) ----------

export const kinds = () => data().kinds;
export const kindOf = (id) =>
  data().kinds.find((k) => k.id === id) || data().kinds.find((k) => k.id === 'other') || DEFAULT_KINDS.at(-1);

export function kindUsage(id) {
  const d = data();
  return { templates: d.templates.filter((t) => t.kind === id).length, sessions: d.sessions.filter((s) => s.kind === id).length };
}

export function saveKind(k) {
  const list = data().kinds;
  const i = k.id ? list.findIndex((x) => x.id === k.id) : -1;
  if (i >= 0) list[i] = { ...list[i], ...k };
  else list.splice(list.length - 1, 0, (k = { ...k, id: k.id || uid() })); // keep "Autre" last
  save();
  return k;
}

/** Deleting a sport moves its sessions and program entries to "Autre". */
export function deleteKind(id) {
  if (id === 'other') return;
  const d = data();
  d.templates.forEach((t) => { if (t.kind === id) t.kind = 'other'; });
  d.sessions.forEach((s) => { if (s.kind === id) s.kind = 'other'; });
  d.kinds = d.kinds.filter((k) => k.id !== id);
  save();
}

// ---------- Sessions ----------

export const sessionById = (id) => data().sessions.find((s) => s.id === id);
export const sessionsDesc = () => [...data().sessions].sort((a, b) => b.date.localeCompare(a.date));

export function saveSession(session) {
  const list = data().sessions;
  const i = list.findIndex((s) => s.id === session.id);
  if (i >= 0) list[i] = session;
  else list.push(session);
  save();
}

export function deleteSession(id) {
  data().sessions = data().sessions.filter((s) => s.id !== id);
  save();
}

// ---------- Body metrics ----------

export const metricsAsc = () => [...data().metrics].sort((a, b) => a.date.localeCompare(b.date));

export function saveMetric(m) {
  const list = data().metrics;
  const i = list.findIndex((x) => x.id === m.id);
  if (i >= 0) list[i] = m;
  else list.push({ ...m, id: uid() });
  save();
}

export function deleteMetric(id) {
  data().metrics = data().metrics.filter((m) => m.id !== id);
  save();
}

// ---------- Export / import ----------

const stamp = () => new Date().toISOString();

export const exportProfile = () => ({ app: APP_ID, kind: 'profile', version: 1, exportedAt: stamp(), profile: profile(), data: { ...data(), activeWorkout: null } });

export function exportProgram() {
  const d = data();
  const used = new Set(d.templates.flatMap((t) => t.items.map((i) => i.exerciseId)));
  const usedKinds = new Set(d.templates.map((t) => t.kind));
  return {
    app: APP_ID, kind: 'program', version: 1, exportedAt: stamp(), author: profile().name,
    exercises: d.exercises.filter((e) => used.has(e.id)),
    kinds: d.kinds.filter((k) => usedKinds.has(k.id)),
    templates: d.templates,
  };
}

// ---------- Share codes (program inside a text message) ----------

const toB64url = (bytes) => {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const fromB64url = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const pipe = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());

/** "PL1Z:…" (gzip) or "PL1:…" (plain) — can be pasted anywhere in a message. */
export async function packCode(obj) {
  const bytes = new TextEncoder().encode(JSON.stringify(obj));
  if (typeof CompressionStream !== 'undefined') return `PL1Z:${toB64url(await pipe(bytes, new CompressionStream('gzip')))}`;
  return `PL1:${toB64url(bytes)}`;
}

/** Finds a share code inside any pasted text and imports it. */
export async function importFromText(text) {
  const m = String(text).match(/PL1(Z?):([A-Za-z0-9_-]{20,})/);
  if (!m) throw new Error('Aucun code PrimeLift trouvé dans le texte collé.');
  let bytes = fromB64url(m[2]);
  if (m[1]) bytes = await pipe(bytes, new DecompressionStream('gzip'));
  return importPayload(JSON.parse(new TextDecoder().decode(bytes)));
}

export const exportBackup = () => ({ app: APP_ID, kind: 'backup', version: 1, exportedAt: stamp(), db });

/** Returns a short human message describing what was imported. */
export function importPayload(obj) {
  if (!obj || obj.app !== APP_ID) throw new Error('Ce fichier ne provient pas de PrimeLift.');

  if (obj.kind === 'backup') {
    db = migrate(obj.db);
    save();
    return `Sauvegarde restaurée (${db.profiles.length} profil${db.profiles.length > 1 ? 's' : ''})`;
  }

  if (obj.kind === 'profile') {
    const p = { ...clone(obj.profile), id: uid() };
    if (db.profiles.some((x) => x.name === p.name)) p.name += ' (import)';
    db.profiles.push(p);
    db.data[p.id] = { ...emptyData(), ...clone(obj.data), activeWorkout: null, bilanImported: true }; // someone else's profile: no PDF measures
    migrate(db);
    db.activeProfileId = p.id;
    save();
    return `Profil « ${p.name} » importé`;
  }

  if (obj.kind === 'program') {
    if (!profile()) throw new Error('Crée d’abord un profil.');
    const d = data();
    // Sports the friend created come along with their colours (own sports win on conflict).
    for (const k of obj.kinds || []) {
      if (!d.kinds.some((x) => x.id === k.id || norm(x.label) === norm(k.label))) d.kinds.splice(d.kinds.length - 1, 0, clone(k));
    }
    const map = {};
    for (const ex of obj.exercises) {
      const found = d.exercises.find((e) => norm(e.name) === norm(ex.name));
      if (found) map[ex.id] = found.id;
      else {
        const created = { ...ex, id: uid() };
        d.exercises.push(created);
        map[ex.id] = created.id;
      }
    }
    for (const t of obj.templates) {
      d.templates.push({
        ...clone(t), id: uid(),
        items: t.items.map((i) => ({ ...clone(i), id: uid(), exerciseId: map[i.exerciseId] ?? i.exerciseId })),
      });
    }
    save();
    return `Programme de ${obj.author || 'un ami'} importé (${obj.templates.length} séances)`;
  }

  throw new Error('Type de fichier inconnu.');
}
