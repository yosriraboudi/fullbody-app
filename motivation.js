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
  }
}

function allRecords() {
  const list = [];
  Object.keys(PROGRAM).forEach((k) => PROGRAM[k].exercises.forEach((ex) => {
    let best = null, date = null;
    finished().forEach((s) => { const b = bestOfSets(ex, s.ex[ex.id]); if (b && betterSet(ex, b, best)) { best = b; date = s.date; } });
    if (best) list.push({ ex, type: k, best, date });
  }));
  return list;
}

/* ---------- Bilan de fin de séance ---------- */
function sessionStats(s) {
  let volume = 0, sets = 0, reps = 0;
  PROGRAM[s.type].exercises.forEach((ex) => (s.ex[ex.id] || []).filter((r) => r.done).forEach((r) => {
    sets++;
    if (ex.unit === 'reps') reps += num(r.r) || 0;
    if (ex.load && ex.unit === 'reps') volume += (num(r.w) || 0) * (num(r.r) || 0) * (ex.side ? 2 : 1);
  }));
  const dur = s.finishedAt ? Math.round((new Date(s.finishedAt) - new Date(s.startedAt)) / 60000) : null;
  return { volume: Math.round(volume), sets, reps, dur: dur != null && dur < 300 ? dur : null };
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
      <div class="stat"><b>${st.dur != null ? st.dur : '–'}</b><span>minutes</span></div>
      <div class="stat"><b>${fmtInt(st.volume)}</b><span>kg soulevés</span></div>
      <div class="stat"><b>${st.sets}</b><span>séries</span></div>
    </div>
    ${cmp}
    <h2>Records battus</h2>
    ${recs.length ? `<div class="card">${recs.map((r) => `<div class="rec-row"><span>🏆</span><div><b>${r.ex.name}</b><div class="muted">${setLabel(r.ex, r.cur)} · avant ${setLabel(r.ex, r.prev)}</div></div></div>`).join('')}</div>`
      : '<p class="muted">Pas de record cette fois. Ils viendront en ajoutant un peu de poids ou une rep !</p>'}
    <div style="height:14px"></div>
    <button class="btn block big" id="summaryDone">Super, retour à l’accueil</button>`;
  document.getElementById('summaryDone').addEventListener('click', () => { summaryId = null; tab = 'today'; render(); });
}
let summaryId = null;

/* ---------- Rappels (Google Agenda) ---------- */
function reminderSettings() { return { session: '20:00', morning: '08:00', ...(data.reminders || {}) }; }
function nextProgramMonday() {
  const t = today();
  const base = data.startDate > t ? data.startDate : t;
  return mondayOf(base) < base ? addDays(mondayOf(base), 7) : mondayOf(base);
}
function gcalLink(title, details, hhmm, minutes) {
  const day = nextProgramMonday().replace(/-/g, '');
  const [h, m] = hhmm.split(':').map(Number);
  const end = new Date(2000, 0, 1, h, m + minutes);
  const t1 = `${day}T${pad(h)}${pad(m)}00`, t2 = `${day}T${pad(end.getHours())}${pad(end.getMinutes())}00`;
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Africa/Tunis';
  const q = new URLSearchParams({ action: 'TEMPLATE', text: title, details, dates: `${t1}/${t2}`, recur: 'RRULE:FREQ=WEEKLY;BYDAY=MO,WE,FR', ctz: tz });
  return `https://calendar.google.com/calendar/render?${q.toString()}`;
}
function remindersCard() {
  const r = reminderSettings();
  const appUrl = location.origin + location.pathname;
  return `<div class="card"><h3>⏰ Rappels des séances</h3>
    <p class="muted">L’app ne peut pas t’envoyer de notification quand elle est fermée. On crée donc les rappels dans <b>Google Agenda</b>, qui te préviendra lundi, mercredi et vendredi.</p>
    <div class="grid2"><div><label class="lbl">Heure de la séance</label><input class="inp" type="time" id="remSession" value="${r.session}"></div>
    <div><label class="lbl">Rappel du matin</label><input class="inp" type="time" id="remMorning" value="${r.morning}"></div></div>
    <div style="height:12px"></div>
    <a class="btn block" target="_blank" rel="noopener" href="${gcalLink('🏋️ Séance Full Body', 'Ouvre l’app : ' + appUrl, r.session, 60)}">1. Ajouter la séance de ${r.session.replace(':', 'h')}</a>
    <p class="muted">Dans Google Agenda, vérifie que la notification est réglée sur <b>30 minutes avant</b>, puis enregistre.</p>
    <a class="btn block ghost" target="_blank" rel="noopener" href="${gcalLink('💪 Séance ce soir à ' + r.session.replace(':', 'h'), 'Prépare ton sac ! ' + appUrl, r.morning, 15)}">2. Ajouter le rappel de ${r.morning.replace(':', 'h')}</a>
    <p class="muted">Pour celui-ci, choisis la notification <b>au moment de l’événement</b>.</p></div>`;
}
function bindReminders() {
  ['remSession', 'remMorning'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('change', () => {
      data.reminders = { ...reminderSettings(), [id === 'remSession' ? 'session' : 'morning']: el.value };
      save();
      renderSettings();
    });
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
  const json = JSON.stringify(data, null, 2);
  const name = `fullbody-sauvegarde-${today()}.json`;
  const file = new File([json], name, { type: 'application/json' });
  let shared = false;
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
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
    html += `<div class="banner action" id="bnBackup"><span>💾</span><div><b>Sauvegarde de la semaine</b><br><span class="muted">Un appui, puis choisis Google Drive.</span></div><button class="btn small">Sauvegarder</button></div>`;
  }
  if (photoDue()) {
    html += `<div class="banner action" id="bnPhoto"><span>📸</span><div><b>Photo de ${fmtMonth(monthKey(t))}</b><br><span class="muted">Pour voir ta transformation.</span></div><button class="btn small ghost">Ouvrir</button></div>`;
  }
  return html;
}
function bindBanners() {
  const b = document.getElementById('bnBackup');
  if (b) b.addEventListener('click', exportData);
  const p = document.getElementById('bnPhoto');
  if (p) p.addEventListener('click', () => { tab = 'progress'; render(); setTimeout(() => { const el = document.getElementById('photosBox'); if (el) el.scrollIntoView({ behavior: 'smooth' }); }, 300); });
}
