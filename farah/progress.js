'use strict';
// Pages « Historique » et « Progrès ».
// Ce fichier est chargé avant app.js ; il utilise ses variables (data, $view, $sheet…) au moment de l'appel.

const signed = (n) => (n > 0 ? '+' : n < 0 ? '−' : '') + fmtNum(Math.abs(+n.toFixed(1)));
const cap1 = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const plural = (n, word) => `${n} ${word}${n > 1 ? 's' : ''}`;

/* ---------- Feuille du bas (détail) ---------- */
function showSheet(html) {
  $sheet.querySelector('.sheet-body').innerHTML = html;
  $sheet.classList.remove('hidden');
  $sheet.querySelector('.sheet').scrollTop = 0;
  requestAnimationFrame(() => $sheet.classList.add('open'));
  document.body.classList.add('noscroll');
}

/* ---------- Évolution d'un exercice ---------- */
// Meilleure série de chaque séance terminée, de la plus ancienne à la plus récente.
function exHistory(ex) {
  return finished().map((s) => ({ d: s.date, sets: s.ex[ex.id] || [], best: bestOfSets(ex, s.ex[ex.id]) })).filter((h) => h.best);
}
// Compare la dernière séance à la première : up (en hausse), same (stable), down (en baisse),
// start (fait une seule fois, rien à comparer), none (jamais fait).
function exProgress(ex) {
  const hist = exHistory(ex);
  if (!hist.length) return { hist, state: 'none', delta: '' };
  const first = hist[0].best, last = hist[hist.length - 1].best;
  const best = hist.reduce((b, h) => (!b || betterSet(ex, h.best, b.best) ? h : b), null);
  if (hist.length === 1) return { hist, first, last, best, state: 'start', delta: '' };
  const dw = ex.load ? (num(last.w) || 0) - (num(first.w) || 0) : 0;
  const dr = (num(last.r) || 0) - (num(first.r) || 0);
  const diff = dw || dr;
  // Sert seulement à classer les progressions entre elles.
  const power = (r) => (ex.load ? (num(r.w) || 1) * (1 + (num(r.r) || 0) / 30) : num(r.r) || 1);
  return {
    hist, first, last, best,
    state: diff > 0 ? 'up' : diff < 0 ? 'down' : 'same',
    delta: diff ? `${signed(diff)} ${dw ? 'kg' : ex.unit === 'reps' ? (Math.abs(dr) > 1 ? 'reps' : 'rep') : unitLabel(ex)}` : 'Stable',
    gain: power(last) / power(first),
  };
}
const STATE_ICON = { up: '↑', same: '=', down: '↓' };
function deltaPill(p) {
  if (p.state === 'none') return '<span class="pill">Pas encore fait</span>';
  if (p.state === 'start') return '<span class="pill">Départ</span>';
  return `<span class="pill ${p.state}">${p.state === 'same' ? '' : STATE_ICON[p.state] + ' '}${p.delta}</span>`;
}

/* ---------- Graphique ---------- */
// points : [{ d: date, y: valeur, label: texte affiché quand on touche le point }]
function trendChart(points, label) {
  const W = 340, H = 180, L = 38, R = 16, T = 16, B = 26;
  const ys = points.map((p) => p.y);
  let min = Math.min(...ys), max = Math.max(...ys);
  // Graduations rondes : 2 à 4 lignes maximum.
  const raw = Math.max(max - min, 1) / 3;
  const pow = 10 ** Math.floor(Math.log10(raw));
  let step = [1, 2, 2.5, 5, 10].map((k) => k * pow).find((k) => k >= raw);
  if (ys.every(Number.isInteger)) step = Math.max(1, step); // pas de demi-rep
  min = Math.floor(min / step) * step; max = Math.ceil(max / step) * step;
  if (min === max) max += step;
  const ticks = [];
  for (let v = min; v <= max + step / 100; v += step) ticks.push(+v.toFixed(2));
  const span = Math.max(1, daysBetween(points[0].d, points[points.length - 1].d));
  const x = (p) => L + (daysBetween(points[0].d, p.d) * (W - L - R)) / span;
  const y = (v) => H - B - ((v - min) * (H - T - B)) / (max - min);
  const last = points[points.length - 1];
  const hits = points.map((p, i) => {
    const a = i ? (x(points[i - 1]) + x(p)) / 2 : 0;
    const b = i < points.length - 1 ? (x(p) + x(points[i + 1])) / 2 : W;
    return `<rect class="chart-hit" x="${a}" y="0" width="${Math.max(0, b - a)}" height="${H}" data-i="${i}" data-cap="${fmtShort(p.d)} : ${p.label}"/>`;
  }).join('');
  return `<div class="trend"><div class="trend-title">${label}</div>
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${label}, du ${fmtShort(points[0].d)} au ${fmtShort(last.d)} : de ${points[0].label} à ${last.label}">
      ${ticks.map((v) => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${fmtNum(v)}</text>`).join('')}
      <path d="${points.map((p, i) => `${i ? 'L' : 'M'}${x(p).toFixed(1)},${y(p.y).toFixed(1)}`).join(' ')}"/>
      ${points.map((p, i) => `<circle cx="${x(p)}" cy="${y(p.y)}" r="${i === points.length - 1 ? 6 : 4.5}"/>`).join('')}
      <text x="${L}" y="${H - 6}">${fmtShort(points[0].d)}</text><text x="${W - R}" y="${H - 6}" text-anchor="end">${fmtShort(last.d)}</text>
      ${hits}
    </svg><div class="trend-cap">${fmtShort(last.d)} : <b>${last.label}</b></div></div>`;
}

/* ---------- Progrès ---------- */
let progTab = 'summary'; // summary | body | lifts
let liftType = 'A';

function renderProgress() {
  $title.textContent = 'Progrès';
  const seg = [['summary', 'Résumé'], ['body', 'Mon corps'], ['lifts', 'Mes charges']];
  $view.innerHTML = `<div class="seg" role="tablist">${seg.map(([k, l]) => `<button role="tab" aria-selected="${k === progTab}" class="${k === progTab ? 'on' : ''}" data-prog="${k}">${l}</button>`).join('')}</div>`
    + { summary: progressSummary, body: progressBody, lifts: progressLifts }[progTab]();
  if (progTab === 'body') { bindBody(); renderPhotos(); }
}

const bodySorted = () => [...data.body].sort((a, b) => a.date.localeCompare(b.date));

// Résumé : trois questions, trois réponses (corps, force, régularité).
function progressSummary() {
  const body = bodySorted();
  const waist = body.filter((b) => b.waist);
  const line = (name, list, key, unit) => {
    if (!list.length) return `<div class="kv"><span>${name}</span><span class="muted">pas encore mesuré</span></div>`;
    const a = list[0][key], b = list[list.length - 1][key];
    const d = +(b - a).toFixed(1);
    return `<div class="kv"><span>${name}</span><span><b class="kv-big">${fmtNum(b)} ${unit}</b>${list.length > 1 ? `<span class="pill ${d < 0 ? 'up' : 'same'}">${d ? signed(d) + ' ' + unit : 'Stable'}</span>` : '<span class="pill">Départ</span>'}</span></div>`;
  };
  let html = `<button class="card tap" data-prog="body"><div class="q">Mon corps <span class="go">Détail ›</span></div>
    ${line('Poids', body, 'weight', 'kg')}${line('Tour de taille', waist, 'waist', 'cm')}
    <div class="muted">${body.length > 1 ? `Comparé à ta première pesée (${fmtShort(body[0].date)})` : body.length ? 'Pèse-toi une fois par semaine pour voir l’évolution.' : 'Ajoute ta première pesée pour commencer le suivi.'}</div></button>`;

  const list = Object.keys(PROGRAM).flatMap((k) => PROGRAM[k].exercises.map((ex) => ({ ex, ...exProgress(ex) })));
  const count = (st) => list.filter((p) => p.state === st).length;
  const up = count('up'), same = count('same'), down = count('down'), start = count('start');
  const cmp = up + same + down;
  html += `<button class="card tap" data-prog="lifts"><div class="q">Ma force <span class="go">Détail ›</span></div>`;
  if (cmp) {
    html += `<div class="verdict"><b>${up}</b> exercice${up > 1 ? 's' : ''} en hausse sur ${cmp}</div>
      <div class="split">${[['up', up], ['same', same], ['down', down]].filter((s) => s[1]).map(([k, n]) => `<i class="${k}" style="flex:${n}"></i>`).join('')}</div>
      <div class="split-key"><span><i class="up"></i>${up} en hausse</span><span><i class="same"></i>${same} stable${same > 1 ? 's' : ''}</span><span><i class="down"></i>${down} en baisse</span></div>
      <div class="muted">Ta dernière séance comparée à ta première.${start ? ` ${start > 1 ? `${start} autres exercices faits` : '1 autre exercice fait'} une seule fois : comparaison dès la prochaine séance.` : ''}</div>`;
  } else {
    html += `<div class="muted">${start ? 'Tes charges de départ sont notées. La comparaison commence quand tu refais une séance.' : 'Fais ta première séance pour noter tes charges de départ.'}</div>`;
  }
  html += '</button>';

  const top = list.filter((p) => p.state === 'up').sort((a, b) => b.gain - a.gain).slice(0, 3);
  if (top.length) {
    html += `<h2>Mes plus belles progressions</h2><div class="card rows">${top.map(liftRow).join('')}</div>`;
  }

  // Régularité : nombre de séances faites chaque semaine
  const all = finished();
  const total = PROGRAM_WEEKS * SESSIONS_PER_WEEK;
  const cw = weekIndex(today());
  let cells = '', inPlan = 0;
  for (let w = 1; w <= PROGRAM_WEEKS; w++) {
    const ws = addDays(data.startDate, (w - 1) * 7), we = addDays(ws, 6);
    const n = all.filter((s) => s.date >= ws && s.date <= we).length;
    inPlan += n;
    cells += `<div class="wk ${n >= SESSIONS_PER_WEEK ? 'full' : n ? 'part' : ''} ${w === cw ? 'now' : ''}"><b>${w <= cw ? n : ''}</b><span>S${w}</span></div>`;
  }
  html += `<h2>Ma régularité</h2><div class="card"><div class="verdict"><b>${inPlan}</b> séance${inPlan > 1 ? 's' : ''} faite${inPlan > 1 ? 's' : ''} sur ${total}</div>
    <div class="wks">${cells}</div><div class="muted">Séances faites chaque semaine. Objectif : ${SESSIONS_PER_WEEK} par semaine pendant ${PROGRAM_WEEKS} semaines 🌸</div></div>`;
  return html;
}

/* ----- Mon corps ----- */
// Rythme moyen, dit avec douceur. Repère de l'app : 0,5 à 1 % du poids par semaine.
function weightPace(body) {
  if (body.length < 2) return '';
  const a = body[0], b = body[body.length - 1];
  const days = daysBetween(a.date, b.date);
  if (days < 7) return 'Le rythme par semaine s’affichera après 7 jours de suivi 🌱';
  const perWeek = ((b.weight - a.weight) / days) * 7;
  const lo = a.weight * 0.005, hi = a.weight * 0.01;
  if (Math.abs(perWeek) < 0.05) return 'Ton poids est stable. Regarde aussi ton tour de taille, il bouge souvent avant la balance 🌸';
  if (perWeek > 0) return `En moyenne +${fmtNum(+perWeek.toFixed(1))} kg par semaine. Le poids varie d’un jour à l’autre : regarde aussi ton tour de taille 🌸`;
  const txt = `Tu perds en moyenne ${fmtNum(+(-perWeek).toFixed(1))} kg par semaine. `;
  if (-perWeek > hi + 0.05) return `${txt}C’est rapide : vas-y plus doucement, ${fmtNum(+lo.toFixed(1))} à ${fmtNum(+hi.toFixed(1))} kg par semaine suffisent.`;
  if (-perWeek < lo - 0.05) return `${txt}Doucement mais sûrement, continue comme ça 🌸`;
  return `${txt}C’est le rythme parfait 🌸`;
}

function measureCard(title, list, key, unit, note) {
  const a = list[0], b = list[list.length - 1];
  const d = +(b[key] - a[key]).toFixed(1);
  return `<div class="card"><div class="q">${title}</div>
    <div class="trio"><div><span>Au départ</span><b>${fmtNum(a[key])}</b><small>${unit}</small></div>
      <div><span>Maintenant</span><b>${fmtNum(b[key])}</b><small>${unit}</small></div>
      <div class="${d < 0 ? 'hi' : ''}"><span>Différence</span><b>${list.length > 1 ? (d ? signed(d) : '0') : '–'}</b><small>${unit}</small></div></div>
    ${list.length > 1 ? trendChart(list.map((m) => ({ d: m.date, y: m[key], label: `${fmtNum(m[key])} ${unit}` })), `${title} (${unit})`) : '<p class="muted">La courbe apparaît dès la 2e mesure.</p>'}
    ${note ? `<div class="note">${note}</div>` : ''}</div>`;
}

function progressBody() {
  const t = today();
  const body = bodySorted();
  const waist = body.filter((b) => b.waist);
  const cur = data.body.find((b) => b.date === t) || {};
  const last = body[body.length - 1];
  let html = body.length ? measureCard('Poids', body, 'weight', 'kg', weightPace(body)) : '';
  html += `<div class="card"><div class="q">${cur.weight ? 'Ma mesure du jour' : 'Nouvelle mesure'}</div>
    <div class="grid2">
      <div><label class="lbl" for="bw">Poids (kg)</label><input class="inp" id="bw" inputmode="decimal" value="${cur.weight ?? ''}" placeholder="${last ? fmtNum(last.weight) : 'kg'}"></div>
      <div><label class="lbl" for="waist">Tour de taille (cm)</label><input class="inp" id="waist" inputmode="decimal" value="${cur.waist ?? ''}" placeholder="${waist.length ? fmtNum(waist[waist.length - 1].waist) : 'optionnel'}"></div>
    </div>
    <button class="btn block" id="saveBody">Enregistrer</button>
    <div class="muted">Une fois par semaine, le matin à jeun 🌸</div></div>`;
  if (waist.length) html += measureCard('Tour de taille', waist, 'waist', 'cm');
  if (body.length) {
    html += `<details class="card fold"><summary>Toutes mes mesures <span class="muted">${body.length}</span></summary>${body.slice().reverse().map((b) => `<div class="list-item"><span>${fmtShort(b.date)}</span><span class="grow"><b>${fmtNum(b.weight)} kg</b>${b.waist ? ` · ${fmtNum(b.waist)} cm` : ''}</span><button class="btn small ghost" data-delbody="${b.date}" aria-label="Supprimer la mesure du ${fmtShort(b.date)}">✕</button></div>`).join('')}</details>`;
  }
  return html + '<h2>Photos de progression</h2><div class="card" id="photosBox"><p class="muted">Chargement…</p></div>';
}
function bindBody() {
  document.getElementById('saveBody').addEventListener('click', () => {
    const w = num(document.getElementById('bw').value);
    const ws = num(document.getElementById('waist').value);
    if (w == null) { alert('Entre ton poids en kg.'); return; }
    data.body = data.body.filter((b) => b.date !== today());
    data.body.push({ date: today(), weight: w, waist: ws });
    save();
    toast('✓ Mesure enregistrée');
    renderProgress();
    window.scrollTo(0, 0);
  });
  $view.querySelectorAll('[data-delbody]').forEach((b) => b.addEventListener('click', () => {
    if (!confirm(`Supprimer la mesure du ${fmtShort(b.dataset.delbody)} ?`)) return;
    data.body = data.body.filter((x) => x.date !== b.dataset.delbody);
    save();
    renderProgress();
  }));
}

/* ----- Mes charges ----- */
function liftRow(p) {
  const { ex, hist, first, last } = p;
  const sub = p.state === 'none' ? targetText(ex) : hist.length === 1 ? setLabel(ex, last) : `${setLabel(ex, first)} <i>→</i> <b>${setLabel(ex, last)}</b>`;
  return `<button class="row" data-lift="${ex.id}"><span class="row-main"><span class="row-name">${ex.name}</span><span class="row-sub">${sub}</span></span>${deltaPill(p)}</button>`;
}
function progressLifts() {
  return `<div class="abc">${Object.keys(PROGRAM).map((k) => `<button class="${k === liftType ? 'on' : ''}" aria-pressed="${k === liftType}" data-lifttype="${k}" aria-label="${PROGRAM[k].name}" style="--c:${colorOf(k)}"><b>${iconOf(k)}</b>${DAY_SHORT[PROGRAM[k].day]}</button>`).join('')}</div>
    <div class="lift-name">${PROGRAM[liftType].name}</div>
    <p class="muted lead">Ta première séance <i>→</i> ta dernière séance. Touche un exercice pour voir sa courbe et ton record.</p>
    <div class="card rows">${PROGRAM[liftType].exercises.map((ex) => liftRow({ ex, ...exProgress(ex) })).join('')}</div>`;
}

function liftSheet(id) {
  const ex = findEx(id), p = exProgress(ex);
  let html = `<div class="sheet-name top">${ex.name}</div><div class="chips"><span class="chip">Objectif : ${targetText(ex)}</span></div>`;
  if (p.state === 'none') {
    html += '<p class="muted">Tu n’as pas encore fait cet exercice.</p>';
  } else {
    const val = (r) => (ex.load ? `<b>${fmtNum(num(r.w) || 0)} kg</b><small>× ${r.r} ${unitLabel(ex)}</small>` : `<b>${r.r}</b><small>${unitLabel(ex)}</small>`);
    const verdict = { up: `Tu as progressé : ${p.delta} depuis le début.`, same: 'Même niveau qu’à ta première séance.', down: `${p.delta} par rapport à ta première séance.`, start: 'C’est ton point de départ. On compare dès la prochaine fois.' }[p.state];
    html += `<div class="note ${p.state}">${STATE_ICON[p.state] ? `<b>${STATE_ICON[p.state]}</b> ` : ''}${verdict}</div>
      <div class="trio"><div><span>Au départ</span>${val(p.first)}</div><div><span>Dernière fois</span>${val(p.last)}</div><div class="hi"><span>Record 🏆</span>${val(p.best.best)}</div></div>`;
    if (p.hist.length > 1) {
      // Si le poids n'a jamais changé, la courbe des reps est la seule qui montre quelque chose.
      const sameW = ex.load && new Set(p.hist.map((h) => num(h.best.w) || 0)).size === 1;
      const byWeight = ex.load && !sameW;
      const label = byWeight ? 'Poids de ta meilleure série (kg)' : `${ex.unit === 's' ? 'Secondes' : ex.unit === 'm' ? 'Mètres' : 'Reps'} de ta meilleure série${sameW ? ` à ${fmtNum(num(p.last.w) || 0)} kg` : ''}`;
      html += trendChart(p.hist.map((h) => ({ d: h.d, y: num(byWeight ? h.best.w : h.best.r) || 0, label: setLabel(ex, h.best) })), label);
    }
    html += `<div class="sheet-h">La prochaine fois</div><div class="note">${advice(ex, lastSetsFor(id)).text}</div>
      <div class="sheet-h">Toutes les séances</div><div class="log">${p.hist.slice().reverse().map((h) => `<div><span>${fmtShort(h.d)}</span>${setsCompact(ex, h.sets)}</div>`).join('')}</div>`;
  }
  showSheet(`${html}<button class="btn block ghost sheet-btn" data-howto="${id}">Comment faire cet exercice</button>`);
}

// « 20 kg » + « 6 · 6 · 5 reps » si le poids est le même partout, sinon chaque série en entier.
function setsCompact(ex, sets) {
  const done = sets.filter((r) => r.done);
  const reps = done.map((r) => r.r || '–').join(' · ');
  if (!ex.load) return `<span class="sets-c"><b>${reps}</b> ${unitLabel(ex)}</span>`;
  if (new Set(done.map((r) => num(r.w))).size === 1) return `<span class="sets-c"><b>${fmtNum(num(done[0].w) || 0)} kg</b> × ${reps}</span>`;
  return `<span class="sets-c">${done.map((r) => `<b>${fmtNum(num(r.w) || 0)} kg</b> × ${r.r || '–'}`).join('<br>')}</span>`;
}

/* ---------- Historique ---------- */
let histMonth = null; // 'AAAA-MM' ; null = mois en cours

// Une séance prévue n'est « manquée » que si elle n'a pas été faite dans la même semaine
// et qu'elle n'est plus rattrapable le lendemain.
function plannedState(d, type, all) {
  const t = today();
  if (d < data.startDate || d > addDays(data.startDate, PROGRAM_WEEKS * 7 - 1)) return '';
  const mon = mondayOf(d), sun = addDays(mon, 6);
  if (all.some((s) => s.type === type && s.date >= mon && s.date <= sun)) return '';
  return d < addDays(t, -1) ? 'missed' : 'planned';
}

function renderHistory() {
  $title.textContent = 'Historique';
  const t = today();
  const all = finished();
  const cur = monthKey(t);
  const m = histMonth || cur;
  const firstMonth = [monthKey(data.startDate), ...all.map((s) => monthKey(s.date)), cur].sort()[0];
  const lastMonth = [cur, monthKey(addDays(data.startDate, PROGRAM_WEEKS * 7 - 1))].sort()[1];
  const shift = (n) => monthKey(isoDate(new Date(+m.slice(0, 4), +m.slice(5, 7) - 1 + n, 1)));
  const inMonth = all.filter((s) => monthKey(s.date) === m).reverse();

  let cells = '', missed = 0;
  const first = `${m}-01`, nDays = new Date(+m.slice(0, 4), +m.slice(5, 7), 0).getDate();
  cells += '<span></span>'.repeat(daysBetween(mondayOf(first), first));
  for (let i = 0; i < nDays; i++) {
    const d = addDays(first, i), day = i + 1, now = d === t ? 'now' : '';
    const done = inMonth.find((s) => s.date === d);
    if (done) { cells += `<button class="day done ${now}" style="--c:${colorOf(done.type)}" data-hist="${done.id}" aria-label="${PROGRAM[done.type].name}, ${fmtDate(d)}"><b>${iconOf(done.type)}</b><small>${day}</small></button>`; continue; }
    const type = typeForDate(d), st = type ? plannedState(d, type, all) : '';
    if (st === 'missed') missed++;
    cells += `<span class="day ${st} ${now}" ${st ? `aria-label="${fmtDate(d)}, ${PROGRAM[type].name}, ${st === 'missed' ? 'pas faite' : 'prévue'}"` : ''}>${st ? `<b>${iconOf(type)}</b>` : ''}<small>${day}</small></span>`;
  }
  const mins = inMonth.reduce((n, s) => n + (sessionStats(s).dur || 0), 0);
  let html = `<div class="card cal"><div class="cal-head"><button data-month="${shift(-1)}" ${m <= firstMonth ? 'disabled' : ''} aria-label="Mois précédent">‹</button><b>${cap1(fmtMonth(m))}</b><button data-month="${shift(1)}" ${m >= lastMonth ? 'disabled' : ''} aria-label="Mois suivant">›</button></div>
    <div class="cal-grid"><i>L</i><i>M</i><i>M</i><i>J</i><i>V</i><i>S</i><i>D</i>${cells}</div>
    <div class="cal-key"><span><i class="done"></i>Faite</span><span><i class="missed"></i>Pas faite</span><span><i class="planned"></i>Prévue</span></div></div>
    <div class="cal-sum"><b>${plural(inMonth.length, 'séance')}</b>${mins ? ` · ${mins >= 60 ? `${Math.floor(mins / 60)} h ${pad(mins % 60)}` : `${mins} min`} d’entraînement` : ''}${missed ? ` · ${missed} pas faite${missed > 1 ? 's' : ''}` : ''}</div>`;

  if (!inMonth.length) html += `<p class="muted">${all.length ? 'Aucune séance terminée ce mois-ci.' : 'Tes séances terminées s’afficheront ici. La première sera la plus belle 🌸'}</p>`;
  let week = null;
  inMonth.forEach((s) => {
    const mon = mondayOf(s.date);
    if (mon !== week) {
      if (week) html += '</div>';
      week = mon;
      // Son programme peut commencer en milieu de semaine : on montre les dates, pas un numéro.
      html += `<h2>Du ${fmtShort(mon)} au ${fmtShort(addDays(mon, 6))}</h2><div class="card rows">`;
    }
    const st = sessionStats(s), recs = sessionRecords(s).length;
    html += `<button class="row" data-hist="${s.id}"><span class="letter" style="--c:${colorOf(s.type)}">${iconOf(s.type)}</span><span class="row-main"><span class="row-name">${PROGRAM[s.type].name}</span><span class="row-sub">${[cap1(parseDate(s.date).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric' })), st.dur != null ? `${st.dur} min` : 'durée ?', recs ? `🏆 ${plural(recs, 'record')}` : ''].filter(Boolean).join(' · ')}</span></span><span class="chevr">›</span></button>`;
  });
  if (week) html += '</div>';
  $view.innerHTML = html;
}

function sessionSheet(id) {
  const s = data.sessions.find((x) => x.id === id);
  if (!s) return;
  const st = sessionStats(s), prev = previousSameType(s), pv = prev ? sessionStats(prev).volume : 0;
  const recs = new Set(sessionRecords(s).map((r) => r.ex.id));
  let cmp = '';
  if (pv && st.volume) {
    const d = Math.round(((st.volume - pv) / pv) * 100);
    cmp = `<div class="note ${d > 0 ? 'up' : ''}">${d ? `<b>${d > 0 ? '+' : '−'}${Math.abs(d)} %</b> de poids soulevé au total` : 'Autant de poids soulevé'} par rapport à ta séance précédente (${fmtShort(prev.date)})</div>`;
  }
  const list = PROGRAM[s.type].exercises.filter((ex) => (s.ex[ex.id] || []).some((r) => r.done));
  showSheet(`<div class="sheet-name top">${iconOf(s.type)} ${PROGRAM[s.type].name}</div><div class="muted">${cap1(fmtDate(s.date))}</div>
    <div class="trio"><div><span>Durée</span><b>${st.dur != null ? st.dur : '–'}</b><small>min</small></div><div><span>Séries</span><b>${st.sets}</b><small>faites</small></div><div><span>Total soulevé</span><b>${fmtInt(st.volume)}</b><small>kg</small></div></div>
    ${st.dur == null || s.minutes ? `<div class="note"><label for="durMin">${s.minutes ? 'Durée écrite par toi.' : 'Durée inconnue : la séance a été terminée ou modifiée plus de 5 h après son début.'} Combien de minutes a-t-elle duré ?</label>
      <div class="btn-row dur-row"><input class="inp" id="durMin" inputmode="numeric" value="${s.minutes || ''}" placeholder="60"><button class="btn" data-dur="${s.id}">Enregistrer</button></div></div>` : ''}
    ${cmp}
    <div class="sheet-h">Exercices${recs.size ? ' <span class="muted">🏆 = record battu</span>' : ''}</div>
    <div class="log">${list.length ? list.map((ex) => `<div><span class="log-name">${ex.name}${recs.has(ex.id) ? ' 🏆' : ''}</span>${setsCompact(ex, s.ex[ex.id])}</div>`).join('') : '<p class="muted">Aucune série cochée.</p>'}</div>
    <button class="btn block ghost sheet-btn" data-edit="${s.id}">Modifier ou supprimer la séance</button>`);
}

/* ---------- Appuis ---------- */
document.addEventListener('click', (e) => {
  const hit = e.target.closest('[data-prog],[data-lifttype],[data-lift],[data-howto],[data-month],[data-hist],[data-edit],[data-dur],.chart-hit');
  if (!hit) return;
  const d = hit.dataset;
  if (d.prog) { progTab = d.prog; renderProgress(); window.scrollTo(0, 0); }
  else if (d.lifttype) { liftType = d.lifttype; renderProgress(); }
  else if (d.lift) liftSheet(d.lift);
  else if (d.howto) { openSheet(d.howto); $sheet.querySelector('.sheet').scrollTop = 0; }
  else if (d.month) { histMonth = d.month; renderHistory(); }
  else if (d.hist) sessionSheet(d.hist);
  else if (d.dur) {
    const n = Math.round(num(document.getElementById('durMin').value) || 0);
    if (n < 1 || n > 300) { toast('Écris une durée entre 1 et 300 minutes'); return; }
    data.sessions.find((x) => x.id === d.dur).minutes = n;
    save();
    closeSheet();
    renderHistory();
    toast('✓ Durée enregistrée');
  } else if (d.edit) { closeSheet(); openSessionId = d.edit; expanded.clear(); render(); window.scrollTo(0, 0); }
  else {
    const box = hit.closest('.trend');
    const [day, val] = d.cap.split(' : ');
    box.querySelector('.trend-cap').innerHTML = `${day} : <b>${val}</b>`;
    box.querySelectorAll('circle').forEach((c, i) => c.setAttribute('r', i === +d.i ? 6 : 4.5));
  }
});
