'use strict';

/* ---------- Données ---------- */
const STORAGE_KEY = 'fullbody-data-v1';
const DEFAULT_START = '2026-12-14';

function load() {
  try {
    const d = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (d && Array.isArray(d.sessions)) return { startDate: DEFAULT_START, body: [], ...d };
  } catch (e) { /* données illisibles : on repart de zéro */ }
  return { startDate: DEFAULT_START, sessions: [], body: [] };
}
let data = load();
function save() { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); }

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
const $view = document.getElementById('view');
const $title = document.getElementById('title');
const $subtitle = document.getElementById('subtitle');
const $back = document.getElementById('backBtn');

document.getElementById('tabs').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-tab]');
  if (!b) return;
  tab = b.dataset.tab;
  openSessionId = null;
  render();
});
$back.addEventListener('click', () => { openSessionId = null; render(); });

function render() {
  document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab && !openSessionId));
  $back.classList.toggle('hidden', !openSessionId);
  const w = weekIndex(today());
  $subtitle.textContent = w < 1 ? `Début le ${fmtDate(data.startDate)}` : w > PROGRAM_WEEKS ? 'Programme de 12 semaines terminé' : `Semaine ${w} sur ${PROGRAM_WEEKS}`;
  if (openSessionId) return renderSession();
  ({ today: renderToday, history: renderHistory, progress: renderProgress, settings: renderSettings })[tab]();
  window.scrollTo(0, 0);
}

/* ---------- Aujourd'hui ---------- */
function renderToday() {
  $title.textContent = 'Aujourd’hui';
  const t = today();
  const plannedType = typeForDate(t);
  const doneToday = finished().filter((s) => s.date === t);
  const cur = inProgress();
  let html = '';

  if (cur) {
    html += `<div class="card highlight"><h3>Séance en cours : ${PROGRAM[cur.type].name}</h3>
      <p class="muted">Commencée le ${fmtDate(cur.date)}</p>
      <button class="btn block" data-open="${cur.id}">Reprendre la séance</button></div>`;
  }

  // Rattrapage : séance prévue hier mais pas faite.
  const y = addDays(t, -1);
  const yType = typeForDate(y);
  const missed = yType && !plannedType && y >= data.startDate && !finished().some((s) => s.date >= y && s.type === yType);

  if (!cur) {
    if (plannedType && !doneToday.some((s) => s.type === plannedType)) {
      html += `<div class="card highlight"><h3>${PROGRAM[plannedType].name}</h3>
        <p class="muted">C’est la séance prévue aujourd’hui (${fmtDate(t)}).</p>
        <button class="btn block" data-start="${plannedType}">Commencer la séance ${plannedType}</button></div>`;
    } else if (missed) {
      html += `<div class="card highlight"><h3>Rattrapage : ${PROGRAM[yType].name}</h3>
        <p class="muted">Tu n’as pas fait la séance ${yType} hier. Fais-la aujourd’hui : jamais deux séances ratées de suite.</p>
        <button class="btn block" data-start="${yType}">Commencer la séance ${yType}</button></div>`;
    } else if (doneToday.length) {
      html += `<div class="card"><h3>Bravo, séance terminée ✓</h3><p class="muted">${doneToday.map((s) => PROGRAM[s.type].name).join(', ')} faite aujourd’hui. Récupère bien.</p></div>`;
    } else {
      let n = t, nt = null;
      for (let i = 1; i <= 7 && !nt; i++) { n = addDays(t, i); nt = typeForDate(n); }
      html += `<div class="card"><h3>Jour de repos</h3><p class="muted">Prochaine séance : ${PROGRAM[nt].name}, ${fmtDate(n)}.</p></div>`;
    }
  }

  // Semaine en cours
  const mon = mondayOf(t);
  const thisWeek = finished().filter((s) => s.date >= mon && s.date <= addDays(mon, 6));
  html += `<h2>Cette semaine</h2><div class="card"><div class="btn-row">` +
    Object.keys(PROGRAM).map((k) => {
      const ok = thisWeek.some((s) => s.type === k);
      return `<div style="flex:1;text-align:center"><div class="badge ${ok ? 'done' : ''}">${ok ? '✓' : '○'} ${k}</div><div class="muted" style="margin-top:4px">${['', 'Lun', '', 'Mer', '', 'Ven'][PROGRAM[k].day]}</div></div>`;
    }).join('') + `</div></div>`;

  // 12 semaines
  html += `<h2>Les 12 semaines</h2><div class="card"><div class="muted">${finished().length} séance(s) faite(s) sur ${PROGRAM_WEEKS * 3}</div><div class="weekgrid">`;
  const cw = weekIndex(t);
  for (let w = 1; w <= PROGRAM_WEEKS; w++) {
    const ws = addDays(data.startDate, (w - 1) * 7);
    const count = finished().filter((s) => s.date >= ws && s.date <= addDays(ws, 6)).length;
    html += `<div class="weekcol">${[0, 1, 2].map((i) => `<div class="dot ${i < count ? 'on' : ''}"></div>`).join('')}<div class="weeknum ${w === cw ? 'current' : ''}">S${w}</div></div>`;
  }
  html += `</div></div>`;

  if (!cur) {
    html += `<h2>Faire une autre séance</h2><div class="btn-row">` +
      Object.keys(PROGRAM).map((k) => `<button class="btn ghost" data-start="${k}">Séance ${k}</button>`).join('') + `</div>`;
  }
  $view.innerHTML = html;
}

$view.addEventListener('click', (e) => {
  const start = e.target.closest('[data-start]');
  if (start) { const s = newSession(start.dataset.start); openSessionId = s.id; render(); return; }
  const open = e.target.closest('[data-open]');
  if (open) { openSessionId = open.dataset.open; render(); }
});

/* ---------- Séance ---------- */
function renderSession() {
  const s = data.sessions.find((x) => x.id === openSessionId);
  if (!s) { openSessionId = null; return render(); }
  const prog = PROGRAM[s.type];
  $title.textContent = prog.name;
  $subtitle.textContent = fmtDate(s.date) + (s.finished ? ' · terminée' : '');

  let html = `<p class="muted" style="margin-top:0">3 séries de travail avec la même charge. Arrête chaque série à 1–2 bonnes reps de l’échec.</p>`;
  prog.exercises.forEach((ex, i) => {
    const sets = s.ex[ex.id];
    const last = lastSetsFor(ex.id, s.id);
    const adv = advice(ex, last);
    const complete = sets.every((r) => r.done);
    html += `<div class="ex-card ${complete ? 'complete' : ''}">
      <div class="ex-head"><div class="ex-name">${ex.name}</div><div class="ex-target">${targetText(ex)}</div></div>
      ${i === 0 ? '<div class="warmup">Échauffement : 1–2 séries légères avant de commencer.</div>' : ''}
      ${ex.tip ? `<div class="tip">💡 ${ex.tip}</div>` : ''}
      ${last ? `<div class="ex-info">Dernière fois (${fmtShort(last.session.date)}) : <b>${setsText(ex, last.sets)}</b></div>` : ''}
      <div class="advice ${adv.up ? 'up' : ''}">${adv.up ? '⬆️ ' : ''}${adv.text}</div>
      <div class="sets">` +
      sets.map((r, j) => {
        const lastR = last && last.sets[j] ? last.sets[j].r : '';
        const wPh = adv.weight != null ? fmtNum(adv.weight) : 'kg';
        const rPh = lastR || `${ex.min}${ex.min !== ex.max ? '–' + ex.max : ''}`;
        return `<div class="set-row ${ex.load ? '' : 'noload'}">
          <div class="set-label">Série ${j + 1}</div>
          ${ex.load ? `<div class="field"><input inputmode="decimal" data-ex="${ex.id}" data-set="${j}" data-k="w" value="${r.w}" placeholder="${wPh}"><span>kg</span></div>` : ''}
          <div class="field"><input inputmode="numeric" data-ex="${ex.id}" data-set="${j}" data-k="r" value="${r.r}" placeholder="${rPh}"><span>${unitLabel(ex)}</span></div>
          <button class="check ${r.done ? 'on' : ''}" data-check="${ex.id}" data-set="${j}" data-big="${ex.big ? 1 : 0}" aria-label="Série faite">✓</button>
        </div>`;
      }).join('') + `</div></div>`;
  });

  html += s.finished
    ? `<button class="btn block ghost" id="reopen">Modifier encore</button>`
    : `<button class="btn block" id="finish">Terminer la séance</button>`;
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
      // Champs vides : on reprend les valeurs proposées.
      const row = chk.parentElement;
      const wIn = row.querySelector('input[data-k="w"]');
      const rIn = row.querySelector('input[data-k="r"]');
      if (wIn && r.w === '' && num(wIn.placeholder) != null) r.w = String(num(wIn.placeholder));
      if (r.r === '') {
        const p = num(rIn.placeholder);
        if (p != null && !rIn.placeholder.includes('–')) r.r = String(p);
        else { rIn.focus(); rIn.style.borderColor = 'var(--warn)'; return; }
      }
      r.done = true;
      save();
      renderSession();
      if (!s.finished) startTimer(chk.dataset.big === '1' ? 90 : 60);
    } else {
      r.done = false;
      save();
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
    tab = 'today';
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
let timerEnd = 0, timerInt = null, beeped = false;

function startTimer(sec) {
  timerEnd = Date.now() + sec * 1000;
  beeped = false;
  $timer.classList.remove('hidden', 'ended');
  clearInterval(timerInt);
  tickTimer();
  timerInt = setInterval(tickTimer, 250);
}
function stopTimer() { clearInterval(timerInt); $timer.classList.add('hidden'); }
function tickTimer() {
  const left = Math.round((timerEnd - Date.now()) / 1000);
  if (left <= 0) {
    $timerTime.textContent = 'C’est reparti !';
    $timer.classList.add('ended');
    if (!beeped) { beeped = true; alertEnd(); }
    if (left < -20) stopTimer();
    return;
  }
  $timerTime.textContent = `${Math.floor(left / 60)}:${pad(left % 60)}`;
}
function alertEnd() {
  if (navigator.vibrate) navigator.vibrate([300, 150, 300]);
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    [0, 0.35].forEach((t) => {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.frequency.value = 880; o.connect(g); g.connect(ctx.destination);
      g.gain.setValueAtTime(0.3, ctx.currentTime + t);
      o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 0.2);
    });
  } catch (e) { /* pas de son disponible */ }
}
document.getElementById('timerPlus').addEventListener('click', () => {
  if (timerEnd < Date.now()) timerEnd = Date.now();
  timerEnd += 30000; beeped = false; $timer.classList.remove('ended');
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
        <div><h3>${prog.name}</h3><div class="muted">${fmtDate(s.date)} · S${Math.max(1, weekIndex(s.date))} · ${nSets} séries${dur && dur < 300 ? ` · ${dur} min` : ''}</div></div>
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
    <path d="${path}" fill="none" stroke="#22c55e" stroke-width="2.5"/>
    ${points.map((p, i) => `<circle cx="${x(i)}" cy="${y(p.y)}" r="3.5" fill="#22c55e"/>`).join('')}
    <text x="${x(0)}" y="${H - 4}" text-anchor="start">${fmtShort(points[0].d)}</text>
    ${points.length > 1 ? `<text x="${x(points.length - 1)}" y="${H - 4}" text-anchor="end">${fmtShort(points[points.length - 1].d)}</text>` : ''}
  </svg><div class="muted">Dernier : <b style="color:#f1f5f9">${fmtNum(points[points.length - 1].y)} ${unit}</b> · Meilleur : <b style="color:#f1f5f9">${fmtNum(Math.max(...ys))} ${unit}</b></div>`;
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
  $view.innerHTML = html;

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
      <p class="muted">Tes données sont enregistrées uniquement sur ce téléphone. Exporte-les de temps en temps (par exemple chaque semaine) et garde le fichier dans Google Drive.</p>
      <div class="btn-row"><button class="btn ghost" id="exportBtn">Exporter</button><button class="btn ghost" id="importBtn">Importer</button></div>
      <input type="file" id="importFile" accept="application/json,.json" class="hidden"></div>
    <div class="card"><h3>Rappel du programme</h3>
      <p class="muted">Lundi : séance A · Mercredi : séance B · Vendredi : séance C. Séance ratée : fais-la le lendemain, jamais deux ratées de suite. Repos : 90–120 s sur les gros exercices, 60 s sur les petits. Haut de la fourchette sur les 3 séries : +1–2,5 kg (haut du corps) ou +2,5–5 kg (jambes).</p></div>
    <button class="btn block danger" id="resetBtn">Tout effacer</button>`;

  document.getElementById('startDate').addEventListener('change', (e) => { if (e.target.value) { data.startDate = e.target.value; save(); render(); } });
  document.getElementById('exportBtn').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `fullbody-sauvegarde-${today()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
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
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
render();
