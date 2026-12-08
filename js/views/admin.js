// Admin mode: manage sports (session kinds) and their colours.
import { data, deleteKind, kindOf, kinds, kindUsage, saveExercise, saveKind } from '../store.js';
import {
  bind, closeSheet, confirmSheet, esc, icon, kindStyle, norm, on, openSheet, refresh, sheetBar, SWATCHES, toast,
} from '../ui.js';

export function openSports() {
  openSheet(sportsView, { full: true, onClose: refresh });
}

function usageText(id) {
  const u = kindUsage(id);
  const parts = [];
  if (u.templates) parts.push(`${u.templates} au programme`);
  if (u.sessions) parts.push(`${u.sessions} enregistrée${u.sessions > 1 ? 's' : ''}`);
  return parts.join(' · ') || 'Pas encore utilisé';
}

function sportsView() {
  return `${sheetBar(
    '<button type="button" class="link" data-action="close-sheet">OK</button>',
    'Sports & couleurs',
    `<button type="button" class="link strong" data-action="sport-new">${icon('plus')} Ajouter</button>`,
  )}
  <p class="muted small pad">Chaque séance du programme et de l’historique est rattachée à un sport. Sa couleur apparaît dans la semaine, les cartes et l’historique.</p>
  <div class="list">${kinds().map((k) => `
    <button type="button" class="list-row" data-action="sport-edit" data-id="${esc(k.id)}" ${kindStyle(k)}>
      <span class="swatch"></span>
      <span class="grow">${esc(k.label)}<small class="muted">${esc(usageText(k.id))}</small></span>${icon('chevron', 'muted')}
    </button>`).join('')}
  </div>`;
}

// ---------- Editor ----------

let draft = null;

function sportEditView() {
  const isNew = !data().kinds.some((k) => k.id === draft.id);
  const custom = !SWATCHES.includes(draft.color.toUpperCase());
  return `${sheetBar(
    '<button type="button" class="link" data-action="close-sheet">Annuler</button>',
    isNew ? 'Nouveau sport' : 'Sport',
    '<button type="button" class="link strong" data-action="sport-save">Enregistrer</button>',
  )}
  <div class="card form">
    <label class="field"><span>Nom</span>
      <input data-bind="sport" data-field="label" value="${esc(draft.label)}" placeholder="Ex : Vélo, Boxe, Yoga, Escalade…"></label>
    <div class="field"><span>Couleur</span>
      <div class="swatches">
        ${SWATCHES.map((c) => `<button type="button" class="swatch-btn ${draft.color.toUpperCase() === c ? 'on' : ''}" style="--kc:${c}"
          data-action="sport-color" data-v="${c}" aria-label="Couleur ${c}"></button>`).join('')}
        <label class="swatch-btn custom ${custom ? 'on' : ''}" ${kindStyle(draft)} aria-label="Couleur personnalisée">
          <input type="color" data-bind="sport" data-field="color" value="${esc(draft.color)}">${icon('edit')}</label>
      </div>
    </div>
  </div>
  <h4 class="group-title">Aperçu</h4>
  <div class="card tpl" ${kindStyle(draft)}><span class="tpl-main"><span class="tpl-bar"></span>
    <span class="grow"><span class="tpl-top"><span class="chip">18h00</span><span class="kind" data-live="label">${esc(draft.label || "Sport")}</span></span>
    <strong class="tpl-name" data-live="label">${esc(draft.label || "Nouvelle séance")}</strong><small class="muted">Aperçu de la carte</small></span></span></div>
  ${isNew ? `<label class="toggle"><input type="checkbox" data-bind="sport" data-field="withExercise" ${draft.withExercise ? 'checked' : ''}>
      <span>Créer aussi l’exercice « ${esc(draft.label || '…')} »<small class="muted">Suivi en distance / durée, pour pouvoir l’ajouter au programme tout de suite.</small></span></label>` : ''}
  ${!isNew && draft.id !== 'other' ? `<button type="button" class="btn btn-ghost danger btn-block" data-action="sport-delete">Supprimer ce sport</button>` : ''}`;
}

function openEditor(k) {
  draft = k ? { ...k } : { id: null, label: '', color: SWATCHES[4], withExercise: true };
  openSheet(sportEditView, { full: true });
}

bind({
  sport: (el) => {
    const f = el.dataset.field;
    draft[f] = el.type === 'checkbox' ? el.checked : el.value;
    if (f === 'color') refresh();
    if (f === 'label') {
      document.querySelectorAll('[data-live="label"]').forEach((n, i) => { n.textContent = el.value || (i ? 'Nouvelle séance' : 'Sport'); });
    }
  },
});

on({
  'sport-new': () => openEditor(null),
  'sport-edit': (el) => openEditor(kindOf(el.dataset.id)),
  'sport-color': (el) => { draft.color = el.dataset.v; refresh(); },
  'sport-save': () => {
    const label = draft.label.trim();
    if (!label) return toast('Donne un nom au sport');
    if (data().kinds.some((k) => k.id !== draft.id && norm(k.label) === norm(label))) return toast('Ce sport existe déjà');
    const { withExercise, ...k } = draft;
    const isNew = !data().kinds.some((x) => x.id === k.id);
    saveKind({ ...k, label });
    if (isNew && withExercise && !data().exercises.some((e) => norm(e.name) === norm(label))) {
      saveExercise({ name: label, muscle: 'Cardio', type: 'cardio', equipment: '', notes: '' });
    }
    closeSheet();
    toast(isNew ? `Sport « ${label} » ajouté` : 'Sport mis à jour');
    refresh();
  },
  'sport-delete': async () => {
    const u = kindUsage(draft.id);
    const ok = await confirmSheet(`Supprimer « ${draft.label} » ?`,
      u.templates || u.sessions ? `Ses ${u.templates + u.sessions} séance(s) passeront dans « Autre ».` : '');
    if (!ok) return;
    deleteKind(draft.id);
    closeSheet();
    refresh();
  },
});

