// Shared UI helpers: action registry, formatting, icons, sheets, dialogs.

/** Click handlers keyed by `data-action`. */
export const actions = {};
/** Input handlers keyed by `data-bind`. */
export const binds = {};
/** Handlers keyed by `data-commit`, run on `change` (field left / value confirmed). */
export const commits = {};
export const on = (map) => Object.assign(actions, map);
export const bind = (map) => Object.assign(binds, map);
export const commit = (map) => Object.assign(commits, map);

let refresher = () => {};
export const setRefresher = (fn) => { refresher = fn; };
/** Re-render the current view, open sheets and the workout overlay. */
export const refresh = () => refresher();

export const $ = (sel, root = document) => root.querySelector(sel);

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);
export const norm = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

// ---------- Domain constants ----------

export const DAYS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];

/** Inline CSS variable carrying a sport's colour (only #hex values are accepted). */
export const kindStyle = (k) => (/^#[0-9a-f]{3,8}$/i.test(k?.color || '') ? `style="--kc:${k.color}"` : '');

/** Preset swatches offered when creating a sport. */
export const SWATCHES = ['#FFD60A', '#FF9F0A', '#FF453A', '#FF6FB1', '#BF5AF2', '#5E5CE6', '#0A84FF', '#64D2FF',
  '#30D158', '#A2845E', '#8E8E93'];

export const MUSCLES = ['Pectoraux', 'Dos', 'Épaules', 'Biceps', 'Triceps', 'Avant-bras', 'Quadriceps', 'Ischios',
  'Fessiers', 'Mollets', 'Abdos', 'Full body', 'Cardio', 'Autre'];

export const EX_TYPES = {
  weight: 'Charge × répétitions',
  bodyweight: 'Poids du corps (± lest)',
  time: 'Durée (gainage…)',
  cardio: 'Cardio (distance / durée)',
};

/** The two input columns shown for each exercise type. */
export const FIELDS = {
  weight: [{ key: 'weight', label: 'kg', mode: 'decimal' }, { key: 'reps', label: 'Reps', mode: 'numeric' }],
  bodyweight: [{ key: 'weight', label: '+kg', mode: 'decimal' }, { key: 'reps', label: 'Reps', mode: 'numeric' }],
  time: [{ key: 'weight', label: '+kg', mode: 'decimal' }, { key: 'time', label: 'Sec', mode: 'numeric' }],
  cardio: [{ key: 'distance', label: 'Km', mode: 'decimal' }, { key: 'duration', label: 'Min', mode: 'decimal' }],
};

// ---------- Formatting ----------

export const parseNum = (v) => {
  if (v === '' || v == null) return null;
  const n = parseFloat(String(v).replace(',', '.'));
  return Number.isNaN(n) ? null : n;
};
/** Number → input value with a French decimal comma ("12,5"). */
export const inputVal = (v) => (v == null || v === '' ? '' : String(v).replace('.', ','));
export const fmtNum = (n, d = 2) =>
  n == null || Number.isNaN(n) ? '–' : Number(n).toLocaleString('fr-FR', { maximumFractionDigits: d });
export const fmtVolume = (kg) => (kg >= 1000 ? `${fmtNum(kg / 1000, 1)} t` : `${fmtNum(kg, 0)} kg`);
export const fmtDate = (iso, o = { weekday: 'short', day: 'numeric', month: 'short' }) =>
  new Date(iso).toLocaleDateString('fr-FR', o);
export const fmtTime = (iso) => new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
export const fmtDuration = (min) => {
  if (min == null) return '–';
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return h ? `${h} h ${String(m).padStart(2, '0')}` : `${m} min`;
};
export const fmtClock = (sec) => {
  sec = Math.max(0, Math.floor(sec));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = String(sec % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
};
/** "90" → "1 min 30", "30" → "30 s", "180" → "3 min". */
export const fmtRest = (sec) => {
  sec = Math.round(sec || 0);
  if (sec < 60) return `${sec} s`;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return s ? `${m} min ${String(s).padStart(2, '0')}` : `${m} min`;
};
export const fmtPace = (minPerKm) => {
  if (!minPerKm) return '–';
  const m = Math.floor(minPerKm);
  return `${m}:${String(Math.round((minPerKm - m) * 60)).padStart(2, '0')}`;
};
export const localDateISO = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** ISO weekday: 1 = Monday … 7 = Sunday. */
export const isoDay = (d) => ((d.getDay() + 6) % 7) + 1;
/** ISO string → value for <input type="datetime-local">. */
export const toLocalInput = (iso) => {
  const d = iso ? new Date(iso) : new Date();
  return `${localDateISO(d)}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

// ---------- Icons ----------

const PATHS = {
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  trash: '<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13"/>',
  up: '<path d="M6 15l6-6 6 6"/>',
  move: '<path d="M12 3v18M8.5 6.5L12 3l3.5 3.5M8.5 17.5L12 21l3.5-3.5"/>',
  down: '<path d="M6 9l6 6 6-6"/>',
  chevron: '<path d="M9 5l7 7-7 7"/>',
  more: '<circle cx="5" cy="12" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="19" cy="12" r="1.3" fill="currentColor"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16v4z"/>',
  play: '<path d="M7 4.5v15l12-7.5z" fill="currentColor"/>',
  arrowUp: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  arrowDown: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9.5 2.5h5"/>',
  trophy: '<path d="M7 4h10v4a5 5 0 01-10 0V4zM7 6H4v1a3 3 0 003 3M17 6h3v1a3 3 0 01-3 3M12 13v4M8 20h8M9.5 17h5"/>',
  share: '<path d="M12 3v12M7 8l5-5 5 5M5 13v7h14v-7"/>',
  download: '<path d="M12 4v12M7 11l5 5 5-5M5 20h14"/>',
  dumbbell: '<path d="M6.5 6.5v11M3.5 9v6M17.5 6.5v11M20.5 9v6M6.5 12h11"/>',
  compare: '<path d="M8 3v18M16 3v18M3 8h5M16 16h5"/>',
  repeat: '<path d="M4 12a8 8 0 0114-5.3L20 9M20 4v5h-5M20 12a8 8 0 01-14 5.3L4 15M4 20v-5h5"/>',
  scale: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8 9a5 5 0 018 0l-3 3"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0116 0"/>',
  flame: '<path d="M8.5 14.5A2.5 2.5 0 0011 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 11-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 002.5 2.5z"/>',
  spark: '<path d="M11 3l1.9 5.1L18 10l-5.1 1.9L11 17l-1.9-5.1L4 10l5.1-1.9z"/><path d="M19 15l.7 1.8 1.8.7-1.8.7L19 20l-.7-1.8-1.8-.7 1.8-.7z"/>',
};
export const icon = (name, cls = '') =>
  `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[name] || ''}</svg>`;

export const segmented = (options, current, action) =>
  `<div class="seg" role="tablist">${options.map((o) =>
    `<button type="button" role="tab" class="seg-btn ${o.v === current ? 'on' : ''}" data-action="${action}" data-v="${esc(o.v)}">${esc(o.label)}</button>`
  ).join('')}</div>`;

export const sheetBar = (left, title, right = '<span></span>') =>
  `<div class="sheet-bar">${left}<strong>${esc(title)}</strong>${right}</div>`;

// ---------- Toast ----------

let toastTimer;
export function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2400);
}

// ---------- Bottom sheets ----------

const sheets = [];

/**
 * Open an iOS-style bottom sheet. `render` returns its HTML and is called
 * again on every refresh(), so sheets always reflect the current state.
 */
export function openSheet(render, { full = false, onClose = null } = {}) {
  const back = document.createElement('div');
  back.className = 'sheet-backdrop';
  const el = document.createElement('div');
  el.className = `sheet${full ? ' sheet-full' : ''}`;
  back.appendChild(el);
  back.addEventListener('click', (e) => { if (e.target === back) closeSheet(); });
  $('#sheet-root').appendChild(back);
  const sheet = { back, el, render, onClose };
  sheets.push(sheet);
  el.innerHTML = render();
  requestAnimationFrame(() => back.classList.add('open'));
  document.body.classList.add('no-scroll');
  return sheet;
}

export const sheetOpen = () => sheets.length > 0;

export function closeSheet() {
  const s = sheets.pop();
  if (!s) return;
  s.back.classList.remove('open');
  setTimeout(() => s.back.remove(), 300);
  if (!sheets.length) document.body.classList.remove('no-scroll');
  s.onClose?.();
}

export function closeAllSheets() {
  while (sheets.length) closeSheet();
}

export function renderSheets() {
  for (const s of sheets) {
    const top = s.el.scrollTop;
    s.el.innerHTML = s.render();
    s.el.scrollTop = top;
  }
}

// ---------- Dialogs (built on sheets, look native in standalone mode) ----------

/** Opens a dialog sheet whose buttons resolve the returned promise (`dismissed` when closed otherwise). */
function dialog(render, dismissed) {
  return new Promise((resolve) => {
    let answered = false;
    const sheet = openSheet(render, { onClose: () => { if (!answered) resolve(dismissed); } });
    sheet.answer = (v) => { answered = true; resolve(v); };
  });
}

/** Answers the dialog on top of the stack, then closes it. */
function answerTop(v) {
  sheets.at(-1)?.answer?.(v);
  closeSheet();
}

export function confirmSheet(title, message = '', okLabel = 'Supprimer', danger = true) {
  return dialog(() => `
      <div class="sheet-handle"></div>
      <h3 class="dialog-title">${esc(title)}</h3>
      ${message ? `<p class="dialog-text">${esc(message)}</p>` : ''}
      <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'} btn-block" data-action="dialog-answer" data-v="1">${esc(okLabel)}</button>
      <button type="button" class="btn btn-ghost btn-block" data-action="dialog-answer" data-v="0">Annuler</button>`, false);
}

export function promptSheet(title, value = '', placeholder = '') {
  const p = dialog(() => `
      <div class="sheet-handle"></div>
      <h3 class="dialog-title">${esc(title)}</h3>
      <input class="input" id="prompt-input" value="${esc(value)}" placeholder="${esc(placeholder)}">
      <button type="button" class="btn btn-primary btn-block" data-action="dialog-answer" data-v="prompt">Valider</button>
      <button type="button" class="btn btn-ghost btn-block" data-action="dialog-answer" data-v="0">Annuler</button>`, null);
  setTimeout(() => $('#prompt-input')?.focus(), 320);
  return p;
}

/**
 * Several choices: options = [{ v, label, style: 'primary' | 'secondary' | 'ghost' }].
 * Resolves with the chosen `v`, or null when dismissed.
 */
export function choiceSheet(title, message, options, { grid = false } = {}) {
  return dialog(() => `
      <div class="sheet-handle"></div>
      <h3 class="dialog-title">${esc(title)}</h3>
      ${message ? `<p class="dialog-text">${esc(message)}</p>` : ''}
      <div class="${grid ? 'choice-grid' : 'choice-list'}">${options.map((o) => `
        <button type="button" class="btn btn-${o.style || 'secondary'} ${grid ? '' : 'btn-block'}" data-action="choice-answer" data-v="${esc(o.v)}">${esc(o.label)}</button>`).join('')}
      </div>
      <button type="button" class="btn btn-ghost btn-block" data-action="choice-answer" data-v="">Annuler</button>`, null);
}

/** Small action menu: [{label, action, data:{}, danger}] */
export function menuSheet(title, items) {
  openSheet(() => `
    <div class="sheet-handle"></div>
    ${title ? `<h3 class="dialog-title">${esc(title)}</h3>` : ''}
    <div class="list">${items.map((it) => `
      <button type="button" class="list-row ${it.danger ? 'danger' : ''}" data-action="${it.action}"
        ${Object.entries(it.data || {}).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')}>
        ${it.icon ? icon(it.icon) : ''}<span class="grow">${esc(it.label)}</span></button>`).join('')}
    </div>
    <button type="button" class="btn btn-ghost btn-block" data-action="close-sheet">Annuler</button>`);
}

on({
  'close-sheet': () => closeSheet(),
  'choice-answer': (el) => answerTop(el.dataset.v || null),
  'dialog-answer': (el) => {
    const v = el.dataset.v === 'prompt' ? (el.closest('.sheet')?.querySelector('#prompt-input')?.value ?? '') : el.dataset.v === '1';
    answerTop(v);
  },
});

// ---------- Files (export / import) ----------

export async function shareJSON(obj, filename) {
  const text = JSON.stringify(obj, null, 2);
  const file = new File([text], filename, { type: 'application/json' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: filename });
      return;
    } catch (e) {
      if (e.name === 'AbortError') return;
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** iOS share sheet for a text message; falls back to copying it. */
export async function shareText(text, title = '') {
  if (navigator.share) {
    try {
      await navigator.share({ title, text });
      return;
    } catch (e) {
      if (e.name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    toast('Message copié : colle-le dans iMessage ou WhatsApp');
  } catch {
    promptSheet('Copie ce message', text);
  }
}

export function pickJSONFile() {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json,.json';
    input.onchange = async () => {
      const f = input.files?.[0];
      if (!f) return;
      try { resolve(JSON.parse(await f.text())); } catch { reject(new Error('Fichier illisible')); }
    };
    input.click();
  });
}
