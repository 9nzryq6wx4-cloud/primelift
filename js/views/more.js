// Profile tab: profiles, invite a friend, admin (sports), settings, backup, install help, onboarding.
import {
  createProfile, data, deleteProfile, exportBackup, exportProfile, exportProgram, importFromText, importPayload, kinds,
  packCode, profile, profiles, save, switchProfile,
} from '../store.js';
import {
  $, actions, bind, closeAllSheets, closeSheet, confirmSheet, esc, fmtRest, icon, inputVal, kindStyle, localDateISO, on,
  openSheet, parseNum, pickJSONFile, promptSheet, refresh, sheetBar, shareJSON, shareText, toast,
} from '../ui.js';
import { REST_CATS } from '../training.js';
import { openSports } from './admin.js';

// ---------- Install hint (iPhone Safari, app not yet on the home screen) ----------

const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;

export function installHint() {
  if (!isIOS() || isStandalone() || sessionStorage.getItem('primelift.hideInstall')) return '';
  return `<div class="card install-hint">
    <img src="icons/apple-touch-icon.png" alt="" width="44" height="44">
    <span class="grow"><strong>Installe PrimeLift sur ton iPhone</strong>
      <small>Touche ${icon('share')} <b>Partager</b> en bas de Safari, puis <b>Sur l’écran d’accueil</b>. Ouvre ensuite l’app depuis son icône
      (les données de Safari et de l’app installée sont séparées).</small></span>
    <button type="button" class="icon-btn" data-action="hide-install" aria-label="Masquer">${icon('x')}</button>
  </div>`;
}

// ---------- Onboarding ----------

function profileFields() {
  return `<div class="card form">
    <label class="field"><span>Prénom</span><input id="ob-name" autocomplete="given-name" placeholder="Ex : Alex"></label>
    <label class="field"><span>Message d’invitation reçu <em class="muted">(facultatif)</em></span>
      <textarea id="ob-code" rows="2" placeholder="Colle ici le message reçu pour récupérer le programme de ton proche"></textarea></label>
    <label class="toggle"><input type="checkbox" id="ob-program" checked>
      <span>Sinon, partir du programme <strong>Prime Physique</strong><small class="muted">Push · Pull · Legs · Upper + cardio. Tout reste modifiable.</small></span></label>
  </div>`;
}

export function renderOnboarding() {
  return `<div class="onboard">
    ${installHint()}
    <img src="icons/logo.svg" class="logo-xl" alt="">
    <h1 class="large-title">PrimeLift</h1>
    <p class="muted">Ton carnet de muscu : séances, charges, progression.</p>
    ${profileFields()}
    <button type="button" class="btn btn-primary btn-block" data-action="ob-create">Commencer</button>
    <button type="button" class="btn btn-ghost btn-block" data-action="import-file">Restaurer une sauvegarde</button>
  </div>`;
}

// ---------- Profile page ----------

export function renderMore() {
  const p = profile();
  const s = p.settings;
  const d = data();
  return `<header class="page-head"><h1 class="large-title">Profil</h1></header>
  ${installHint()}

  <div class="card profile-card">
    <span class="avatar lg">${esc((p.name[0] || '?').toUpperCase())}</span>
    <span class="grow"><strong>${esc(p.name)}</strong>
      <small class="muted">${d.sessions.length} séance${d.sessions.length > 1 ? 's' : ''} · ${d.exercises.length} exercices</small></span>
    <button type="button" class="link" data-action="profile-rename">Renommer</button>
  </div>

  <h4 class="group-title">Inviter un proche</h4>
  <div class="list">
    <button type="button" class="list-row" data-action="invite" data-program="1">${icon('share')}
      <span class="grow">Envoyer l’app + mon programme<small class="muted">Un seul message (iMessage, WhatsApp…) : le lien et ton programme</small></span>${icon('chevron', 'muted')}</button>
    <button type="button" class="list-row" data-action="invite">${icon('user')}
      <span class="grow">Envoyer seulement le lien de l’app</span>${icon('chevron', 'muted')}</button>
    <button type="button" class="list-row" data-action="import-code">${icon('arrowDown')}
      <span class="grow">J’ai reçu un programme<small class="muted">Colle le message reçu pour l’ajouter à ton programme</small></span>${icon('chevron', 'muted')}</button>
  </div>

  <h4 class="group-title">Profils sur cet iPhone</h4>
  <div class="list">
    ${profiles().map((x) => `<button type="button" class="list-row" data-action="profile-switch" data-id="${x.id}">
      <span class="avatar sm">${esc((x.name[0] || '?').toUpperCase())}</span><span class="grow">${esc(x.name)}</span>
      ${x.id === p.id ? icon('check', 'accent') : ''}</button>`).join('')}
    <button type="button" class="list-row accent" data-action="profile-new">${icon('plus')}<span class="grow">Ajouter un profil sur ce téléphone</span></button>
  </div>

  <h4 class="group-title">Administration</h4>
  <div class="list">
    <label class="list-row">
      <span class="grow">Mode admin<small class="muted">Créer des sports et choisir leurs couleurs</small></span>
      <input type="checkbox" class="switch" data-bind="admin" ${s.admin ? 'checked' : ''}>
    </label>
    ${s.admin ? `<button type="button" class="list-row" data-action="open-sports">
      <span class="swatch-stack">${kinds().slice(0, 5).map((k) => `<i class="swatch" ${kindStyle(k)}></i>`).join('')}</span>
      <span class="grow">Sports & couleurs<small class="muted">${kinds().length} sports · ajouter, renommer, recolorer</small></span>${icon('chevron', 'muted')}</button>` : ''}
  </div>

  <h4 class="group-title">Réglages</h4>
  <div class="card form">
    <p class="field-title">Repos lancé après chaque série validée</p>
    ${Object.values(REST_CATS).map((c) => `<label class="field inline"><span>${esc(c.label)}</span><select data-bind="setting" data-field="${c.key}">
      ${[15, 30, 45, 60, 90, 120, 150, 180, 210, 240, 300].map((v) => `<option value="${v}" ${Number(s[c.key] ?? c.def) === v ? 'selected' : ''}>${fmtRest(v)}</option>`).join('')}
    </select></label>`).join('')}
    <p class="muted small">Chaque exercice peut changer de catégorie (onglet Exercices). Dans un circuit, c’est la récup du circuit qui compte.</p>
    <div class="row2">
      <label class="field"><span>Sexe (pour l’estimation de masse grasse)</span><select data-bind="setting" data-field="sex">
        <option value="" ${!s.sex ? 'selected' : ''}>—</option><option value="m" ${s.sex === 'm' ? 'selected' : ''}>Homme</option><option value="f" ${s.sex === 'f' ? 'selected' : ''}>Femme</option></select></label>
      <label class="field"><span>Taille (cm)</span><input inputmode="numeric" data-bind="setting" data-field="heightCm" value="${s.heightCm ?? ''}"></label>
    </div>
    <div class="row2">
      <label class="field"><span>Tour de cou (cm)</span><input inputmode="decimal" data-bind="setting" data-field="neckCm" value="${inputVal(s.neckCm)}"></label>
      ${s.sex === 'f' ? `<label class="field"><span>Tour de hanches (cm)</span><input inputmode="decimal" data-bind="setting" data-field="hipCm" value="${inputVal(s.hipCm)}"></label>` : '<span></span>'}
    </div>
  </div>

  <h4 class="group-title">Sauvegarde</h4>
  <div class="list">
    <button type="button" class="list-row" data-action="export-profile">${icon('download')}<span class="grow">Sauvegarder mes données<small class="muted">Fichier à garder dans Fichiers / iCloud Drive</small></span></button>
    <button type="button" class="list-row" data-action="import-file">${icon('arrowDown')}<span class="grow">Importer un fichier<small class="muted">Sauvegarde, profil ou programme</small></span></button>
    <button type="button" class="list-row" data-action="export-backup">${icon('download')}<span class="grow">Sauvegarde complète<small class="muted">Tous les profils de cet iPhone</small></span></button>
  </div>
  <p class="muted small pad">Les données sont stockées uniquement sur cet appareil. Pense à faire une sauvegarde de temps en temps.</p>

  <div class="list">
    <button type="button" class="list-row danger" data-action="profile-delete">${icon('trash')}<span class="grow">Supprimer le profil « ${esc(p.name)} »</span></button>
  </div>

  <footer class="about"><img src="icons/logo.svg" alt="" width="40" height="40"><span><strong>PrimeLift</strong> · v1.2</span></footer>`;
}

bind({
  setting: (el) => {
    const f = el.dataset.field;
    profile().settings[f] = f === 'sex' ? el.value : parseNum(el.value);
    save();
    if (f === 'sex') refresh();
  },
  admin: (el) => {
    profile().settings.admin = el.checked;
    save();
    refresh();
  },
});

// ---------- Sharing ----------

const fileDate = () => localDateISO(new Date());
const slug = (s) => s.normalize('NFD').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'profil';
const appUrl = () => `${location.origin}${location.pathname.replace(/index\.html$/, '')}`;
const isPrivateHost = () => location.protocol !== 'https:'
  || /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|\[?::1)/.test(location.hostname);

async function invite(withProgram) {
  if (isPrivateHost() && !(await confirmSheet('L’app n’est pas encore en ligne',
    'Ce lien ne fonctionne que sur ton réseau Wi-Fi. Mets PrimeLift en ligne (voir README) pour que ton proche puisse l’ouvrir de chez lui.',
    'Envoyer quand même', false))) return;
  const steps = `1. Ouvre ce lien dans Safari : ${appUrl()}\n`
    + '2. Touche Partager puis « Sur l’écran d’accueil »\n'
    + '3. Ouvre PrimeLift depuis son icône et crée ton profil';
  let text = `Je t’invite sur PrimeLift 💪, l’appli que j’utilise pour suivre mes séances de muscu.\n\n${steps}`;
  if (withProgram) {
    const code = await packCode(exportProgram());
    text += ` : colle ce message entier dans « Message d’invitation reçu » pour récupérer mon programme.\n\n${code}`;
  } else {
    text += '.';
  }
  await shareText(text, 'PrimeLift');
}

function importCodeView() {
  return `${sheetBar('<button type="button" class="link" data-action="close-sheet">Annuler</button>', 'Programme reçu')}
    <p class="muted small pad">Colle le message d’invitation reçu (en entier, le code est à la fin). Les séances et exercices s’ajoutent à ton programme ; rien n’est effacé.</p>
    <textarea class="input" id="code-input" rows="6" placeholder="Colle le message ici"></textarea>
    <button type="button" class="btn btn-primary btn-block" data-action="import-code-go">Importer le programme</button>
    <button type="button" class="btn btn-ghost btn-block" data-action="import-file">Ou choisir un fichier .json</button>`;
}

on({
  'hide-install': () => { sessionStorage.setItem('primelift.hideInstall', '1'); refresh(); },
  'ob-create': async () => {
    const name = $('#ob-name')?.value.trim();
    if (!name) return toast('Indique ton prénom');
    const code = $('#ob-code')?.value.trim();
    createProfile(name, { program: !code && $('#ob-program')?.checked });
    let msg = `Bienvenue ${name} !`;
    if (code) {
      try { msg = await importFromText(code); } catch (e) { msg = `Profil créé, mais ${e.message}`; }
    }
    closeAllSheets();
    actions['go-tab']({ dataset: { tab: 'home' } });
    toast(msg);
  },
  'profile-new': () => openSheet(() => `${sheetBar('<button type="button" class="link" data-action="close-sheet">Annuler</button>', 'Nouveau profil')}
    ${profileFields()}
    <button type="button" class="btn btn-primary btn-block" data-action="ob-create">Créer le profil</button>`),
  'profile-switch': (el) => {
    if (data()?.activeWorkout && el.dataset.id !== profile().id) toast('La séance en cours reste sur l’autre profil');
    switchProfile(el.dataset.id);
    refresh();
    toast(`Profil : ${profile().name}`);
  },
  'profile-rename': async () => {
    const name = await promptSheet('Renommer le profil', profile().name);
    if (!name?.trim()) return;
    profile().name = name.trim();
    save();
    refresh();
  },
  'profile-delete': async () => {
    const p = profile();
    const ok = await confirmSheet(`Supprimer le profil « ${p.name} » ?`,
      'Toutes ses séances, son programme et ses mesures seront effacés de cet appareil. Fais une sauvegarde avant si besoin.');
    if (!ok) return;
    deleteProfile(p.id);
    refresh();
    toast('Profil supprimé');
  },
  invite: (el) => invite(!!el.dataset.program).catch((e) => toast(e.message)),
  'import-code': () => openSheet(importCodeView),
  'import-code-go': async () => {
    try {
      const msg = await importFromText($('#code-input').value);
      closeSheet();
      refresh();
      toast(msg);
    } catch (e) {
      toast(e.message);
    }
  },
  'open-sports': () => openSports(),
  'export-profile': () => shareJSON(exportProfile(), `primelift-${slug(profile().name)}-${fileDate()}.json`),
  'export-program': () => shareJSON(exportProgram(), `primelift-programme-${slug(profile().name)}.json`),
  'export-backup': () => shareJSON(exportBackup(), `primelift-sauvegarde-${fileDate()}.json`),
  'import-file': async () => {
    try {
      const obj = await pickJSONFile();
      if (obj.kind === 'backup' && profiles().length
        && !(await confirmSheet('Restaurer la sauvegarde ?', 'Tous les profils actuels de cet iPhone seront remplacés.', 'Restaurer'))) return;
      const msg = importPayload(obj);
      closeAllSheets();
      refresh();
      toast(msg);
    } catch (e) {
      toast(e.message);
    }
  },
});
