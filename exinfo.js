'use strict';
// Fiche de chaque exercice : muscles, matériel, exécution, erreurs fréquentes, recherche vidéo.
const EX_INFO = {
  dev_couche: {
    muscles: 'Pectoraux, triceps, avant des épaules', gear: 'Barre + banc plat',
    steps: ['Allonge-toi, yeux sous la barre, pieds bien à plat au sol.', 'Serre les omoplates, prends la barre un peu plus large que les épaules.', 'Descends la barre doucement jusqu’au bas des pectoraux.', 'Pousse vers le haut jusqu’à tendre les bras.'],
    errors: ['Faire rebondir la barre sur la poitrine.', 'Décoller les fesses du banc.'],
    video: 'développé couché barre technique',
  },
  rowing: {
    muscles: 'Dos (grand dorsal, trapèzes), biceps', gear: 'Barre (ou poulie basse assise)',
    steps: ['Debout, genoux légèrement fléchis, penche le buste vers l’avant (environ 45°), dos plat.', 'Laisse pendre la barre bras tendus.', 'Tire la barre vers le bas des côtes en serrant les omoplates, pause 1 s.', 'Redescends lentement.'],
    errors: ['Arrondir le dos.', 'Se relever pour tricher avec l’élan.'],
    video: 'rowing barre buste penché technique',
  },
  fentes: {
    muscles: 'Cuisses (quadriceps), fessiers', gear: 'Haltères (ou poids du corps)',
    steps: ['Debout, un haltère dans chaque main.', 'Fais un grand pas vers l’avant.', 'Descends jusqu’à ce que le genou arrière frôle le sol.', 'Pousse sur le pied avant pour remonter. 10 reps par jambe.'],
    errors: ['Pas trop court : le genou avant part loin devant.', 'Pencher le buste en avant.'],
    video: 'fentes haltères technique',
  },
  ext_triceps_nuque: {
    muscles: 'Triceps', gear: 'Un haltère (ou poulie avec corde)',
    steps: ['Debout ou assis, tiens un haltère à deux mains au-dessus de la tête.', 'Garde les coudes fixes et pointés vers le haut.', 'Descends l’haltère derrière la tête en pliant les coudes.', 'Remonte en tendant les bras.'],
    errors: ['Écarter les coudes.', 'Cambrer le bas du dos.'],
    video: 'extension triceps nuque haltère',
  },
  curl: {
    muscles: 'Biceps', gear: 'Haltères ou barre',
    steps: ['Debout, bras le long du corps, paumes vers l’avant.', 'Coudes collés au corps.', 'Monte la charge en pliant les coudes.', 'Redescends lentement jusqu’à tendre les bras.'],
    errors: ['Balancer le corps pour monter la charge.', 'Avancer les coudes.'],
    video: 'curl biceps haltères technique',
  },
  elev_laterales: {
    muscles: 'Épaules (deltoïde latéral)', gear: 'Haltères légers',
    steps: ['Debout, un haltère dans chaque main le long du corps.', 'Coudes très légèrement fléchis.', 'Monte les bras sur les côtés jusqu’à la hauteur des épaules.', 'Redescends lentement.'],
    errors: ['Charge trop lourde et élan du corps.', 'Monter les épaules vers les oreilles.'],
    video: 'élévations latérales haltères technique',
  },
  planche: {
    muscles: 'Abdominaux, gainage du tronc', gear: 'Aucun (tapis)',
    steps: ['Appuie-toi sur les avant-bras, coudes sous les épaules.', 'Tends les jambes, appui sur la pointe des pieds.', 'Corps bien droit de la tête aux talons, serre les fessiers et le ventre.', 'Tiens 30 à 45 secondes en respirant.'],
    errors: ['Laisser tomber les hanches.', 'Lever les fesses trop haut.'],
    video: 'planche gainage technique',
  },
  dead_bug: {
    muscles: 'Abdominaux profonds', gear: 'Aucun (tapis)',
    steps: ['Allongé sur le dos, bras tendus vers le plafond, genoux pliés à 90° au-dessus des hanches.', 'Colle le bas du dos au sol.', 'Tends en même temps un bras derrière la tête et la jambe opposée vers l’avant, sans toucher le sol.', 'Reviens et change de côté. 10 reps par côté.'],
    errors: ['Le bas du dos se décolle du sol.', 'Aller trop vite.'],
    video: 'dead bug exercice abdos',
  },
  sdt_roumain: {
    muscles: 'Ischio-jambiers (arrière des cuisses), fessiers, bas du dos', gear: 'Barre (ou haltères)',
    steps: ['Debout, barre en main devant les cuisses, genoux légèrement fléchis.', 'Pousse les hanches vers l’arrière en gardant le dos plat.', 'Fais glisser la barre le long des jambes jusqu’à mi-tibias (tu sens l’arrière des cuisses s’étirer).', 'Remonte en poussant les hanches vers l’avant.'],
    errors: ['Arrondir le dos.', 'Plier les genoux comme un squat.'],
    video: 'soulevé de terre roumain technique',
  },
  dev_epaules: {
    muscles: 'Épaules, triceps', gear: 'Haltères + banc avec dossier',
    steps: ['Assis, dos bien contre le dossier.', 'Haltères à hauteur des épaules, paumes vers l’avant.', 'Pousse les haltères au-dessus de la tête.', 'Redescends lentement à hauteur des oreilles.'],
    errors: ['Cambrer fort le bas du dos.', 'Descendre trop vite.'],
    video: 'développé épaules assis haltères',
  },
  fente_laterale: {
    muscles: 'Cuisses, fessiers, adducteurs (intérieur des cuisses)', gear: 'Un haltère tenu contre la poitrine',
    steps: ['Debout, pieds écartés plus large que les épaules.', 'Fléchis une jambe en poussant les hanches en arrière, l’autre jambe reste tendue.', 'Descends en gardant le dos droit et le talon au sol.', 'Pousse pour revenir au centre. 10 reps par côté.'],
    errors: ['Le genou rentre vers l’intérieur.', 'Le talon de la jambe fléchie décolle.'],
    video: 'fente latérale technique',
  },
  shrug: {
    muscles: 'Trapèzes (haut du dos et du cou)', gear: 'Haltères ou barre',
    steps: ['Debout, bras tendus, une charge dans chaque main.', 'Monte les épaules vers les oreilles, le plus haut possible.', 'Pause 1 s en haut.', 'Redescends lentement.'],
    errors: ['Faire des rotations des épaules.', 'Plier les coudes.'],
    video: 'shrug haltères technique',
  },
  mollets: {
    muscles: 'Mollets', gear: 'Machine à mollets ou haltères',
    steps: ['Debout, l’avant des pieds sur une marche ou au sol.', 'Monte sur la pointe des pieds le plus haut possible.', 'Pause 1 s en haut.', 'Redescends lentement jusqu’à bien étirer le mollet.'],
    errors: ['Rebondir en bas.', 'Plier les genoux pour s’aider.'],
    video: 'mollets debout technique',
  },
  oiseau: {
    muscles: 'Arrière des épaules, haut du dos', gear: 'Haltères légers',
    steps: ['Buste penché vers l’avant, dos plat, haltères sous la poitrine.', 'Coudes légèrement fléchis.', 'Écarte les bras sur les côtés en menant avec les coudes.', 'Redescends lentement.'],
    errors: ['Charge trop lourde.', 'Se redresser pendant le mouvement.'],
    video: 'oiseau haltères arrière épaules',
  },
  releve_genoux: {
    muscles: 'Abdominaux (bas du ventre)', gear: 'Barre de traction ou chaise romaine',
    steps: ['Suspends-toi à la barre (ou appuie-toi sur la chaise romaine), jambes tendues.', 'Monte les genoux vers la poitrine.', 'Enroule légèrement le bassin en haut.', 'Redescends lentement sans te balancer.'],
    errors: ['Se balancer pour prendre de l’élan.', 'Lâcher les jambes d’un coup.'],
    video: 'relevé de genoux suspendu technique',
  },
  planche_laterale: {
    muscles: 'Obliques (côtés du ventre)', gear: 'Aucun (tapis)',
    steps: ['Allonge-toi sur le côté, coude sous l’épaule.', 'Jambes tendues, pieds l’un sur l’autre.', 'Monte les hanches pour faire une ligne droite de la tête aux pieds.', 'Tiens 30 s, puis change de côté.'],
    errors: ['Laisser tomber les hanches.', 'Pencher le buste vers l’avant.'],
    video: 'planche latérale gainage technique',
  },
  farmer: {
    muscles: 'Avant-bras (grip), trapèzes, gainage', gear: 'Deux haltères lourds',
    steps: ['Prends un haltère lourd dans chaque main.', 'Tiens-toi bien droit, épaules en arrière.', 'Marche à petits pas rapides sur 30 à 40 m.', 'Pose les haltères doucement.'],
    errors: ['Se pencher sur le côté.', 'Arrondir le dos en ramassant les haltères.'],
    video: 'farmer walk technique',
  },
  goblet_squat: {
    muscles: 'Cuisses, fessiers', gear: 'Un haltère ou kettlebell',
    steps: ['Tiens un haltère verticalement contre la poitrine.', 'Pieds un peu plus larges que les épaules.', 'Descends entre tes hanches, coudes à l’intérieur des genoux, dos droit.', 'Remonte en poussant sur les talons.'],
    errors: ['Les genoux rentrent vers l’intérieur.', 'Les talons décollent.'],
    video: 'goblet squat technique',
  },
  dev_incline: {
    muscles: 'Haut des pectoraux, épaules, triceps', gear: 'Haltères ou barre + banc incliné à 30°',
    steps: ['Règle le banc à environ 30°.', 'Omoplates serrées, charge au-dessus de la poitrine.', 'Descends lentement vers le haut de la poitrine.', 'Pousse vers le haut.'],
    errors: ['Banc trop incliné (ça devient un exercice d’épaules).', 'Descendre trop vite.'],
    video: 'développé incliné haltères technique',
  },
  rowing_appuye: {
    muscles: 'Dos, arrière des épaules, biceps', gear: 'Haltères + banc incliné (ou machine)',
    steps: ['Allonge-toi sur le ventre sur un banc incliné, poitrine contre le dossier.', 'Laisse pendre les haltères bras tendus.', 'Tire les coudes vers l’arrière en serrant les omoplates.', 'Redescends lentement.'],
    errors: ['Décoller la poitrine du banc.', 'Tirer seulement avec les bras.'],
    video: 'rowing poitrine appuyée banc incliné',
  },
  ext_triceps_allonge: {
    muscles: 'Triceps', gear: 'Barre EZ ou haltères + banc plat',
    steps: ['Allongé sur le banc, bras tendus vers le plafond.', 'Garde les coudes fixes.', 'Plie les coudes pour descendre la charge vers le front.', 'Tends les bras pour remonter.'],
    errors: ['Écarter les coudes.', 'Bouger les épaules au lieu des coudes.'],
    video: 'extension triceps allongé barre EZ',
  },
  curl_marteau: {
    muscles: 'Biceps, avant-bras', gear: 'Haltères',
    steps: ['Debout, haltères le long du corps, pouces vers l’avant.', 'Coudes collés au corps.', 'Monte les haltères sans tourner les poignets.', 'Redescends lentement.'],
    errors: ['Balancer le corps.', 'Avancer les coudes.'],
    video: 'curl marteau technique',
  },
  crunch_poulie: {
    muscles: 'Abdominaux', gear: 'Poulie haute + corde',
    steps: ['À genoux face à la poulie, corde tenue au niveau du front.', 'Hanches fixes.', 'Enroule le dos pour amener les coudes vers les cuisses.', 'Remonte lentement.'],
    errors: ['Tirer avec les bras.', 'S’asseoir sur les talons (les hanches bougent).'],
    video: 'crunch poulie haute à genoux',
  },
  pallof: {
    muscles: 'Abdominaux, obliques (anti-rotation)', gear: 'Poulie à hauteur de poitrine',
    steps: ['Debout, de profil par rapport à la poulie, poignée tenue contre la poitrine.', 'Pieds écartés, ventre serré.', 'Pousse la poignée droit devant toi sans laisser le corps tourner.', 'Ramène-la à la poitrine. 10 reps par côté.'],
    errors: ['Laisser le buste tourner vers la poulie.', 'Se tenir trop près de la poulie (pas assez de tension).'],
    video: 'pallof press technique',
  },
};

// Animations GIF (© Gym visual — https://gymvisual.com/), chargées depuis le jeu de données
// public hasaneyldrm/exercises-dataset. Elles ne sont pas copiées dans ce dépôt : le téléphone
// les télécharge et les garde en mémoire pour pouvoir les afficher sans internet.
const GIF_BASE = 'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/videos/';
const GIF_CREDIT = 'Animations © Gym visual — gymvisual.com';
const EX_GIF = {
  dev_couche: '0025-EIeI8Vf', rowing: '0027-eZyBC3j', fentes: '0336-RRWFUcw', ext_triceps_nuque: '2188-kont8Ut',
  curl: '0294-NbVPDMW', elev_laterales: '0334-DsgkuIt', planche: '2135-VBAWRPG', dead_bug: '0276-iny3m5y',
  sdt_roumain: '0085-wQ2c4XD', dev_epaules: '0405-znQUdHY', fente_laterale: '1410-py1HSzx', shrug: '0406-NJzBsGJ',
  mollets: '0417-dPmaUaU', oiseau: '0378-8DiFDVA', releve_genoux: '0472-I3tsCnC', planche_laterale: '0705-RKjH6Lt',
  farmer: '2133-qPEzJjA', goblet_squat: '1760-yn8yg1r', dev_incline: '0314-ns0SIbU', rowing_appuye: '0327-7vG5o25',
  ext_triceps_allonge: '0061-iZop9xO', curl_marteau: '0313-slDvUAU', crunch_poulie: '0175-WW95auq', pallof: '0979-9pa4H5m',
};
const gifUrl = (exId) => GIF_BASE + EX_GIF[exId] + '.gif';

function gifImg(exId, cls = 'gif') {
  if (!EX_GIF[exId]) return '';
  return `<span class="gif-box ${cls}"><img src="${gifUrl(exId)}" alt="" decoding="async" onerror="this.parentElement.classList.add('off')"><span class="gif-off">📶<br>GIF visible<br>avec internet</span></span>`;
}

// Télécharge les 24 GIF une fois (avec internet) pour qu'ils marchent ensuite hors ligne.
async function prefetchGifs() {
  if (!('caches' in window) || !navigator.onLine) return;
  const cache = await caches.open('fullbody-gifs');
  for (const id of Object.keys(EX_GIF)) {
    const url = gifUrl(id);
    if (await cache.match(url)) continue;
    try { const r = await fetch(url, { mode: 'cors' }); if (r.ok) await cache.put(url, r); } catch (e) { /* on réessaiera plus tard */ }
  }
}
