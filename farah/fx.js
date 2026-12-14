/* Effets visuels : confettis, trophée, compteurs, flamme de régularité, écran de démarrage. */
const REDUCED = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- Confettis (canvas, sans dépendance) ---------- */
function confetti({ colors = ['#f48fb1', '#f8bbd0', '#fce4ec', '#ce93d8', '#ffffff'], count = 120, from = 'top', duration = 2600 } = {}) {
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
      vy: burst ? Math.sin(a) * sp - 4 : 1 + Math.random() * 2,
      s: 7 + Math.random() * 7, sw: Math.random() * 6, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3,
      c: colors[(Math.random() * colors.length) | 0], heart: Math.random() < 0.18,
    };
  });
  const t0 = performance.now();
  (function frame(t) {
    const el = t - t0;
    ctx.clearRect(0, 0, W, H);
    ctx.globalAlpha = el > duration - 600 ? Math.max(0, (duration - el) / 600) : 1;
    parts.forEach((p) => {
      p.vy = Math.min(p.vy + 0.12, 3.2); p.vx *= 0.99; p.sw += 0.05; p.x += p.vx + Math.sin(p.sw) * 0.8; p.y += p.vy; p.r += p.vr;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c;
      const k = p.s / 2;
      ctx.beginPath();
      if (p.heart) { ctx.moveTo(0, k * 0.9); ctx.bezierCurveTo(-k * 1.6, -k * 0.2, -k * 0.6, -k * 1.4, 0, -k * 0.5); ctx.bezierCurveTo(k * 0.6, -k * 1.4, k * 1.6, -k * 0.2, 0, k * 0.9); }
      else { ctx.moveTo(0, -k); ctx.quadraticCurveTo(k, -k * 0.2, 0, k); ctx.quadraticCurveTo(-k, -k * 0.2, 0, -k); } // pétale
      ctx.fill();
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
  setTimeout(() => confetti({ colors: ['#f48fb1', '#facc15', '#fde68a', '#ffffff'], count: 70, from: 'center', duration: 1800 }), 450);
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
// Une séance prévue (lun, mar, jeu, ven) compte si elle est faite le jour même ou le lendemain (rattrapage).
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
    ? 'Fais ta prochaine séance à l’heure pour faire éclore ta première fleur 🌱'
    : n === 1 ? '1 séance faite à temps. Ta fleur commence à pousser !'
    : `${n} séances d’affilée faites à temps, quelle régularité !`;
  return `<div class="card streak ${lvl}">
    <div class="flame" style="font-size:${size}px">${n === 0 ? '🌱' : n < 4 ? '🌷' : n < 12 ? '🌸' : '💐'}</div>
    <div><div class="week-title">Série de régularité : ${n}</div><div class="muted">${txt}${best > n ? ` · Record : ${best}` : ''}</div></div></div>`;
}

/* ---------- Message d'accueil selon l'heure ---------- */
const DAY_LINES = {
  0: 'Dimanche douceur : repose-toi, tu as bien travaillé 🌙',
  1: 'Lundi : fessiers & cuisses ce soir, on commence la semaine en beauté 🍑',
  2: 'Mardi : haut du corps ce soir, tu vas briller 🌸',
  3: 'Mercredi : jour de repos. Une petite marche et beaucoup d’eau 💧',
  4: 'Jeudi : jambes & fessiers ce soir, tu es plus forte que tu ne crois 🌷',
  5: 'Vendredi : dernière séance de la semaine, finis en douceur ✨',
  6: 'Samedi : repos, profite de ta journée et souris 🌼',
};
const NAME = 'Farahti';
function greeting() {
  const h = new Date().getHours();
  const hi = h < 5 ? 'Douce nuit' : h < 12 ? 'Bonjour' : h < 18 ? 'Coucou' : 'Bonsoir';
  const emoji = h < 5 ? '🌙' : h < 18 ? '🌸' : '💗';
  return `<div class="greet"><div class="greet-hi">${hi} ${NAME} ${emoji}</div><div class="greet-line">${DAY_LINES[new Date().getDay()]}</div></div>`;
}

/* ---------- Écran de démarrage ---------- */
(function splash() {
  const el = document.getElementById('splash');
  if (!el) return;
  if (REDUCED || sessionStorage.getItem('fh-splash')) { el.remove(); return; }
  sessionStorage.setItem('fh-splash', '1');
  setTimeout(() => el.classList.add('out'), 1700);
  setTimeout(() => el.remove(), 2200);
})();
