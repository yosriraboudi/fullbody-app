/* Effets visuels : confettis, trophée, compteurs, flamme de régularité, écran de démarrage. */
const REDUCED = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- Confettis (canvas, sans dépendance) ---------- */
function confetti({ colors = ['#a3e635', '#d9f99d', '#f9fafb', '#65a30d', '#ffffff'], count = 140, from = 'top', duration = 2600 } = {}) {
  if (REDUCED) return;
  const cv = document.createElement('canvas');
  cv.className = 'fx-canvas';
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = window.innerWidth, H = window.innerHeight;
  cv.width = W * dpr; cv.height = H * dpr;
  document.body.appendChild(cv);
  const ctx = cv.getContext('2d');
  ctx.scale(dpr, dpr);
  const parts = Array.from({ length: count }, () => {
    const burst = from === 'center';
    const a = Math.random() * Math.PI * 2, sp = 4 + Math.random() * 7;
    return {
      x: burst ? W / 2 : Math.random() * W,
      y: burst ? H * 0.32 : -20 - Math.random() * H * 0.4,
      vx: burst ? Math.cos(a) * sp : (Math.random() - 0.5) * 3,
      vy: burst ? Math.sin(a) * sp - 4 : 2 + Math.random() * 3,
      s: 5 + Math.random() * 6, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3,
      c: colors[(Math.random() * colors.length) | 0], round: Math.random() < 0.3,
    };
  });
  const t0 = performance.now();
  (function frame(t) {
    const el = t - t0;
    ctx.clearRect(0, 0, W, H);
    ctx.globalAlpha = el > duration - 600 ? Math.max(0, (duration - el) / 600) : 1;
    parts.forEach((p) => {
      p.vy += 0.18; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.r += p.vr;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c;
      if (p.round) { ctx.beginPath(); ctx.arc(0, 0, p.s / 2, 0, 7); ctx.fill(); }
      else ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
      ctx.restore();
    });
    if (el < duration) requestAnimationFrame(frame); else cv.remove();
  })(t0);
}

/* ---------- Trophée qui tombe + étincelles dorées ---------- */
function trophyFx() {
  if (REDUCED) return;
  const el = document.createElement('div');
  el.className = 'fx-trophy';
  el.textContent = '🏆';
  document.body.appendChild(el);
  setTimeout(() => confetti({ colors: ['#facc15', '#fde68a', '#f59e0b', '#ffffff'], count: 70, from: 'center', duration: 1800 }), 450);
  setTimeout(() => el.remove(), 1900);
}

/* ---------- Compteurs qui défilent ---------- */
function countUp(root) {
  root.querySelectorAll('[data-count]').forEach((el) => {
    const end = Number(el.dataset.count);
    if (REDUCED || !end) { el.textContent = end.toLocaleString('fr-FR'); return; }
    const t0 = performance.now(), d = 1200;
    (function step(t) {
      const p = Math.min(1, (t - t0) / d), e = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(end * e).toLocaleString('fr-FR');
      if (p < 1) requestAnimationFrame(step);
    })(t0);
  });
}

/* ---------- Apparition des cartes, l'une après l'autre ---------- */
function animateIn(root, dir) {
  if (REDUCED) return;
  root.classList.remove('slide-l', 'slide-r');
  void root.offsetWidth;
  if (dir) root.classList.add(dir);
  [...root.children].slice(0, 12).forEach((c, i) => {
    c.classList.add('enter');
    c.style.animationDelay = `${i * 55}ms`;
  });
}

/* ---------- Série de régularité ---------- */
// Une séance prévue (lun A, mer B, ven C) compte si elle est faite le jour même ou le lendemain (rattrapage).
function streakInfo() {
  const t = today();
  const done = finished();
  const ok = (d, type) => done.some((s) => s.type === type && (s.date === d || s.date === addDays(d, 1)));
  let n = 0, best = 0, run = 0;
  // meilleure série depuis le début
  for (let d = data.startDate; d <= t; d = addDays(d, 1)) {
    const ty = typeForDate(d);
    if (!ty) continue;
    if (ok(d, ty)) { run++; best = Math.max(best, run); }
    else if (d < addDays(t, -1)) run = 0; // encore rattrapable si c'était hier ou aujourd'hui
  }
  // série actuelle : on remonte depuis aujourd'hui
  for (let d = t; d >= data.startDate; d = addDays(d, -1)) {
    const ty = typeForDate(d);
    if (!ty) continue;
    if (ok(d, ty)) n++;
    else if (d >= addDays(t, -1)) continue; // séance d'aujourd'hui ou d'hier pas encore faite : pas cassée
    else break;
  }
  return { n, best: Math.max(best, n) };
}

function streakCard() {
  const { n, best } = streakInfo();
  const size = Math.min(64, 30 + n * 3);
  const lvl = n >= 12 ? 'legend' : n >= 6 ? 'hot' : n >= 1 ? 'warm' : 'cold';
  const txt = n === 0
    ? 'Allume ta flamme : fais ta prochaine séance à l’heure.'
    : n === 1 ? '1 séance faite à temps. La flamme est allumée !'
    : `${n} séances d’affilée faites à temps !`;
  return `<div class="card streak ${lvl}">
    <div class="flame" style="font-size:${size}px">🔥</div>
    <div><div class="week-title">Série de régularité : ${n}</div><div class="muted">${txt}${best > n ? ` · Record : ${best}` : ''}</div></div></div>`;
}

// Version courte pour l'accueil (dans la carte « Cette semaine »)
function streakLine() {
  const { n, best } = streakInfo();
  const lvl = n >= 12 ? 'legend' : n >= 6 ? 'hot' : n >= 1 ? 'warm' : 'cold';
  return `<div class="streak-line ${lvl}"><span class="flame">🔥</span><span>Série de régularité : <b>${n}</b>${best > n ? ` · record ${best}` : ''}</span></div>`;
}

/* ---------- Message d'accueil selon l'heure ---------- */
const DAY_LINES = {
  0: 'Dimanche : repos et récupération, tu l’as mérité.',
  1: 'Lundi : on lance la semaine fort avec la séance A.',
  2: 'Mardi : jour off, bouge un peu et bois de l’eau.',
  3: 'Mercredi : séance B, mi-parcours de la semaine !',
  4: 'Jeudi : récupère bien, demain on finit en beauté.',
  5: 'Vendredi : séance C, termine la semaine en champion.',
  6: 'Samedi : repos actif, profite de ta journée.',
};
function greeting() {
  const h = new Date().getHours();
  const hi = h < 5 ? 'Bonne nuit' : h < 12 ? 'Bonjour' : h < 18 ? 'Bon après-midi' : 'Bonsoir';
  const emoji = h < 12 ? '☀️' : h < 18 ? '💪' : '🌙';
  return `<div class="greet"><div class="greet-hi">${hi} ${emoji}</div><div class="greet-line">${pauseAt(today()) ? 'Salle fermée : récupère bien, tout est décalé.' : DAY_LINES[new Date().getDay()]}</div></div>`;
}

/* ---------- Écran de démarrage ---------- */
(function splash() {
  const el = document.getElementById('splash');
  if (!el) return;
  if (REDUCED || sessionStorage.getItem('fb-splash')) { el.remove(); return; }
  sessionStorage.setItem('fb-splash', '1');
  setTimeout(() => el.classList.add('out'), 1700);
  setTimeout(() => el.remove(), 2200);
})();
