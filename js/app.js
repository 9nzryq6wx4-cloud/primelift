// PrimeLift entry point: routing between tabs, global event delegation, boot.
import { initCharts } from './charts.js';
import { data, profile } from './store.js';
import { $, actions, binds, closeAllSheets, commits, on, renderSheets, setRefresher } from './ui.js';
import { renderExercisesTab } from './views/exercises.js';
import './views/generate.js';
import { renderHistory } from './views/history.js';
import { renderHome } from './views/home.js';
import { renderMore, renderOnboarding } from './views/more.js';
import { renderProgram } from './views/program.js';
import { renderProgress } from './views/progress.js';
import { openWorkout, renderWorkout, tickWorkout } from './views/workout.js';

const VIEWS = {
  home: renderHome,
  program: renderProgram,
  exercises: renderExercisesTab,
  history: renderHistory,
  progress: renderProgress,
  more: renderMore,
};

// Deep links (#program, #history…) win over the last tab of this session.
const fromHash = location.hash.slice(1);
let tab = Object.hasOwn(VIEWS, fromHash) ? fromHash : sessionStorage.getItem('primelift.tab') || 'home';

function renderView() {
  const view = $('#view');
  const tabbar = $('#tabbar');
  if (!profile()) {
    tabbar.hidden = true;
    view.innerHTML = renderOnboarding();
    return;
  }
  tabbar.hidden = false;
  view.innerHTML = (VIEWS[tab] || renderHome)();
  tabbar.querySelectorAll('.tab').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
}

function refreshAll() {
  renderView();
  if (profile()) {
    renderSheets();
    renderWorkout();
  } else {
    closeAllSheets();
    $('#workout').hidden = true;
  }
  tickWorkout();
}
setRefresher(refreshAll);

on({
  'go-tab': (el) => {
    const same = el.dataset.tab === tab;
    tab = el.dataset.tab;
    sessionStorage.setItem('primelift.tab', tab);
    history.replaceState(null, '', `#${tab}`);
    closeAllSheets();
    renderView();
    window.scrollTo({ top: 0, behavior: same ? 'smooth' : 'auto' });
  },
});

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]');
  if (!el || el.disabled) return;
  const fn = actions[el.dataset.action];
  if (fn) fn(el, e);
  else console.warn('PrimeLift: unknown action', el.dataset.action);
});

document.addEventListener('input', (e) => {
  const el = e.target.closest?.('[data-bind]');
  if (el) binds[el.dataset.bind]?.(el, e);
});

document.addEventListener('change', (e) => {
  const el = e.target.closest?.('[data-commit]');
  if (el) commits[el.dataset.commit]?.(el, e);
});

// Select the whole value when focusing a number field: faster to overwrite at the gym.
document.addEventListener('focusin', (e) => {
  if (e.target.matches?.('input.num')) setTimeout(() => e.target.select?.(), 0);
});

initCharts();
setInterval(tickWorkout, 500);
// Reopening the app mid-session goes straight back to the workout.
if (profile() && data()?.activeWorkout && !data().activeWorkout.mode) openWorkout();
else refreshAll();

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').catch((err) => console.warn('SW registration failed', err));
}
navigator.storage?.persist?.();
