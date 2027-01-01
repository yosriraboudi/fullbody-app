'use strict';
// Fonctions de motivation : records, bilan de séance, rappels agenda, sauvegarde, photos.
// Ce fichier est chargé avant app.js ; il utilise ses variables (data, PROGRAM…) au moment de l'appel.

/* ---------- Petite notification à l'écran ---------- */
function toast(html, ms = 2800) {
  let el = document.getElementById('toast');
  if (!el) { el = document.createElement('div'); el.id = 'toast'; document.body.appendChild(el); }
  el.innerHTML = html;
  el.classList.remove('show');
  void el.offsetWidth;
  el.classList.add('show');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove('show'), ms);
}

/* ---------- Records personnels ---------- */
// Meilleure série d'un exercice : poids le plus lourd, puis le plus de reps à ce poids.
// Pour les exercices sans charge : le plus de reps (ou de secondes / mètres).
function betterSet(ex, a, b) {
  if (!b) return true;
  if (ex.load) {
    const wa = num(a.w) || 0, wb = num(b.w) || 0;
    if (wa !== wb) return wa > wb;
    return (num(a.r) || 0) > (num(b.r) || 0);
  }
  return (num(a.r) || 0) > (num(b.r) || 0);
}
function bestOfSets(ex, sets) {
  let best = null;
  (sets || []).filter((r) => r.done && num(r.r) != null).forEach((r) => { if (betterSet(ex, r, best)) best = r; });
  return best;
}
// Meilleure série avant une séance donnée (séances terminées plus anciennes).
function bestBefore(exId, session) {
  const ex = findEx(exId);
  let best = null, date = null;
  finished().filter((s) => s.id !== session.id && (s.date + s.startedAt) < (session.date + session.startedAt)).forEach((s) => {
    const b = bestOfSets(ex, s.ex[exId]);
    if (b && betterSet(ex, b, best)) { best = b; date = s.date; }
  });
  return best ? { set: best, date } : null;
}
// Records battus pendant une séance (il faut un historique : la toute première fois ne compte pas).
function sessionRecords(session) {
  const out = [];
  PROGRAM[session.type].exercises.forEach((ex) => {
    const prev = bestBefore(ex.id, session);
    const cur = bestOfSets(ex, session.ex[ex.id]);
    if (prev && cur && betterSet(ex, cur, prev.set)) out.push({ ex, cur, prev: prev.set });
  });
  return out;
}
const setLabel = (ex, r) => (ex.load ? `${fmtNum(num(r.w) || 0)} kg × ${r.r}` : `${r.r} ${unitLabel(ex)}`);

// Appelée quand une série vient d'être cochée.
function checkRecord(session, ex, set) {
  const prev = bestBefore(ex.id, session);
  if (!prev) return;
  // record seulement si cette série est aussi la meilleure de la séance (pas de double alerte)
  const others = session.ex[ex.id].filter((r) => r !== set && r.done);
  if (others.some((r) => !betterSet(ex, set, r) && betterSet(ex, r, prev.set))) return;
  if (betterSet(ex, set, prev.set)) {
    toast(`🏆 <b>Nouveau record !</b><br>${ex.name} : ${setLabel(ex, set)}<br><span>Avant : ${setLabel(ex, prev.set)}</span>`, 3800);
    if (navigator.vibrate) navigator.vibrate([80, 60, 80, 60, 200]);
    trophyFx();
  }
}

/* ---------- Bilan de fin de séance ---------- */
function sessionStats(s) {
  let volume = 0, sets = 0, reps = 0;
  PROGRAM[s.type].exercises.forEach((ex) => (s.ex[ex.id] || []).filter((r) => r.done).forEach((r) => {
    sets++;
    if (ex.unit === 'reps') reps += num(r.r) || 0;
    if (ex.load && ex.unit === 'reps') volume += (num(r.w) || 0) * (num(r.r) || 0) * (ex.side ? 2 : 1);
  }));
  return { volume: Math.round(volume), sets, reps, dur: sessionMinutes(s) };
}
// Durée en minutes. Si « Terminer » a été touché longtemps après la dernière série cochée,
// on s'arrête à cette série. Au-delà de 5 h, l'heure de fin n'est pas fiable : null.
function sessionMinutes(s) {
  if (s.minutes) return s.minutes; // durée écrite à la main
  if (!s.finishedAt) return null;
  const forgot = s.lastSetAt && new Date(s.finishedAt) - new Date(s.lastSetAt) > 20 * 60000;
  const dur = Math.round((new Date(forgot ? s.lastSetAt : s.finishedAt) - new Date(s.startedAt)) / 60000);
  return dur < 300 ? dur : null;
}
function previousSameType(s) {
  const list = finished().filter((x) => x.type === s.type && x.id !== s.id && (x.date + x.startedAt) < (s.date + s.startedAt));
  return list[list.length - 1] || null;
}
const fmtInt = (n) => n.toLocaleString('fr-FR');

function renderSummary(s) {
  const c = colorOf(s.type);
  setAccent(c);
  $title.textContent = 'Bilan de séance';
  $subtitle.textContent = `${PROGRAM[s.type].name} · ${fmtDate(s.date)}`;
  const st = sessionStats(s);
  const prev = previousSameType(s);
  const pst = prev ? sessionStats(prev) : null;
  const recs = sessionRecords(s);
  let cmp = '';
  if (pst && pst.volume > 0) {
    const d = Math.round(((st.volume - pst.volume) / pst.volume) * 100);
    cmp = `<div class="cmp ${d >= 0 ? 'up' : 'down'}">${d >= 0 ? '📈' : '📉'} <b>${d >= 0 ? '+' : ''}${d} %</b> de volume par rapport à ta dernière séance ${s.type} (${fmtShort(prev.date)} : ${fmtInt(pst.volume)} kg)</div>`;
  } else {
    cmp = `<div class="cmp">C’est ta première séance ${s.type} : elle sert de point de départ. La prochaine fois, on compare !</div>`;
  }
  const msg = recs.length ? 'Séance record ! 🔥' : (pst && st.volume >= pst.volume ? 'Tu progresses, continue ! 💪' : 'Séance faite, c’est ça qui compte ! 💪');
  $view.innerHTML = `
    <div class="hero" style="--c:${c}"><div class="hero-top"><div class="hero-letter">${s.type}</div><div><div class="hero-title">${msg}</div><div class="hero-text">${PROGRAM[s.type].name} terminée</div></div></div></div>
    <div class="stats">
      <div class="stat"><b ${st.dur != null ? `data-count="${st.dur}"` : ''}>${st.dur != null ? 0 : '–'}</b><span>minutes</span></div>
      <div class="stat"><b data-count="${st.volume}">0</b><span>kg soulevés</span></div>
      <div class="stat"><b data-count="${st.sets}">0</b><span>séries</span></div>
    </div>
    ${cmp}
    ${streakCard()}
    <h2>Records battus</h2>
    ${recs.length ? `<div class="card">${recs.map((r) => `<div class="rec-row"><span>🏆</span><div><b>${r.ex.name}</b><div class="muted">${setLabel(r.ex, r.cur)} · avant ${setLabel(r.ex, r.prev)}</div></div></div>`).join('')}</div>`
      : '<p class="muted">Pas de record cette fois. Ils viendront en ajoutant un peu de poids ou une rep !</p>'}
    <div style="height:14px"></div>
    <button class="btn block big" id="summaryDone">Super, retour à l’accueil</button>`;
  countUp($view);
  if (!celebrated.has(s.id)) { celebrated.add(s.id); setTimeout(() => confetti({ colors: [c, c, '#ffffff', '#facc15'] }), 250); }
  document.getElementById('summaryDone').addEventListener('click', () => { summaryId = null; tab = 'today'; render(); });
}
let summaryId = null;
const celebrated = new Set();

/* ---------- Notifications de rappel ---------- */
// L'app crée ses propres clés et l'abonnement du téléphone, puis donne un code à coller
// une seule fois dans les secrets GitHub (PUSH_CONFIG). La tâche GitHub envoie ensuite les rappels.
const REPO_URL = 'https://github.com/yosriraboudi/fullbody-app';
function reminderSettings() { return { session: '20:00', morning: '08:00' }; }
const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

async function enableNotifications() {
  if (!('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) {
    alert('Ce navigateur ne gère pas les notifications. Ouvre l’app installée depuis Chrome.'); return;
  }
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') { alert('Notifications refusées. Autorise-les dans les réglages du téléphone pour cette app.'); return; }
  const reg = await navigator.serviceWorker.ready;
  const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const pub = await crypto.subtle.exportKey('raw', kp.publicKey);
  const jwk = await crypto.subtle.exportKey('jwk', kp.privateKey);
  const old = await reg.pushManager.getSubscription();
  if (old) await old.unsubscribe();
  const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: new Uint8Array(pub) });
  const cfg = { subscription: sub.toJSON(), publicKey: b64url(pub), privateKey: jwk.d };
  data.push = { code: btoa(JSON.stringify(cfg)), date: today() };
  save();
  reg.showNotification('Full Body 💪', { body: 'Voici à quoi ressembleront tes rappels.', icon: 'icons/icon-192.png' });
  renderSettings();
}

const APK_URL = `${REPO_URL}/releases/download/android/FullBody.apk`;
const IS_APK = !!window.AndroidApp;

// Appli Android : les rappels sont programmés dans le téléphone (aucun réglage GitHub nécessaire).
function apkRemindersCard() {
  let allowed = true;
  try { allowed = window.AndroidApp.notificationsAllowed(); } catch (e) { /* ancienne version */ }
  let times = null;
  try { times = JSON.parse(window.AndroidApp.getTimes()); } catch (e) { /* APK plus ancien */ }
  const [t1, t2] = times || ['12:00', '19:30'];
  const hh = (t) => t.replace(':', 'h');
  let next = null;
  try { next = JSON.parse(window.AndroidApp.nextReminder()); } catch (e) { /* APK d'avant le 14/12 : pas d'info */ }
  let nextLine = '<p class="muted">Mets à jour l’appli pour voir l’heure du prochain rappel : <a href="' + APK_URL + '" target="_blank" rel="noopener">télécharger la dernière version</a>.</p>';
  if (next && next.at) {
    const d = new Date(next.at);
    const isToday = isoDate(d) === today();
    const day = isToday ? 'aujourd’hui' : d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'numeric' });
    const pause = pauseAt(isoDate(d));
    // Pendant la pause, le téléphone se réveille mais n'affiche rien : on annonce la reprise.
    nextLine = pause ? `<div class="ok-line">⏸ Pas de rappel pendant la pause. Reprise ${fmtDate(addDays(pause.to, 1))}.</div>`
      : `<div class="ok-line">⏰ Prochain rappel : ${day} à ${pad(d.getHours())}:${pad(d.getMinutes())}</div>`
      + (next.exact ? '' : `<p class="muted"><b>Heure approximative</b> : autorise les alarmes exactes pour l’appli. <button class="btn ghost" id="apkExact">Autoriser</button></p>`);
  }
  return `<div class="card"><h3>🔔 Notifications de rappel</h3>
    <p class="muted">Lundi, mercredi et vendredi : un rappel <b>à ${hh(t1)}</b> et un autre <b>à ${hh(t2)}</b>. Mardi, jeudi et samedi : rappel de rattrapage aux mêmes heures, seulement si la séance de la veille n’a pas été faite.</p>
    ${times ? `<div class="sheet-h">Heures des rappels</div>
    <div class="btn-row"><input class="inp" type="time" id="apkT1" value="${t1}"><input class="inp" type="time" id="apkT2" value="${t2}"></div>
    <div style="height:8px"></div>
    <button class="btn block ghost" id="apkSaveTimes">Enregistrer les heures</button>
    <div style="height:10px"></div>` : ''}
    ${allowed ? `<div class="ok-line">✓ Rappels programmés dans le téléphone, même en veille</div>`
      : `<p class="muted"><b>Notifications bloquées.</b> Autorise-les dans les réglages de l’appli.</p>`}
    ${nextLine}
    <div class="btn-row"><button class="btn" id="apkTest">Tester (dans 1 min)</button><button class="btn ghost" id="apkSettings">Réglages de l’appli</button></div>
    <p class="muted">Pour le test : appuie, verrouille ton téléphone et attends 1 minute.</p>
  </div>`;
}

function remindersCard() {
  if (IS_APK) return apkRemindersCard();
  const p = data.push;
  const on = p && 'Notification' in window && Notification.permission === 'granted';
  return `<div class="card"><h3>🔔 Notifications de rappel</h3>
    <p class="muted">Lundi, mercredi et vendredi : un rappel <b>à 12h</b> et un autre <b>à 19h30</b>, 30 minutes avant ta séance de 20h.</p>
    <p class="muted">📱 Rappels plus fiables (même en veille) avec <a href="${APK_URL}" target="_blank" rel="noopener">l’appli Android</a>.</p>
    ${!on ? `<button class="btn block" id="pushOn">Activer les notifications</button>` : `
      <div class="ok-line">✓ Notifications activées sur ce téléphone</div>
      <div class="sheet-h">Dernière étape (une seule fois)</div>
      <ol class="steps">
        <li>Appuie sur <b>Copier le code</b>.</li>
        <li>Ouvre <a href="${REPO_URL}/settings/secrets/actions/new" target="_blank" rel="noopener">la page des secrets GitHub</a>.</li>
        <li>Dans <b>Name</b>, écris <code>PUSH_CONFIG</code>. Dans <b>Secret</b>, colle le code. Appuie sur <b>Add secret</b>.</li>
        <li>Pour tester : ouvre <a href="${REPO_URL}/actions/workflows/rappels.yml" target="_blank" rel="noopener">la tâche « Rappels de séance »</a>, puis <b>Run workflow</b>. Tu dois recevoir une notification.</li>
      </ol>
      <textarea class="inp code" id="pushCode" readonly>${p.code}</textarea>
      <div style="height:8px"></div>
      <div class="btn-row"><button class="btn" id="pushCopy">Copier le code</button><button class="btn ghost" id="pushOn">Recréer</button></div>
      <p class="muted">Ce code est personnel : ne le partage pas. « Recréer » génère un nouveau code (à recoller dans GitHub).</p>`}
  </div>`;
}
function bindReminders() {
  const t = document.getElementById('apkTest');
  if (t) t.addEventListener('click', () => { window.AndroidApp.testReminder(60); toast('⏱️ Notification de test dans 1 minute'); });
  const sv = document.getElementById('apkSaveTimes');
  if (sv) sv.addEventListener('click', () => {
    const a = document.getElementById('apkT1').value, b = document.getElementById('apkT2').value;
    if (!a || !b) { toast('Choisis les 2 heures'); return; }
    window.AndroidApp.setTimes(a, b);
    toast('⏰ Heures des rappels enregistrées');
    renderSettings();
  });
  const ex = document.getElementById('apkExact');
  if (ex) ex.addEventListener('click', () => window.AndroidApp.allowExactAlarms());
  const st = document.getElementById('apkSettings');
  if (st) st.addEventListener('click', () => window.AndroidApp.openAppSettings());
  const on = document.getElementById('pushOn');
  if (on) on.addEventListener('click', () => {
    if (data.push && !confirm('Créer un nouveau code ? Il faudra le recoller dans GitHub.')) return;
    enableNotifications().catch((e) => alert('Impossible d’activer les notifications : ' + e.message));
  });
  const cp = document.getElementById('pushCopy');
  if (cp) cp.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(data.push.code); toast('📋 Code copié !'); }
    catch (e) { const t = document.getElementById('pushCode'); t.select(); document.execCommand('copy'); toast('📋 Code copié !'); }
  });
}

/* ---------- Sauvegarde ---------- */
const BACKUP_KEY = 'fullbody-backup-v1';
// Copie de secours interne, mise à jour au plus une fois par jour.
function backupSnapshot() {
  try {
    const b = JSON.parse(localStorage.getItem(BACKUP_KEY) || 'null');
    if (b && b.day === today()) return;
    if (!data.sessions.length && !data.body.length) return;
    localStorage.setItem(BACKUP_KEY, JSON.stringify({ day: today(), data }));
  } catch (e) { /* stockage plein : on ignore */ }
}
function restoreFromBackup() {
  try { const b = JSON.parse(localStorage.getItem(BACKUP_KEY) || 'null'); return b && b.data && Array.isArray(b.data.sessions) ? b.data : null; } catch (e) { return null; }
}
async function exportData() {
  const { push, ...rest } = data;
  const json = JSON.stringify(rest, null, 2);
  const name = `fullbody-sauvegarde-${today()}.json`;
  const file = new File([json], name, { type: 'application/json' });
  let shared = false;
  if (IS_APK) { window.AndroidApp.shareFile(name, json); shared = true; }
  else if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'Sauvegarde Full Body' }); shared = true; } catch (e) { if (e.name === 'AbortError') return; }
  }
  if (!shared) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  data.lastExport = today();
  save();
  toast('💾 Sauvegarde faite !');
  render();
}
function backupDue() {
  if (!data.sessions.some((s) => s.finished)) return false;
  return !data.lastExport || daysBetween(data.lastExport, today()) >= 7;
}

/* ---------- Photos de progression (stockées sur le téléphone) ---------- */
const monthKey = (s) => s.slice(0, 7);
const fmtMonth = (k) => new Date(+k.slice(0, 4), +k.slice(5, 7) - 1, 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
function photoDB() {
  return new Promise((res, rej) => {
    const r = indexedDB.open('fullbody-photos', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('photos', { keyPath: 'month' });
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function photoTx(mode, fn) {
  const db = await photoDB();
  return new Promise((res, rej) => {
    const tx = db.transaction('photos', mode);
    const out = fn(tx.objectStore('photos'));
    tx.oncomplete = () => res(out && out.result !== undefined ? out.result : undefined);
    tx.onerror = () => rej(tx.error);
  });
}
const listPhotos = () => photoTx('readonly', (st) => st.getAll()).then((l) => (l || []).sort((a, b) => a.month.localeCompare(b.month)));
const putPhoto = (p) => photoTx('readwrite', (st) => st.put(p));
const deletePhoto = (month) => photoTx('readwrite', (st) => st.delete(month));

// Réduit la photo (1080 px max) pour économiser la place.
function compressImage(file) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => {
      const max = 1080, k = Math.min(1, max / Math.max(img.width, img.height));
      const cv = document.createElement('canvas');
      cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(img.src);
      cv.toBlob((b) => (b ? res(b) : rej(new Error('photo'))), 'image/jpeg', 0.82);
    };
    img.onerror = rej;
    img.src = URL.createObjectURL(file);
  });
}
function weightForMonth(k) {
  const l = data.body.filter((b) => monthKey(b.date) === k).sort((a, b) => a.date.localeCompare(b.date));
  return l.length ? l[l.length - 1].weight : null;
}
let photoUrls = [];
async function renderPhotos() {
  const box = document.getElementById('photosBox');
  if (!box) return;
  let photos = [];
  try { photos = await listPhotos(); } catch (e) { box.innerHTML = '<p class="muted">Les photos ne sont pas disponibles sur ce navigateur.</p>'; return; }
  photoUrls.forEach((u) => URL.revokeObjectURL(u));
  photoUrls = [];
  const url = (p) => { const u = URL.createObjectURL(p.blob); photoUrls.push(u); return u; };
  const cur = monthKey(today());
  const has = photos.some((p) => p.month === cur);
  let html = `<p class="muted">Une photo par mois, toujours au même endroit et avec la même lumière. Elles restent uniquement sur ton téléphone.</p>
    <label class="btn block ${has ? 'ghost' : ''}">📸 ${has ? 'Remplacer' : 'Ajouter'} la photo de ${fmtMonth(cur)}<input type="file" accept="image/*" id="photoInput" class="hidden"></label>`;
  if (photos.length >= 2) {
    const a = photos[0], b = photos[photos.length - 1];
    const wa = weightForMonth(a.month), wb = weightForMonth(b.month);
    html += `<div class="sheet-h">Avant / Maintenant</div><div class="compare">
      <figure><img src="${url(a)}" alt=""><figcaption>${fmtMonth(a.month)}${wa ? ` · ${fmtNum(wa)} kg` : ''}</figcaption></figure>
      <figure><img src="${url(b)}" alt=""><figcaption>${fmtMonth(b.month)}${wb ? ` · ${fmtNum(wb)} kg` : ''}</figcaption></figure></div>`;
  }
  if (photos.length) {
    html += `<div class="sheet-h">Tous les mois</div><div class="photo-grid">${photos.slice().reverse().map((p) => {
      const w = weightForMonth(p.month);
      return `<figure><img src="${url(p)}" alt=""><figcaption>${fmtMonth(p.month)}${w ? `<br>${fmtNum(w)} kg` : ''}</figcaption><button class="photo-del" data-delphoto="${p.month}" aria-label="Supprimer">✕</button></figure>`;
    }).join('')}</div>`;
  }
  box.innerHTML = html;
  document.getElementById('photoInput').addEventListener('change', async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      const blob = await compressImage(f);
      await putPhoto({ month: cur, date: today(), blob });
      data.lastPhotoMonth = cur; save();
      toast('📸 Photo du mois enregistrée !');
      renderPhotos();
    } catch (err) { alert('Impossible d’enregistrer cette photo.'); }
  });
  box.querySelectorAll('[data-delphoto]').forEach((b) => b.addEventListener('click', async () => {
    if (!confirm(`Supprimer la photo de ${fmtMonth(b.dataset.delphoto)} ? Elle ne pourra pas être récupérée.`)) return;
    await deletePhoto(b.dataset.delphoto);
    renderPhotos();
  }));
}
const photoDue = () => data.sessions.some((s) => s.finished) && data.lastPhotoMonth !== monthKey(today());

/* ---------- Bandeaux de l'accueil ---------- */
function motivationBanners() {
  let html = '';
  const t = today();
  const type = typeForDate(t);
  const r = reminderSettings();
  if (type && !finished().some((s) => s.date === t) && !inProgress()) {
    html += `<div class="banner"><span>⏰</span><div>Séance <b>${type}</b> ce soir à <b>${r.session.replace(':', 'h')}</b>. Prépare ton sac !</div></div>`;
  }
  if (backupDue()) {
    html += `<div class="banner action" id="bnBackup"><span>💾</span><div><b>Sauvegarde de la semaine</b><span class="muted bn-sub"><br>Un appui, puis choisis Google Drive.</span></div><button class="btn small">Sauvegarder</button></div>`;
  }
  if (photoDue()) {
    html += `<div class="banner action" id="bnPhoto"><span>📸</span><div><b>Photo de ${fmtMonth(monthKey(t))}</b><span class="muted bn-sub"><br>Pour voir ta transformation.</span></div><button class="btn small ghost">Ouvrir</button></div>`;
  }
  return html ? `<div class="banners">${html}</div>` : '';
}
function bindBanners() {
  const b = document.getElementById('bnBackup');
  if (b) b.addEventListener('click', exportData);
  const p = document.getElementById('bnPhoto');
  if (p) p.addEventListener('click', () => { tab = 'progress'; progTab = 'body'; render(); setTimeout(() => { const el = document.getElementById('photosBox'); if (el) el.scrollIntoView({ behavior: 'smooth' }); }, 300); });
}
