// Home: today's planned sessions, week overview, quick stats.
import { data, kindOf, metricsAsc, profile, sessionsDesc, sortedTemplates } from '../store.js';
import { sessionStats, startOfWeek } from '../stats.js';
import { DAYS, esc, fmtDate, fmtNum, fmtVolume, icon, isoDay, kindStyle, localDateISO } from '../ui.js';
import { sessionRow } from './history.js';
import { installHint } from './more.js';
import { templateCard } from './program.js';

export function renderHome() {
  const p = profile();
  const d = data();
  const now = new Date();
  const today = isoDay(now);
  const weekStart = startOfWeek(now);
  const sessions = sessionsDesc();
  const weekSessions = sessions.filter((s) => new Date(s.date) >= weekStart);
  const tpls = sortedTemplates();
  const todays = tpls.filter((t) => t.day === today);
  const doneDays = new Set(sessions.map((s) => localDateISO(new Date(s.date))));
  const tomorrow = tpls.filter((t) => t.day === (today % 7) + 1);

  const strip = DAYS.map((name, i) => {
    const date = new Date(weekStart);
    date.setDate(date.getDate() + i);
    const planned = tpls.filter((t) => t.day === i + 1);
    const done = doneDays.has(localDateISO(date));
    return `<div class="day ${i + 1 === today ? 'today' : ''} ${done ? 'done' : ''}" title="${name}">
      <span class="day-l">${name[0]}</span>
      <span class="day-n">${date.getDate()}</span>
      <span class="day-dots">${planned.slice(0, 3).map((t) => `<i class="dot" ${kindStyle(kindOf(t.kind))}></i>`).join('')}</span>
    </div>`;
  }).join('');

  const volume = weekSessions.reduce((a, s) => a + sessionStats(s).volume, 0);
  const lastWeight = [...metricsAsc()].reverse().find((m) => m.weight != null);
  const aw = d.activeWorkout;

  return `<header class="page-head">
      <div><p class="eyebrow">${esc(fmtDate(now, { weekday: 'long', day: 'numeric', month: 'long' }))}</p>
        <h1 class="large-title">Salut ${esc(p.name)}</h1></div>
      <button type="button" class="avatar" data-action="go-tab" data-tab="more" aria-label="Profil">${esc((p.name[0] || '?').toUpperCase())}</button>
    </header>
    ${installHint()}

    ${aw ? `<button type="button" class="card resume" data-action="resume-workout">
      ${icon('timer')}<span class="grow"><strong>Séance en cours</strong><small>${esc(aw.name)}${aw.mode ? '' : ' · <span data-elapsed></span>'}</small></span>${icon('chevron')}
    </button>` : ''}

    <div class="week-strip">${strip}</div>

    <h2 class="section-title">Aujourd’hui</h2>
    ${todays.length ? todays.map((t) => templateCard(t, { start: true })).join('')
      : `<div class="card empty small">Rien de prévu aujourd’hui : repos ou séance libre.</div>`}
    <div class="btn-row">
      <button type="button" class="btn btn-primary" data-action="gen-open">${icon('spark')} Générer une séance</button>
      <button type="button" class="btn btn-secondary" data-action="start-empty">${icon('plus')} Séance libre</button>
    </div>

    <h2 class="section-title">Cette semaine</h2>
    <div class="tiles">
      <div class="tile"><strong>${weekSessions.length}</strong><small>séance${weekSessions.length > 1 ? 's' : ''}</small></div>
      <div class="tile"><strong>${fmtVolume(volume)}</strong><small>volume soulevé</small></div>
      <button type="button" class="tile" data-action="go-tab" data-tab="progress"><strong>${lastWeight ? `${fmtNum(lastWeight.weight, 1)} kg` : '–'}</strong>
        <small>${lastWeight ? `pesée du ${esc(fmtDate(lastWeight.date, { day: 'numeric', month: 'short' }))}` : 'poids'}</small></button>
    </div>

    ${sessions.length ? `<h2 class="section-title">Dernière séance</h2>${sessionRow(sessions[0])}` : ''}
    ${tomorrow.length ? `<h2 class="section-title">Demain</h2>${tomorrow.map((t) => templateCard(t)).join('')}` : ''}`;
}
