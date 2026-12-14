'use strict';

/* ---------- Données ---------- */
const STORAGE_KEY = 'fullbody-data-v1';
const DEFAULT_START = '2026-12-14';

function load() {
  try {
    const d = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (d && Array.isArray(d.sessions)) return { startDate: DEFAULT_START, body: [], ...d };
  } catch (e) { /* données illisibles : on essaie la copie de secours */ }
  const b = restoreFromBackup();
  if (b) return { startDate: DEFAULT_START, body: [], ...b };
  return { startDate: DEFAULT_START, sessions: [], body: [] };
}
let data = load();
function save() { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); backupSnapshot(); syncSwState(); }

// Petit résumé lu par le service worker : il sait ainsi si une séance ratée a été rattrapée
// (pour n'afficher le rappel de rattrapage que si c'est nécessaire).
// Dans l'appli Android (APK), le même résumé est donné au téléphone, qui programme lui-même les rappels.
function syncSwState() {
  const since = addDays(today(), -10);
  const done = data.sessions.filter((s) => s.finished && s.date >= since).map((s) => ({ d: s.date, t: s.type }));
  const json = JSON.stringify({ startDate: data.startDate, done });
  if (window.AndroidApp) { try { window.AndroidApp.setState(json); } catch (e) { /* ignore */ } }
  if (!('caches' in window)) return;
  caches.open('fullbody-state').then((c) => c.put('./etat.json', new Response(json, { headers: { 'Content-Type': 'application/json' } }))).catch(() => {});
}

/* ---------- Dates ---------- */
const pad = (n) => String(n).padStart(2, '0');
const isoDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseDate = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const today = () => isoDate(new Date());
const addDays = (s, n) => { const d = parseDate(s); d.setDate(d.getDate() + n); return isoDate(d); };
const daysBetween = (a, b) => Math.round((parseDate(b) - parseDate(a)) / 86400000);
const fmtDate = (s) => parseDate(s).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
const fmtShort = (s) => parseDate(s).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
const mondayOf = (s) => { const d = parseDate(s); const wd = (d.getDay() + 6) % 7; d.setDate(d.getDate() - wd); return isoDate(d); };
const fmtNum = (n) => String(n).replace('.', ',');
const num = (v) => { if (v === '' || v == null) return null; const n = parseFloat(String(v).replace(',', '.')); return isNaN(n) ? null : n; };

function typeForDate(s) {
  const wd = parseDate(s).getDay();
  return Object.keys(PROGRAM).find((k) => PROGRAM[k].day === wd) || null;
}
function weekIndex(s) { return Math.floor(daysBetween(data.startDate, s) / 7) + 1; }

/* ---------- Séances ---------- */
const finished = () => data.sessions.filter((s) => s.finished).sort((a, b) => (a.date + a.startedAt).localeCompare(b.date + b.startedAt));
const inProgress = () => data.sessions.find((s) => !s.finished);
const findEx = (id) => { for (const k in PROGRAM) { const e = PROGRAM[k].exercises.find((x) => x.id === id); if (e) return e; } return null; };

function lastSetsFor(exId, excludeId) {
  const list = finished().filter((s) => s.id !== excludeId && s.ex[exId] && s.ex[exId].some((r) => r.done));
  return list.length ? { session: list[list.length - 1], sets: list[list.length - 1].ex[exId] } : null;
}

// Règle du programme : haut de la fourchette sur les 3 séries → on ajoute du poids.
function advice(ex, last) {
  if (!last) return { text: 'Première fois : choisis une charge où tu t’arrêtes à 1–2 reps de l’échec.', weight: null, up: false };
  const sets = last.sets.filter((r) => r.done);
  const w = num(last.sets[0].w);
  const allTop = sets.length >= SETS_PER_EXERCISE && sets.every((r) => (num(r.r) || 0) >= ex.max);
  if (allTop) {
    if (ex.load && w != null) {
      const inc = 2.5;
      const range = ex.lower ? '+2,5 à 5 kg' : '+1 à 2,5 kg';
      return { text: `Haut de la fourchette atteint sur les 3 séries : ajoute du poids (${range}). Essaie ${fmtNum(w + inc)} kg.`, weight: w + inc, up: true };
    }
    return { text: 'Haut de la fourchette atteint : rends l’exercice plus difficile (plus lent, plus long ou avec une charge).', weight: w, up: true };
  }
  if (ex.load && w != null) return { text: `Garde ${fmtNum(w)} kg et essaie de faire plus de reps qu’avant.`, weight: w, up: false };
  return { text: 'Essaie de faire un peu plus que la dernière fois.', weight: null, up: false };
}

function newSession(type, date) {
  const s = { id: String(Date.now()), type, date: date || today(), startedAt: new Date().toISOString(), finished: false, ex: {} };
  PROGRAM[type].exercises.forEach((e) => { s.ex[e.id] = Array.from({ length: SETS_PER_EXERCISE }, () => ({ w: '', r: '', done: false })); });
  data.sessions.push(s);
  save();
  return s;
}

const unitLabel = (ex) => (ex.unit === 's' ? 's' : ex.unit === 'm' ? 'm' : 'reps');
const targetText = (ex) => `${SETS_PER_EXERCISE} × ${ex.min === ex.max ? ex.min : ex.min + '–' + ex.max} ${unitLabel(ex)}${ex.side ? ' / ' + ex.side : ''}`;
const setsText = (ex, sets) => sets.filter((r) => r.done).map((r) => (ex.load && r.w !== '' ? `${fmtNum(r.w)} kg × ${r.r}` : `${r.r}`)).join(', ') + (ex.load ? '' : ' ' + unitLabel(ex));

/* ---------- Navigation ---------- */
let tab = 'today';
let openSessionId = null;
const expanded = new Set(); // exercices terminés que l'utilisateur a rouverts
const $view = document.getElementById('view');
const $title = document.getElementById('title');
const $subtitle = document.getElementById('subtitle');
const $back = document.getElementById('backBtn');
const ACCENT = '#a3e635';
const SESSION_COLOR = { A: ACCENT, B: ACCENT, C: ACCENT };
const colorOf = (type) => SESSION_COLOR[type] || ACCENT;

document.getElementById('tabs').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-tab]');
  if (!b) return;
  const order = ['today', 'exercises', 'history', 'progress', 'settings'];
  navDir = order.indexOf(b.dataset.tab) >= order.indexOf(tab) ? 'slide-l' : 'slide-r';
  tab = b.dataset.tab;
  openSessionId = null;
  summaryId = null;
  render();
});
$back.addEventListener('click', () => { openSessionId = null; render(); });

function setAccent(color) { document.documentElement.style.setProperty('--sc', color); }

let navDir = null;
function render() {
  document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab && !openSessionId));
  $back.classList.toggle('hidden', !openSessionId);
  const w = weekIndex(today());
  $subtitle.textContent = w < 1 ? `Début le ${fmtDate(data.startDate)}` : w > PROGRAM_WEEKS ? 'Programme de 12 semaines terminé' : `Semaine ${w} sur ${PROGRAM_WEEKS}`;
  setAccent(ACCENT);
  const dir = navDir; navDir = null;
  document.body.classList.toggle('home', tab === 'today' && !openSessionId && !summaryId);
  if (summaryId) { const ss = data.sessions.find((x) => x.id === summaryId); if (ss) { renderSummary(ss); window.scrollTo(0, 0); animateIn($view); return; } summaryId = null; }
  if (openSessionId) { renderSession(); animateIn($view); return; }
  ({ today: renderToday, exercises: renderExercises, history: renderHistory, progress: renderProgress, settings: renderSettings })[tab]();
  window.scrollTo(0, 0);
  animateIn($view, dir);
}

/* ---------- Aujourd'hui ---------- */
function ring(value, max, color, label, sub) {
  const r = 42, c = 2 * Math.PI * r, p = Math.min(1, value / max);
  return `<svg class="ring" viewBox="0 0 100 100"><circle cx="50" cy="50" r="${r}" stroke="#374151" stroke-width="10" fill="none"/>
    <circle cx="50" cy="50" r="${r}" stroke="${color}" stroke-width="10" fill="none" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - p)}" style="--c0:${c};--c1:${c * (1 - p)}" class="ring-arc" transform="rotate(-90 50 50)"/>
    <text x="50" y="50" text-anchor="middle" class="ring-big">${label}</text><text x="50" y="66" text-anchor="middle" class="ring-small">${sub}</text></svg>`;
}

const CHEERS = ['Chaque série notée, c’est du progrès.', 'La régularité bat la motivation.', 'Une séance à la fois.', 'Tu construis ton meilleur toi, une rep après l’autre.', 'Pas parfait, mais régulier.'];

function sessionHero(type, title, text, btn) {
  const c = colorOf(type);
  const ex = PROGRAM[type].exercises;
  return `<div class="hero" style="--c:${c}">
    <div class="hero-top"><div class="hero-letter">${type}</div><div><div class="hero-title">${title}</div><div class="hero-text">${text}</div></div></div>
    <div class="hero-anims">${ex.slice(0, 4).map((e) => gifImg(e.id, 'gif')).join('')}</div>
    <div class="hero-meta">${ex.length} exercices · environ 60 min</div>
    ${btn}</div>`;
}

const DAY_LONG = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];

// Jour de repos : on montre les 3 séances pour pouvoir rattraper facilement.
function restDayList(t, mon, thisWeek) {
  const y = addDays(t, -1);
  const items = Object.keys(PROGRAM).map((k) => {
    const d = addDays(mon, (PROGRAM[k].day + 6) % 7);
    const done = thisWeek.some((s) => s.type === k);
    const missed = !done && d < t && d >= data.startDate;
    let status, rank;
    if (done) { status = '✓ Faite cette semaine'; rank = 3; }
    else if (missed && d === y) { status = 'Ratée hier : fais-la aujourd’hui'; rank = 0; }
    else if (missed) { status = `À rattraper (prévue ${DAY_LONG[PROGRAM[k].day]})`; rank = 1; }
    else { status = `Prévue ${DAY_LONG[PROGRAM[k].day]}`; rank = 2; }
    return { k, done, missed, status, rank };
  }).sort((a, b) => a.rank - b.rank || a.k.localeCompare(b.k));
  const anyMissed = items.some((i) => i.missed);
  return `<div class="section-title rest-title">Jour de repos · ${anyMissed ? 'séance à rattraper' : 'envie de bouger ?'}</div>
    <div class="rest-list">${items.map((i) => `<button class="rest-card ${i.missed ? 'missed' : ''} ${i.done ? 'done' : ''}" style="--c:${colorOf(i.k)}" data-start="${i.k}">
      <b class="rest-letter">${i.done ? '✓' : i.k}</b>
      <span class="rest-txt"><span class="rest-name">${PROGRAM[i.k].name}</span><small>${i.status}</small></span>
      <span class="rest-go">${i.missed ? 'Rattraper' : i.done ? 'Refaire' : 'Commencer'} ›</span></button>`).join('')}</div>`;
}

function renderToday() {
  $title.textContent = 'Aujourd’hui';
  const t = today();
  const plannedType = typeForDate(t);
  const doneToday = finished().filter((s) => s.date === t);
  const cur = inProgress();
  let html = '';

  const mon = mondayOf(t);
  const thisWeek = finished().filter((s) => s.date >= mon && s.date <= addDays(mon, 6));

  // Série de régularité juste au-dessus de la carte de la séance du jour
  html += streakCard();

  if (cur) {
    const tot = PROGRAM[cur.type].exercises.length;
    const dn = PROGRAM[cur.type].exercises.filter((e) => cur.ex[e.id].every((r) => r.done)).length;
    html += sessionHero(cur.type, `Séance ${cur.type} en cours`, `${dn} exercice(s) sur ${tot} terminés`, `<button class="btn block big" style="--c:${colorOf(cur.type)}" data-open="${cur.id}">Reprendre la séance</button>`);
  } else if (doneToday.length) {
    html += `<div class="card center"><div class="big-emoji">🎉</div><h3>Bravo, séance terminée !</h3><p class="muted">${doneToday.map((s) => PROGRAM[s.type].name).join(', ')} faite aujourd’hui. Récupère bien.</p></div>`;
  } else if (plannedType) {
    // Jour d'entraînement : seulement la séance du jour.
    html += sessionHero(plannedType, PROGRAM[plannedType].name, `Séance prévue aujourd’hui`, `<button class="btn block big" data-start="${plannedType}">Commencer la séance ${plannedType}</button>`);
  } else {
    // Jour de repos : les 3 séances, celle à rattraper en premier.
    html += restDayList(t, mon, thisWeek);
  }

  // Semaine en cours
  const nDone = new Set(thisWeek.map((s) => s.type)).size;
  html += `<div class="card week">
    ${ring(nDone, 3, ACCENT, `${nDone}/3`, 'séances')}
    <div class="week-right"><div class="week-title">Cette semaine</div>
      <div class="week-days">${Object.keys(PROGRAM).map((k) => {
        const ok = thisWeek.some((s) => s.type === k);
        return `<div class="wd ${ok ? 'ok' : ''}" style="--c:${colorOf(k)}"><b>${ok ? '✓' : k}</b><span>${['', 'Lun', '', 'Mer', '', 'Ven'][PROGRAM[k].day]}</span></div>`;
      }).join('')}</div>
      <div class="cheer">${CHEERS[(parseDate(t).getDate()) % CHEERS.length]}</div></div></div>`;


  $view.innerHTML = greeting() + motivationBanners() + html;
  bindBanners();
  fitHome();
}

// Accueil sans défilement : on resserre l'affichage si l'écran est petit.
function fitHome() {
  const b = document.body;
  b.classList.remove('home-tight', 'home-tighter', 'home-scroll');
  const tabsH = document.getElementById('tabs').offsetHeight;
  const over = () => { const last = $view.lastElementChild; return !!last && last.getBoundingClientRect().bottom + window.scrollY > window.innerHeight - tabsH - 4; };
  if (over()) b.classList.add('home-tight');
  if (over()) b.classList.add('home-tighter');
  if (over()) b.classList.add('home-tightest');
  if (over()) b.classList.add('home-scroll'); // très petit écran : on laisse défiler plutôt que de cacher du contenu
}
window.addEventListener('resize', () => { if (document.body.classList.contains('home')) fitHome(); });

$view.addEventListener('click', (e) => {
  const start = e.target.closest('[data-start]');
  if (start) { const s = newSession(start.dataset.start); openSessionId = s.id; expanded.clear(); render(); return; }
  const open = e.target.closest('[data-open]');
  if (open) { openSessionId = open.dataset.open; expanded.clear(); render(); return; }
  const info = e.target.closest('[data-info]');
  if (info) { openSheet(info.dataset.info); return; }
  const tog = e.target.closest('[data-toggle]');
  if (tog) { const id = tog.dataset.toggle; expanded.has(id) ? expanded.delete(id) : expanded.add(id); renderSession(); }
});

/* ---------- Fiche exercice ---------- */
const $sheet = document.getElementById('sheet');
function typeOfEx(id) { return Object.keys(PROGRAM).find((k) => PROGRAM[k].exercises.some((e) => e.id === id)); }
function openSheet(id) {
  const ex = findEx(id), inf = EX_INFO[id], c = colorOf(typeOfEx(id));
  $sheet.querySelector('.sheet-body').innerHTML = `
    <div class="sheet-anim" style="--c:${c}">${gifImg(id, 'gif big')}</div>
    <div class="sheet-name">${ex.name}</div>
    <div class="chips"><span class="chip" style="--c:${c}">${targetText(ex)}</span><span class="chip">${ex.big ? 'Repos 90–120 s' : 'Repos 60 s'}</span></div>
    <div class="info-grid"><div><span>💪 Muscles</span><b>${inf.muscles}</b></div><div><span>🏋️ Matériel</span><b>${inf.gear}</b></div></div>
    <div class="sheet-h">Comment faire</div>
    <ol class="steps">${inf.steps.map((s) => `<li>${s}</li>`).join('')}</ol>
    ${ex.tip ? `<div class="tip-box">💡 Conseil du coach : ${ex.tip}</div>` : ''}
    <div class="sheet-h">Erreurs à éviter</div>
    <ul class="errors">${inf.errors.map((s) => `<li>${s}</li>`).join('')}</ul>
    <a class="btn block video" href="https://www.youtube.com/results?search_query=${encodeURIComponent(inf.video)}" target="_blank" rel="noopener">▶ Voir des vidéos de l’exercice</a>
    <p class="muted center">Il faut internet pour les vidéos.</p>
    <p class="credit">${GIF_CREDIT}</p>`;
  $sheet.classList.remove('hidden');
  requestAnimationFrame(() => $sheet.classList.add('open'));
  document.body.classList.add('noscroll');
}
function closeSheet() { $sheet.classList.remove('open'); document.body.classList.remove('noscroll'); setTimeout(() => $sheet.classList.add('hidden'), 250); }
$sheet.addEventListener('click', (e) => { if (e.target === $sheet || e.target.closest('.sheet-close')) closeSheet(); });

/* ---------- Exercices ---------- */
function renderExercises() {
  $title.textContent = 'Exercices';
  $view.innerHTML = `<p class="muted" style="margin-top:0">Touche un exercice pour voir comment le faire.</p>` + Object.keys(PROGRAM).map((k) => {
    const c = colorOf(k);
    return `<div class="section-title" style="color:${c}">${PROGRAM[k].name} · ${['', 'lundi', '', 'mercredi', '', 'vendredi'][PROGRAM[k].day]}</div><div class="ex-grid">` +
      PROGRAM[k].exercises.map((ex) => `<button class="ex-tile" data-info="${ex.id}" style="--c:${c}">${gifImg(ex.id)}<span>${ex.name}</span></button>`).join('') + '</div>';
  }).join('') + `<p class="credit">${GIF_CREDIT}</p>`;
}

/* ---------- Séance ---------- */
function renderSession() {
  const s = data.sessions.find((x) => x.id === openSessionId);
  if (!s) { openSessionId = null; return render(); }
  const prog = PROGRAM[s.type];
  const c = colorOf(s.type);
  setAccent(c);
  $title.textContent = prog.name;
  $subtitle.textContent = fmtDate(s.date) + (s.finished ? ' · terminée' : '');
  const doneEx = prog.exercises.filter((e) => s.ex[e.id].every((r) => r.done)).length;
  const firstTodo = prog.exercises.findIndex((e) => !s.ex[e.id].every((r) => r.done));

  let html = `<div class="progress-sticky"><div class="row-between"><b>${doneEx}/${prog.exercises.length} exercices</b><span class="muted">${s.finished ? 'Terminée' : doneEx === prog.exercises.length ? 'Tout est fait 💪' : 'Arrête à 1–2 reps de l’échec'}</span></div>
    <div class="bar"><div style="width:${(doneEx / prog.exercises.length) * 100}%"></div></div></div>`;

  prog.exercises.forEach((ex, i) => {
    const sets = s.ex[ex.id];
    const last = lastSetsFor(ex.id, s.id);
    const adv = advice(ex, last);
    const complete = sets.every((r) => r.done);
    const collapsed = complete && !expanded.has(ex.id);
    const current = i === firstTodo && !s.finished;
    if (collapsed) {
      html += `<div class="ex-card done" data-toggle="${ex.id}"><div class="ex-num ok">✓</div><div class="ex-main"><div class="ex-name">${ex.name}</div><div class="muted">${setsText(ex, sets)}</div></div><div class="chev">▾</div></div>`;
      return;
    }
    html += `<div class="ex-card ${current ? 'current' : ''}">
      <div class="ex-top">
        <button class="ex-thumb" data-info="${ex.id}" aria-label="Comment faire">${gifImg(ex.id)}</button>
        <div class="ex-main">
          <div class="ex-name"><span class="ex-num">${i + 1}</span>${ex.name}</div>
          <div class="ex-target">${targetText(ex)}</div>
          <button class="link-btn" data-info="${ex.id}">ℹ️ Comment faire</button>
        </div>
        ${complete ? `<div class="chev" data-toggle="${ex.id}">▴</div>` : ''}
      </div>
      ${i === 0 ? '<div class="warmup">🔥 Échauffement : 1–2 séries légères avant de commencer.</div>' : ''}
      ${last ? `<div class="ex-info">Dernière fois (${fmtShort(last.session.date)}) : <b>${setsText(ex, last.sets)}</b></div>` : ''}
      <div class="advice ${adv.up ? 'up' : ''}">${adv.up ? '⬆️ ' : ''}${adv.text}</div>
      <div class="sets">` +
      sets.map((r, j) => {
        const lastR = last && last.sets[j] ? last.sets[j].r : '';
        const wPh = adv.weight != null ? fmtNum(adv.weight) : 'kg';
        const rPh = lastR || `${ex.min}${ex.min !== ex.max ? '–' + ex.max : ''}`;
        return `<div class="set-row ${ex.load ? '' : 'noload'} ${r.done ? 'is-done' : ''}">
          <div class="set-label">${j + 1}</div>
          ${ex.load ? `<div class="field"><input inputmode="decimal" data-ex="${ex.id}" data-set="${j}" data-k="w" value="${fmtNum(r.w)}" placeholder="${wPh}"><span>kg</span></div>` : ''}
          <div class="field"><input inputmode="numeric" data-ex="${ex.id}" data-set="${j}" data-k="r" value="${r.r}" placeholder="${rPh}"><span>${unitLabel(ex)}</span></div>
          <button class="check ${r.done ? 'on' : ''}" data-check="${ex.id}" data-set="${j}" data-big="${ex.big ? 1 : 0}" aria-label="Série faite">✓</button>
        </div>`;
      }).join('') + `</div></div>`;
  });

  html += s.finished
    ? `<button class="btn block ghost" id="reopen">Modifier encore</button>`
    : `<button class="btn block big" id="finish">Terminer la séance</button>`;
  html += `<div style="height:12px"></div><button class="btn block danger" id="delSession">Supprimer cette séance</button>`;
  $view.innerHTML = html;
}

$view.addEventListener('input', (e) => {
  const inp = e.target.closest('input[data-ex]');
  if (!inp) return;
  const s = data.sessions.find((x) => x.id === openSessionId);
  s.ex[inp.dataset.ex][+inp.dataset.set][inp.dataset.k] = inp.value.replace(',', '.');
  save();
});

$view.addEventListener('click', (e) => {
  const chk = e.target.closest('[data-check]');
  if (chk) {
    const s = data.sessions.find((x) => x.id === openSessionId);
    const ex = findEx(chk.dataset.check);
    const j = +chk.dataset.set;
    const r = s.ex[ex.id][j];
    if (!r.done) {
      const row = chk.parentElement;
      const wIn = row.querySelector('input[data-k="w"]');
      const rIn = row.querySelector('input[data-k="r"]');
      if (wIn && r.w === '' && num(wIn.placeholder) != null) r.w = String(num(wIn.placeholder));
      if (r.r === '') {
        const p = num(rIn.placeholder);
        if (p != null && !rIn.placeholder.includes('–')) r.r = String(p);
        else { rIn.focus(); rIn.classList.add('need'); return; }
      }
      r.done = true;
      save();
      checkRecord(s, ex, r);
      const y = window.scrollY;
      renderSession();
      window.scrollTo(0, y);
      const nb = $view.querySelector(`[data-check="${ex.id}"][data-set="${j}"]`);
      if (nb) nb.classList.add('burst');
      else { const card = $view.querySelector(`[data-toggle="${ex.id}"]`); if (card) card.classList.add('just-done'); }
      if (navigator.vibrate) navigator.vibrate(30);
      if (!s.finished) startTimer(chk.dataset.big === '1' ? 90 : 60);
    } else {
      r.done = false;
      save();
      expanded.add(ex.id);
      renderSession();
    }
    return;
  }
  if (e.target.id === 'finish') {
    const s = data.sessions.find((x) => x.id === openSessionId);
    const missing = PROGRAM[s.type].exercises.reduce((n, ex) => n + s.ex[ex.id].filter((r) => !r.done).length, 0);
    if (missing && !confirm(`Il reste ${missing} série(s) non cochée(s). Terminer quand même ?`)) return;
    s.finished = true;
    s.finishedAt = new Date().toISOString();
    save();
    stopTimer();
    openSessionId = null;
    summaryId = s.id;
    render();
    return;
  }
  if (e.target.id === 'reopen') {
    const s = data.sessions.find((x) => x.id === openSessionId);
    if (inProgress()) { alert('Termine d’abord la séance en cours.'); return; }
    s.finished = false;
    save();
    renderSession();
    return;
  }
  if (e.target.id === 'delSession') {
    if (!confirm('Supprimer définitivement cette séance ?')) return;
    data.sessions = data.sessions.filter((x) => x.id !== openSessionId);
    save();
    stopTimer();
    openSessionId = null;
    render();
  }
});

/* ---------- Minuteur de repos ---------- */
const $timer = document.getElementById('timer');
const $timerTime = document.getElementById('timerTime');
const $timerArc = document.getElementById('timerArc');
const ARC = 2 * Math.PI * 20;
let timerEnd = 0, timerTotal = 1, timerInt = null, beeped = false, lastTick = null;
let audioCtx = null;
function beep(freq, dur, vol, at = 0) {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator(), g = audioCtx.createGain(), t = audioCtx.currentTime + at;
    o.frequency.value = freq; o.connect(g); g.connect(audioCtx.destination);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.start(t); o.stop(t + dur + 0.02);
  } catch (e) { /* pas de son disponible */ }
}

function startTimer(sec) {
  timerEnd = Date.now() + sec * 1000;
  timerTotal = sec * 1000;
  beeped = false; lastTick = null;
  $timer.classList.remove('hidden', 'ended', 'final');
  clearInterval(timerInt);
  tickTimer();
  timerInt = setInterval(tickTimer, 200);
}
function stopTimer() { clearInterval(timerInt); $timer.classList.add('hidden'); }
function tickTimer() {
  const ms = timerEnd - Date.now();
  const left = Math.ceil(ms / 1000);
  $timerArc.style.strokeDashoffset = ARC * (1 - Math.max(0, ms) / timerTotal);
  if (ms <= 0) {
    $timerTime.textContent = 'C’est reparti !';
    $timer.classList.remove('final');
    $timer.classList.add('ended');
    if (!beeped) { beeped = true; alertEnd(); }
    if (ms < -20000) stopTimer();
    return;
  }
  $timerTime.textContent = `${Math.floor(left / 60)}:${pad(left % 60)}`;
  $timer.classList.toggle('final', left <= 5);
  if (left <= 3 && left !== lastTick) { lastTick = left; beep(660, 0.08, 0.15); }
}
function alertEnd() {
  if (navigator.vibrate) navigator.vibrate([300, 150, 300]);
  beep(880, 0.22, 0.3); beep(1175, 0.3, 0.3, 0.25);
}
document.getElementById('timerPlus').addEventListener('click', () => {
  if (timerEnd < Date.now()) timerEnd = Date.now();
  timerEnd += 30000; timerTotal += 30000; beeped = false; $timer.classList.remove('ended');
});
document.getElementById('timerSkip').addEventListener('click', stopTimer);

/* ---------- Historique ---------- */
function renderHistory() {
  $title.textContent = 'Historique';
  const list = finished().reverse();
  if (!list.length) { $view.innerHTML = '<p class="muted">Aucune séance terminée pour l’instant.</p>'; return; }
  $view.innerHTML = list.map((s) => {
    const prog = PROGRAM[s.type];
    const nSets = prog.exercises.reduce((n, ex) => n + s.ex[ex.id].filter((r) => r.done).length, 0);
    const dur = s.finishedAt ? Math.round((new Date(s.finishedAt) - new Date(s.startedAt)) / 60000) : null;
    return `<div class="card"><div class="list-item">
        <div><h3>${prog.name}</h3><div class="muted">${fmtDate(s.date)} · S${Math.max(1, weekIndex(s.date))} · ${nSets} séries${dur && dur < 300 ? ` · ${dur} min` : ''}${sessionStats(s).volume ? ` · ${fmtInt(sessionStats(s).volume)} kg` : ''}${sessionRecords(s).length ? ` · 🏆 ${sessionRecords(s).length}` : ''}</div></div>
        <button class="btn small ghost" data-open="${s.id}">Voir</button></div>
      <div class="details">${prog.exercises.filter((ex) => s.ex[ex.id].some((r) => r.done)).map((ex) => `<div>${ex.name} : <span class="muted">${setsText(ex, s.ex[ex.id])}</span></div>`).join('')}</div>
    </div>`;
  }).join('');
}

/* ---------- Progrès ---------- */
let chartEx = 'dev_couche';
function lineChart(points, unit) {
  if (!points.length) return '<p class="muted">Pas encore de données.</p>';
  const W = 320, H = 180, P = 28;
  const ys = points.map((p) => p.y);
  let min = Math.min(...ys), max = Math.max(...ys);
  if (min === max) { min -= 1; max += 1; }
  const x = (i) => (points.length === 1 ? W / 2 : P + (i * (W - P - 10)) / (points.length - 1));
  const y = (v) => H - 22 - ((v - min) * (H - 40)) / (max - min);
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.y).toFixed(1)}`).join(' ');
  return `<svg class="chart" viewBox="0 0 ${W} ${H}">
    <text x="2" y="${y(max) + 3}">${fmtNum(+max.toFixed(1))}</text><text x="2" y="${y(min) + 3}">${fmtNum(+min.toFixed(1))}</text>
    <path d="${path}" fill="none" stroke="${ACCENT}" stroke-width="2.5"/>
    ${points.map((p, i) => `<circle cx="${x(i)}" cy="${y(p.y)}" r="3.5" fill="${ACCENT}"/>`).join('')}
    <text x="${x(0)}" y="${H - 4}" text-anchor="start">${fmtShort(points[0].d)}</text>
    ${points.length > 1 ? `<text x="${x(points.length - 1)}" y="${H - 4}" text-anchor="end">${fmtShort(points[points.length - 1].d)}</text>` : ''}
  </svg><div class="muted">Dernier : <b style="color:#f1f5f9">${fmtNum(points[points.length - 1].y)} ${unit}</b> · Meilleur : <b style="color:#f1f5f9">${fmtNum(Math.max(...ys))} ${unit}</b></div>`;
}

function twelveWeeksCard() {
  const t = today();
  let html = '';
  const total = finished().length;
  html += `<div class="card"><div class="row-between"><div class="week-title">Les 12 semaines</div><div class="muted">${total}/${PROGRAM_WEEKS * 3}</div></div>
    <div class="bar"><div style="width:${Math.min(100, (total / (PROGRAM_WEEKS * 3)) * 100)}%"></div></div><div class="weekgrid">`;
  const cw = weekIndex(t);
  for (let w = 1; w <= PROGRAM_WEEKS; w++) {
    const ws = addDays(data.startDate, (w - 1) * 7);
    const types = finished().filter((s) => s.date >= ws && s.date <= addDays(ws, 6)).map((s) => s.type);
    html += `<div class="weekcol">${[0, 1, 2].map((i) => `<div class="dot" ${types[i] ? `style="background:${colorOf(types[i])}"` : ''}></div>`).join('')}<div class="weeknum ${w === cw ? 'current' : ''}">${w}</div></div>`;
  }
  html += `</div></div>`;

  return html;
}

function renderProgress() {
  $title.textContent = 'Progrès';
  const t = today();
  const all = finished();
  const weeksDone = new Set(all.map((s) => mondayOf(s.date)));
  const body = [...data.body].sort((a, b) => a.date.localeCompare(b.date));
  const lastBody = body[body.length - 1];
  const firstBody = body[0];

  let html = `<div class="stats">
    <div class="stat"><b>${all.length}</b><span>séances</span></div>
    <div class="stat"><b>${weeksDone.size}</b><span>semaines actives</span></div>
    <div class="stat"><b>${lastBody && firstBody && lastBody !== firstBody ? (lastBody.weight - firstBody.weight > 0 ? '+' : '') + fmtNum(+(lastBody.weight - firstBody.weight).toFixed(1)) : '–'}</b><span>kg depuis le début</span></div>
  </div>`;
  html += twelveWeeksCard();

  // Exercices
  const ex = findEx(chartEx);
  const pts = all.filter((s) => s.ex[ex.id] && s.ex[ex.id].some((r) => r.done)).map((s) => {
    const done = s.ex[ex.id].filter((r) => r.done);
    const yv = ex.load ? Math.max(...done.map((r) => num(r.w) || 0)) : Math.max(...done.map((r) => num(r.r) || 0));
    return { d: s.date, y: yv };
  });
  html += `<h2>Charges par exercice</h2><div class="card">
    <select class="inp" id="exSelect">${Object.keys(PROGRAM).map((k) => `<optgroup label="${PROGRAM[k].name}">${PROGRAM[k].exercises.map((e) => `<option value="${e.id}" ${e.id === chartEx ? 'selected' : ''}>${e.name}</option>`).join('')}</optgroup>`).join('')}</select>
    ${lineChart(pts, ex.load ? 'kg' : unitLabel(ex))}</div>`;

  // Records personnels
  const recs = allRecords();
  html += `<h2>Records personnels 🏆</h2><div class="card">${recs.length ? Object.keys(PROGRAM).map((k) => {
    const l = recs.filter((r) => r.type === k);
    return l.length ? `<div class="rec-group" style="color:${colorOf(k)}">Séance ${k}</div>` + l.map((r) => `<div class="list-item rec-line"><span>${r.ex.name}</span><span><b>${setLabel(r.ex, r.best)}</b> <span class="muted">${fmtShort(r.date)}</span></span></div>`).join('') : '';
  }).join('') : '<p class="muted">Tes records apparaîtront après ta première séance.</p>'}</div>`;

  // Poids de corps
  const todayBody = data.body.find((b) => b.date === t) || {};
  html += `<h2>Poids de corps</h2><div class="card">
    <div class="grid2">
      <div><label class="lbl">Poids (kg)</label><input class="inp" id="bw" inputmode="decimal" value="${todayBody.weight ?? ''}" placeholder="${lastBody ? fmtNum(lastBody.weight) : '75'}"></div>
      <div><label class="lbl">Tour de taille (cm)</label><input class="inp" id="waist" inputmode="decimal" value="${todayBody.waist ?? ''}" placeholder="${lastBody && lastBody.waist ? fmtNum(lastBody.waist) : 'optionnel'}"></div>
    </div>
    <div style="height:10px"></div><button class="btn block" id="saveBody">Enregistrer pour aujourd’hui</button>
    <p class="muted">Conseil : pèse-toi le matin à jeun. L’objectif du programme est de perdre 0,5 à 1 % du poids par semaine.</p>
    ${lineChart(body.map((b) => ({ d: b.date, y: b.weight })), 'kg')}
    ${body.some((b) => b.waist) ? '<label class="lbl">Tour de taille</label>' + lineChart(body.filter((b) => b.waist).map((b) => ({ d: b.date, y: b.waist })), 'cm') : ''}
    ${body.length ? `<div class="details">${body.slice().reverse().slice(0, 8).map((b) => `<div class="list-item"><span>${fmtShort(b.date)} : ${fmtNum(b.weight)} kg${b.waist ? ` · ${fmtNum(b.waist)} cm` : ''}</span><button class="btn small ghost" data-delbody="${b.date}">✕</button></div>`).join('')}</div>` : ''}
  </div>`;

  // Photos de progression
  html += `<h2>Photos de progression</h2><div class="card" id="photosBox"><p class="muted">Chargement…</p></div>`;
  $view.innerHTML = html;
  renderPhotos();

  document.getElementById('exSelect').addEventListener('change', (e) => { chartEx = e.target.value; renderProgress(); });
  document.getElementById('saveBody').addEventListener('click', () => {
    const w = num(document.getElementById('bw').value);
    const ws = num(document.getElementById('waist').value);
    if (w == null) { alert('Entre ton poids en kg.'); return; }
    data.body = data.body.filter((b) => b.date !== t);
    data.body.push({ date: t, weight: w, waist: ws });
    save();
    renderProgress();
  });
  $view.querySelectorAll('[data-delbody]').forEach((b) => b.addEventListener('click', () => {
    data.body = data.body.filter((x) => x.date !== b.dataset.delbody);
    save();
    renderProgress();
  }));
}

/* ---------- Réglages ---------- */
function renderSettings() {
  $title.textContent = 'Réglages';
  $view.innerHTML = `
    <div class="card"><h3>Début du programme</h3>
      <p class="muted">Sert à compter les 12 semaines.</p>
      <input class="inp" type="date" id="startDate" value="${data.startDate}"></div>
    <div class="card"><h3>Sauvegarde</h3>
      <p class="muted">Tes données sont sur ce téléphone, avec une copie de secours automatique dans l’app. Chaque semaine, l’accueil te propose d’envoyer une sauvegarde sur Google Drive (sans les photos).${data.lastExport ? ` Dernière sauvegarde : ${fmtDate(data.lastExport)}.` : ''}</p>
      <div class="btn-row"><button class="btn ghost" id="exportBtn">Exporter</button><button class="btn ghost" id="importBtn">Importer</button></div>
      <input type="file" id="importFile" accept="application/json,.json" class="hidden"></div>
    ${remindersCard()}
    <div class="card"><h3>Rappel du programme</h3>
      <p class="muted">Lundi : séance A · Mercredi : séance B · Vendredi : séance C. Séance ratée : fais-la le lendemain, jamais deux ratées de suite. Repos : 90–120 s sur les gros exercices, 60 s sur les petits. Haut de la fourchette sur les 3 séries : +1–2,5 kg (haut du corps) ou +2,5–5 kg (jambes).</p></div>
    <button class="btn block danger" id="resetBtn">Tout effacer</button>`;

  document.getElementById('startDate').addEventListener('change', (e) => { if (e.target.value) { data.startDate = e.target.value; save(); render(); } });
  document.getElementById('exportBtn').addEventListener('click', exportData);
  bindReminders();
  document.getElementById('importBtn').addEventListener('click', () => document.getElementById('importFile').click());
  document.getElementById('importFile').addEventListener('change', async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      const d = JSON.parse(await f.text());
      if (!Array.isArray(d.sessions)) throw new Error();
      if (!confirm(`Remplacer tes données par ce fichier (${d.sessions.length} séances) ?`)) return;
      data = { startDate: DEFAULT_START, body: [], ...d };
      save();
      alert('Données importées.');
      render();
    } catch (err) { alert('Ce fichier n’est pas une sauvegarde valide.'); }
  });
  document.getElementById('resetBtn').addEventListener('click', () => {
    if (!confirm('Effacer toutes tes séances et ton poids ? Cette action est définitive.')) return;
    data = { startDate: data.startDate, sessions: [], body: [] };
    save();
    render();
  });
}

/* ---------- Démarrage ---------- */
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').then((reg) => reg && reg.update()).catch(() => {});
  // Quand une nouvelle version est installée, on recharge une fois pour l'utiliser.
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!reloaded) { reloaded = true; location.reload(); } });
}
if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
syncSwState();
window.addEventListener('load', () => setTimeout(prefetchGifs, 1500));
window.addEventListener('online', prefetchGifs);
render();
syncSwState();
