'use strict';
// Petites animations "bonhomme" dessinées en SVG pour chaque exercice.
// Angles en degrés : 0 = vers le bas, 90 = vers l'avant (droite), 180 = vers le haut, -90 = vers l'arrière.
// Chaque exercice a deux poses (début et fin) ; l'animation fait l'aller-retour en boucle.

const ANIM_W = 200, ANIM_H = 170, FLOOR = 160;
const LEN = { torso: 50, neck: 6, head: 9, upper: 26, fore: 24, thigh: 34, shin: 32, foot: 11 };

const rad = (a) => (a * Math.PI) / 180;
const dir = (a) => [Math.sin(rad(a)), Math.cos(rad(a))];
const add = (p, a, l) => { const d = dir(a); return [p[0] + d[0] * l, p[1] + d[1] * l]; };
const sym = (u, f) => [[u, f], [-u, -f]];

function lerp(a, b, t) {
  if (typeof a === 'number') return a + (b - a) * t;
  if (Array.isArray(a)) return a.map((v, i) => lerp(v, b[i], t));
  if (a && typeof a === 'object') { const o = {}; for (const k in a) o[k] = k in b ? lerp(a[k], b[k], t) : a[k]; return o; }
  return a;
}

// Calcule les articulations d'une pose.
function solve(def, p) {
  const front = def.view === 'front';
  const ts = p.ts ?? 1;
  const hip = [0, 0];
  const neck = add(hip, p.torso, LEN.torso * ts);
  const perp = p.torso + 90;
  const sh = p.sh || 0;
  const tDir = dir(p.torso);
  const shoulderBase = [neck[0] - tDir[0] * 4, neck[1] - tDir[1] * 4 - sh];
  const off = front ? 12 : 0, hoff = front ? 7 : 0;
  const als = p.als ?? 1;
  const arms = [0, 1].map((i) => {
    const s = front ? add(shoulderBase, perp, i ? -off : off) : shoulderBase;
    const [u, f] = p.arms[i] || p.arms[0];
    const e = add(s, u, LEN.upper * als);
    const h = add(e, f, LEN.fore * als);
    return { s, e, h };
  });
  const legs = [0, 1].map((i) => {
    const hp = front ? add(hip, perp, i ? -hoff : hoff) : hip;
    const [t, s] = p.legs[i] || p.legs[0];
    const k = add(hp, t, LEN.thigh);
    const a = add(k, s, LEN.shin);
    const fa = (p.feet && p.feet[i] != null) ? p.feet[i] : 90;
    const toe = front ? [a[0] + (i ? -4 : 4), a[1]] : add(a, fa, LEN.foot);
    return { hp, k, a, toe };
  });
  const headC = add(neck, p.torso + (p.headTilt || 0), LEN.neck + LEN.head);
  let J = { hip, neck, headC, arms, legs };

  // Placement : racine explicite, ou "debout" (pied le plus bas posé au sol).
  let dx = 0, dy = 0;
  if (p.root) { dx = p.root[0]; dy = p.root[1]; }
  if (p.stand) {
    const pts = [];
    legs.forEach((l) => pts.push(l.k, l.a, l.toe));
    if (p.stand.all) arms.forEach((a) => pts.push(a.e, a.h));
    const maxY = Math.max(...pts.map((q) => q[1]));
    dy = FLOOR - maxY;
    const ref = p.stand.ref === 'hip' ? hip : legs[p.stand.foot || 0].a;
    dx = p.stand.x - ref[0];
  }
  const mv = (q) => [q[0] + dx, q[1] + dy];
  J = {
    hip: mv(hip), neck: mv(neck), headC: mv(headC),
    arms: arms.map((a) => ({ s: mv(a.s), e: mv(a.e), h: mv(a.h) })),
    legs: legs.map((l) => ({ hp: mv(l.hp), k: mv(l.k), a: mv(l.a), toe: mv(l.toe) })),
  };
  return J;
}

const line = (a, b, w, c, op = 1) => `<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" opacity="${op}"/>`;

function drawProp(pr, J, c) {
  const h0 = J.arms[0].h, h1 = J.arms[1].h;
  const metal = '#cbd5e1';
  switch (pr.type) {
    case 'barbell': return `<circle cx="${h0[0]}" cy="${h0[1]}" r="12" fill="#475569" stroke="${metal}" stroke-width="2"/><circle cx="${h0[0]}" cy="${h0[1]}" r="2.5" fill="${metal}"/>`;
    case 'barbellFront': { const y = (h0[1] + h1[1]) / 2; return line([h1[0] - 26, y], [h0[0] + 26, y], 3, metal) + [h1[0] - 22, h0[0] + 22].map((x) => `<rect x="${x - 3}" y="${y - 12}" width="6" height="24" rx="2" fill="#475569" stroke="${metal}"/>`).join(''); }
    case 'db': return [h0, ...(pr.both ? [h1] : [])].map((h) => `<circle cx="${h[0]}" cy="${h[1]}" r="${pr.r || 6}" fill="#475569" stroke="${metal}" stroke-width="2"/>`).join('');
    case 'dbFront': return [h0, h1].map((h) => `<rect x="${h[0] - 3.5}" y="${h[1] - 9}" width="7" height="18" rx="2" fill="#475569" stroke="${metal}" stroke-width="1.5"/>`).join('');
    case 'dbVert': return `<rect x="${h0[0] - 3.5}" y="${h0[1] - 10}" width="7" height="20" rx="2" fill="#475569" stroke="${metal}" stroke-width="1.5"/>`;
    case 'goblet': { const m = [(h0[0] + h1[0]) / 2, (h0[1] + h1[1]) / 2]; return `<rect x="${m[0] - 5}" y="${m[1] - 11}" width="10" height="22" rx="3" fill="#475569" stroke="${metal}" stroke-width="2"/>`; }
    case 'cable': { const to = pr.mid ? [(h0[0] + h1[0]) / 2, (h0[1] + h1[1]) / 2] : h0; return line(pr.from, to, 1.5, '#94a3b8', 0.9) + `<circle cx="${pr.from[0]}" cy="${pr.from[1]}" r="3" fill="#94a3b8"/>`; }
    case 'bar': return line([pr.x1, pr.y], [pr.x2, pr.y], 4, metal);
    case 'rect': return `<rect x="${pr.x}" y="${pr.y}" width="${pr.w}" height="${pr.h}" rx="3" fill="#334155"/>`;
    case 'poly': return `<polygon points="${pr.pts}" fill="#334155"/>`;
    case 'machine': return `<rect x="${pr.x}" y="${pr.y}" width="8" height="${FLOOR - pr.y}" fill="#334155"/>`;
    default: return '';
  }
}

function drawFigure(def, J, color) {
  const far = 0.45;
  let s = '';
  (def.props || []).filter((p) => p.under).forEach((p) => (s += drawProp(p, J, color)));
  const L = J.legs, A = J.arms;
  // membres du côté éloigné (plus clairs)
  s += line(L[1].hp, L[1].k, 7, color, far) + line(L[1].k, L[1].a, 7, color, far) + line(L[1].a, L[1].toe, 5, color, far);
  s += line(A[1].s, A[1].e, 6, color, far) + line(A[1].e, A[1].h, 6, color, far);
  // corps
  s += line(J.hip, J.neck, 10, color);
  s += `<circle cx="${J.headC[0].toFixed(1)}" cy="${J.headC[1].toFixed(1)}" r="${LEN.head}" fill="${color}"/>`;
  // membres du côté proche
  s += line(L[0].hp, L[0].k, 7.5, color) + line(L[0].k, L[0].a, 7.5, color) + line(L[0].a, L[0].toe, 5, color);
  (def.props || []).filter((p) => !p.under && p.type === 'cable').forEach((p) => (s += drawProp(p, J, color)));
  s += line(A[0].s, A[0].e, 6.5, color) + line(A[0].e, A[0].h, 6.5, color);
  (def.props || []).filter((p) => !p.under && p.type !== 'cable').forEach((p) => (s += drawProp(p, J, color)));
  return s;
}

// --- Définitions des 24 exercices ---
const BENCH_FLAT = [{ type: 'rect', x: 38, y: 132, w: 104, h: 7, under: true }, { type: 'rect', x: 50, y: 137, w: 6, h: 23, under: true }, { type: 'rect', x: 124, y: 137, w: 6, h: 23, under: true }];
const LYING_LEGS = [[78, 0], [72, -4]];
const STAND = { torso: 180, legs: [[0, 0], [0, 0]], stand: { x: 100 } };

const ANIMS = {
  // ---------- Séance A ----------
  dev_couche: { props: [...BENCH_FLAT, { type: 'barbell' }], frames: [
    { root: [122, 126], torso: -90, arms: [[176, 178], [176, 178]], legs: LYING_LEGS },
    { root: [122, 126], torso: -90, arms: [[32, 172], [32, 172]], legs: LYING_LEGS },
  ] },
  rowing: { props: [{ type: 'barbell' }], frames: [
    { ...STAND, torso: 118, headTilt: -15, legs: [[18, -8], [18, -8]], arms: [[2, 0], [2, 0]], stand: { x: 96 } },
    { ...STAND, torso: 118, headTilt: -15, legs: [[18, -8], [18, -8]], arms: [[-112, 0], [-112, 0]], stand: { x: 96 } },
  ] },
  fentes: { props: [{ type: 'db', both: false }], frames: [
    { torso: 180, legs: [[28, 0], [-26, -26]], arms: [[0, 0], [0, 0]], feet: [90, 120], stand: { x: 128 } },
    { torso: 180, legs: [[86, 0], [-18, -82]], arms: [[0, 0], [0, 0]], feet: [90, 150], stand: { x: 128 } },
  ] },
  ext_triceps_nuque: { props: [{ type: 'db', r: 7 }], frames: [
    { ...STAND, arms: [[172, -25], [172, -25]] },
    { ...STAND, arms: [[172, 176], [172, 176]] },
  ] },
  curl: { props: [{ type: 'db' }], frames: [
    { ...STAND, arms: [[12, 10], [12, 10]] },
    { ...STAND, arms: [[10, 160], [10, 160]] },
  ] },
  elev_laterales: { view: 'front', props: [{ type: 'dbFront' }], frames: [
    { ...STAND, legs: sym(6, 6), arms: sym(10, 8) },
    { ...STAND, legs: sym(6, 6), arms: sym(86, 82) },
  ] },
  planche: { frames: [
    { torso: 103, legs: [[-77, -77], [-77, -77]], arms: [[0, 90], [2, 90]], feet: [0, 0], stand: { x: 112, ref: 'hip', all: true }, root: [0, 0] },
    { torso: 103.5, legs: [[-76.5, -76.5], [-76.5, -76.5]], arms: [[0, 90], [2, 90]], feet: [0, 0], stand: { x: 112, ref: 'hip', all: true }, root: [0, 0] },
  ] },
  dead_bug: { frames: [
    { root: [112, 152], torso: -90, headTilt: 0, arms: [[180, 180], [180, 180]], legs: [[180, 90], [180, 90]], feet: [90, 90] },
    { root: [112, 152], torso: -90, headTilt: 0, arms: [[-100, -100], [180, 180]], legs: [[180, 90], [94, 94]], feet: [90, 90] },
  ] },

  // ---------- Séance B ----------
  sdt_roumain: { props: [{ type: 'barbell' }], frames: [
    { ...STAND, arms: [[0, 0], [0, 0]], legs: [[0, 0], [0, 0]], stand: { x: 100 } },
    { ...STAND, torso: 108, headTilt: -12, arms: [[2, 0], [2, 0]], legs: [[-12, 4], [-12, 4]], stand: { x: 100 } },
  ] },
  dev_epaules: { props: [{ type: 'rect', x: 66, y: 132, w: 46, h: 7, under: true }, { type: 'rect', x: 66, y: 80, w: 7, h: 58, under: true }, { type: 'rect', x: 86, y: 137, w: 6, h: 23, under: true }, { type: 'db' }], frames: [
    { root: [80, 128], torso: 180, arms: [[22, 178], [22, 178]], legs: [[90, 0], [88, 2]] },
    { root: [80, 128], torso: 180, arms: [[176, 178], [176, 178]], legs: [[90, 0], [88, 2]] },
  ] },
  fente_laterale: { view: 'front', props: [{ type: 'goblet' }], frames: [
    { torso: 180, legs: [[32, 32], [-32, -32]], arms: [[30, -120], [-30, 120]], stand: { x: 135 } },
    { torso: 180, legs: [[62, -6], [-44, -44]], arms: [[30, -120], [-30, 120]], stand: { x: 135 } },
  ] },
  shrug: { view: 'front', props: [{ type: 'dbFront' }], frames: [
    { ...STAND, legs: sym(6, 6), arms: sym(8, 8), sh: 0 },
    { ...STAND, legs: sym(6, 6), arms: sym(8, 8), sh: 9 },
  ] },
  mollets: { props: [{ type: 'db' }], frames: [
    { ...STAND, arms: [[0, 0], [0, 0]], feet: [90, 90] },
    { ...STAND, arms: [[0, 0], [0, 0]], feet: [35, 35] },
  ] },
  oiseau: { view: 'front', props: [{ type: 'dbFront' }], frames: [
    { torso: 180, ts: 0.55, headTilt: 0, legs: sym(10, -4), arms: sym(14, 4), stand: { x: 100, ref: 'hip' } },
    { torso: 180, ts: 0.55, headTilt: 0, legs: sym(10, -4), arms: sym(88, 98), stand: { x: 100, ref: 'hip' } },
  ] },
  releve_genoux: { noFloor: true, props: [{ type: 'bar', x1: 70, x2: 130, y: 10 }, { type: 'rect', x: 66, y: 6, w: 6, h: 154, under: true }], frames: [
    { root: [100, 112], torso: 180, arms: [[180, 180], [180, 180]], legs: [[2, -2], [4, -2]], feet: [70, 70] },
    { root: [100, 112], torso: 172, arms: [[180, 180], [180, 180]], legs: [[104, 2], [100, 4]], feet: [70, 70] },
  ] },
  planche_laterale: { view: 'front', frames: [
    { torso: 103, legs: [[-77, -77], [-78, -78]], arms: [[0, 90], [180, 180]], stand: { x: 112, ref: 'hip', all: true } },
    { torso: 100, legs: [[-80, -80], [-81, -81]], arms: [[0, 90], [180, 180]], stand: { x: 112, ref: 'hip', all: true } },
  ] },

  // ---------- Séance C ----------
  farmer: { props: [{ type: 'db', both: true, r: 8 }], dur: 1100, frames: [
    { torso: 180, arms: [[0, 0], [0, 0]], legs: [[24, 6], [-20, -32]], feet: [90, 130], stand: { x: 100, ref: 'hip' } },
    { torso: 180, arms: [[0, 0], [0, 0]], legs: [[-20, -32], [24, 6]], feet: [130, 90], stand: { x: 100, ref: 'hip' } },
  ] },
  goblet_squat: { props: [{ type: 'goblet' }], frames: [
    { ...STAND, arms: [[12, 150], [12, 150]], stand: { x: 100 } },
    { torso: 158, arms: [[36, 150], [36, 150]], legs: [[78, -28], [78, -28]], stand: { x: 100 } },
  ] },
  dev_incline: { props: [{ type: 'poly', pts: '62,98 70,92 124,128 118,134', under: true }, { type: 'rect', x: 112, y: 128, w: 34, h: 7, under: true }, { type: 'rect', x: 120, y: 133, w: 6, h: 27, under: true }, { type: 'rect', x: 72, y: 110, w: 6, h: 50, under: true }, { type: 'db' }], frames: [
    { root: [124, 122], torso: -122, headTilt: 0, arms: [[180, 178], [180, 178]], legs: [[84, 2], [80, 0]] },
    { root: [124, 122], torso: -122, headTilt: 0, arms: [[26, 160], [26, 160]], legs: [[84, 2], [80, 0]] },
  ] },
  rowing_appuye: { props: [{ type: 'poly', pts: '86,118 92,112 136,74 140,80', under: true }, { type: 'rect', x: 84, y: 116, w: 6, h: 44, under: true }, { type: 'db' }], frames: [
    { root: [88, 108], torso: 132, headTilt: -10, arms: [[4, 0], [4, 0]], legs: [[-12, 2], [-10, 2]] },
    { root: [88, 108], torso: 132, headTilt: -10, arms: [[-118, -4], [-118, -4]], legs: [[-12, 2], [-10, 2]] },
  ] },
  ext_triceps_allonge: { props: [...BENCH_FLAT, { type: 'barbell' }], frames: [
    { root: [122, 126], torso: -90, arms: [[172, 176], [172, 176]], legs: LYING_LEGS },
    { root: [122, 126], torso: -90, arms: [[168, -52], [168, -52]], legs: LYING_LEGS },
  ] },
  curl_marteau: { props: [{ type: 'dbVert' }], frames: [
    { ...STAND, arms: [[3, 5], [3, 5]] },
    { ...STAND, arms: [[8, 160], [8, 160]] },
  ] },
  crunch_poulie: { props: [{ type: 'machine', x: 150, y: 10 }, { type: 'cable', from: [150, 14] }], frames: [
    { torso: 172, headTilt: 10, arms: [[150, -40], [150, -40]], legs: [[0, -90], [4, -88]], feet: [-90, -90], stand: { x: 92, ref: 'hip' } },
    { torso: 128, headTilt: 25, arms: [[105, -80], [105, -80]], legs: [[8, -90], [12, -88]], feet: [-90, -90], stand: { x: 92, ref: 'hip' } },
  ] },
  pallof: { view: 'front', props: [{ type: 'machine', x: 8, y: 30 }, { type: 'cable', from: [16, 80], mid: true }], frames: [
    { torso: 180, legs: sym(14, 14), arms: [[40, -72], [-40, 72]], als: 1, stand: { x: 112, ref: 'hip' } },
    { torso: 180, legs: sym(14, 14), arms: [[-6, -6], [6, 6]], als: 0.45, stand: { x: 112, ref: 'hip' } },
  ] },
};

// Petite correction : les pieds de la planche reposent sur la pointe.
['planche'].forEach((k) => ANIMS[k].frames.forEach((f) => delete f.root));

/* ---------- Lecture ---------- */
const SESSION_COLOR = { A: '#38bdf8', B: '#fb923c', C: '#a78bfa' };
const players = new Set();

function animSVG(exId, color, cls = 'anim') {
  if (!ANIMS[exId]) return '';
  return `<svg class="${cls}" viewBox="0 0 ${ANIM_W} ${ANIM_H}" data-anim="${exId}" data-color="${color}" role="img" aria-label="Animation de l’exercice"></svg>`;
}

function frameAt(exId, t) {
  const def = ANIMS[exId];
  const dur = def.dur || 2400;
  const ph = (t % dur) / dur;
  const k = 0.5 - 0.5 * Math.cos(2 * Math.PI * ph);
  return lerp(def.frames[0], def.frames[1], k);
}

function renderAnimFrame(svg, t) {
  const exId = svg.dataset.anim;
  const def = ANIMS[exId];
  const pose = frameAt(exId, t);
  const J = solve(def, pose);
  const floor = def.noFloor ? '' : `<line x1="4" y1="${FLOOR + 2}" x2="${ANIM_W - 4}" y2="${FLOOR + 2}" stroke="#334155" stroke-width="2"/>`;
  svg.innerHTML = floor + drawFigure(def, J, svg.dataset.color || '#22c55e');
}

let rafId = null;
function animLoop(now) {
  document.querySelectorAll('svg[data-anim]').forEach((svg) => renderAnimFrame(svg, now));
  rafId = requestAnimationFrame(animLoop);
}
function startAnims() { if (!rafId) rafId = requestAnimationFrame(animLoop); }
