'use strict';
// Fiche de chaque exercice : muscles, matériel, exécution, erreurs fréquentes, recherche vidéo.
const EX_INFO = {
  hip_thrust: {
    muscles: 'Fessiers, arrière des cuisses', gear: 'Barre (avec un coussin) + banc',
    steps: ['Assieds-toi au sol, le haut du dos contre le banc, la barre posée sur les hanches (mets un coussin).', 'Pieds à plat, écartés comme les hanches, genoux pliés.', 'Pousse dans les talons et monte les hanches jusqu’à avoir le corps droit des épaules aux genoux.', 'Serre fort les fessiers 1 seconde en haut, puis redescends doucement.'],
    errors: ['Cambrer le bas du dos en haut.', 'Pousser avec la pointe des pieds.'],
    video: 'hip thrust barre femme technique',
  },
  goblet_squat: {
    muscles: 'Cuisses, fessiers', gear: 'Un haltère ou un kettlebell',
    steps: ['Debout, pieds un peu plus larges que les hanches, tiens l’haltère contre la poitrine.', 'Descends en poussant les fesses en arrière, comme pour t’asseoir.', 'Va le plus bas possible en gardant le dos droit et les talons au sol.', 'Remonte en poussant dans les talons.'],
    errors: ['Genoux qui rentrent vers l’intérieur.', 'Talons qui décollent.'],
    video: 'goblet squat haltère technique femme',
  },
  sdt_roumain: {
    muscles: 'Arrière des cuisses, fessiers', gear: 'Deux haltères',
    steps: ['Debout, un haltère dans chaque main devant les cuisses, genoux légèrement fléchis.', 'Pousse les fesses vers l’arrière en gardant le dos bien plat.', 'Fais glisser les haltères le long des jambes jusqu’à sentir l’arrière des cuisses s’étirer.', 'Remonte en poussant les hanches vers l’avant et serre les fessiers.'],
    errors: ['Arrondir le dos.', 'Plier les genoux comme un squat.'],
    video: 'soulevé de terre roumain haltères femme',
  },
  abduction: {
    muscles: 'Haut et côté des fessiers', gear: 'Machine à abduction',
    steps: ['Assieds-toi, l’extérieur des genoux contre les coussins.', 'Tiens les poignées, dos droit ou légèrement penché vers l’avant.', 'Écarte les jambes le plus loin possible en contrôlant.', 'Reviens lentement sans laisser les charges se toucher.'],
    errors: ['Aller trop vite avec l’élan.', 'Charge trop lourde : petite amplitude.'],
    video: 'abduction machine fessiers technique',
  },
  tirage_vertical: {
    muscles: 'Dos, arrière des épaules, biceps', gear: 'Poulie haute avec barre',
    steps: ['Assieds-toi, cuisses bloquées sous les coussins.', 'Prends la barre plus large que les épaules.', 'Tire la barre vers le haut de la poitrine en descendant les coudes.', 'Remonte lentement en tendant les bras.'],
    errors: ['Tirer derrière la nuque.', 'Se pencher très loin en arrière.'],
    video: 'tirage vertical poulie haute technique',
  },
  dev_incline: {
    muscles: 'Haut de la poitrine, épaules, triceps', gear: 'Haltères + banc incliné',
    steps: ['Banc incliné à 30°, haltères à hauteur de la poitrine.', 'Pieds bien à plat, omoplates serrées.', 'Pousse les haltères vers le haut jusqu’à tendre les bras.', 'Redescends lentement.'],
    errors: ['Coudes trop écartés (à 90° du corps).', 'Faire claquer les haltères en haut.'],
    video: 'développé incliné haltères technique',
  },
  rowing_assis: {
    muscles: 'Milieu du dos, biceps', gear: 'Poulie basse assise',
    steps: ['Assieds-toi, pieds sur les cales, genoux légèrement fléchis.', 'Dos droit, bras tendus devant toi.', 'Tire la poignée vers le nombril en serrant les omoplates.', 'Reviens lentement bras tendus sans arrondir le dos.'],
    errors: ['Se balancer d’avant en arrière.', 'Monter les épaules vers les oreilles.'],
    video: 'rowing poulie basse assis technique',
  },
  elev_laterales: {
    muscles: 'Épaules (côtés)', gear: 'Petits haltères',
    steps: ['Debout, un haltère dans chaque main le long du corps.', 'Coudes très légèrement fléchis.', 'Monte les bras sur les côtés jusqu’à la hauteur des épaules.', 'Redescends lentement.'],
    errors: ['Charge trop lourde et élan du corps.', 'Monter les épaules vers les oreilles.'],
    video: 'élévations latérales haltères technique',
  },
  presse: {
    muscles: 'Cuisses, fessiers', gear: 'Presse à cuisses (45°)',
    steps: ['Assieds-toi, dos bien collé au dossier.', 'Pieds au milieu ou en haut de la plateforme, écartés comme les hanches.', 'Déverrouille et descends doucement jusqu’à avoir les genoux à 90°.', 'Pousse dans les talons sans verrouiller les genoux en haut.'],
    errors: ['Décoller les fesses du siège en bas.', 'Tendre complètement les genoux en haut.'],
    video: 'presse à cuisses technique femme',
  },
  fente_bulgare: {
    muscles: 'Fessiers, cuisses', gear: 'Banc (+ haltères quand c’est facile)',
    steps: ['Dos au banc, pose le dessus du pied arrière sur le banc.', 'Pied avant assez loin devant toi.', 'Descends tout droit jusqu’à ce que la cuisse avant soit presque à l’horizontale.', 'Remonte en poussant dans le talon avant. Fais toutes les reps puis change de jambe.'],
    errors: ['Pied avant trop près du banc.', 'Genou avant qui rentre vers l’intérieur.'],
    video: 'fente bulgare technique débutant',
  },
  leg_curl: {
    muscles: 'Arrière des cuisses', gear: 'Machine leg curl allongé',
    steps: ['Allonge-toi sur le ventre, le coussin juste au-dessus des talons.', 'Tiens les poignées, hanches collées au banc.', 'Plie les genoux pour ramener le coussin vers les fesses.', 'Redescends lentement.'],
    errors: ['Hanches qui décollent du banc.', 'Laisser retomber la charge.'],
    video: 'leg curl allongé technique',
  },
  kickback: {
    muscles: 'Fessiers', gear: 'Poulie basse + sangle de cheville',
    steps: ['Attache la sangle à ta cheville, face à la poulie, mains sur la machine.', 'Buste légèrement penché, genou d’appui un peu fléchi.', 'Pousse la jambe vers l’arrière en serrant la fesse.', 'Reviens lentement. Fais toutes les reps puis change de jambe.'],
    errors: ['Cambrer le bas du dos pour monter plus haut.', 'Se balancer avec l’élan.'],
    video: 'kickback poulie fessiers technique',
  },
  dev_epaules: {
    muscles: 'Épaules, triceps', gear: 'Haltères + banc avec dossier',
    steps: ['Assise, dos bien contre le dossier.', 'Haltères à hauteur des épaules, paumes vers l’avant.', 'Pousse les haltères au-dessus de la tête.', 'Redescends lentement à hauteur des oreilles.'],
    errors: ['Cambrer le dos.', 'Descendre trop vite.'],
    video: 'développé épaules haltères assis technique',
  },
  rowing_haltere: {
    muscles: 'Dos, biceps', gear: 'Un haltère + banc',
    steps: ['Un genou et une main sur le banc, dos plat.', 'Haltère dans l’autre main, bras tendu.', 'Tire le coude vers la hanche en gardant le bras près du corps.', 'Redescends lentement. Fais toutes les reps puis change de bras.'],
    errors: ['Tourner le buste pour monter la charge.', 'Arrondir le dos.'],
    video: 'rowing haltère un bras technique',
  },
  triceps_poulie: {
    muscles: 'Arrière des bras (triceps)', gear: 'Poulie haute avec corde',
    steps: ['Face à la poulie, tiens la corde, coudes collés au corps.', 'Pousse vers le bas jusqu’à tendre les bras.', 'Écarte un peu la corde en bas.', 'Remonte lentement jusqu’aux avant-bras à l’horizontale.'],
    errors: ['Coudes qui bougent.', 'Se pencher sur la charge.'],
    video: 'extension triceps poulie corde technique',
  },
  planche: {
    muscles: 'Ventre, gainage', gear: 'Aucun (tapis)',
    steps: ['Appuie-toi sur les avant-bras, coudes sous les épaules.', 'Tends les jambes, appui sur la pointe des pieds (ou sur les genoux au début).', 'Corps bien droit de la tête aux talons, serre le ventre et les fessiers.', 'Tiens 20 à 40 secondes en respirant calmement.'],
    errors: ['Laisser tomber les hanches.', 'Bloquer sa respiration.'],
    video: 'planche gainage débutant',
  },
};

// Animations GIF (© Gym visual — https://gymvisual.com/), chargées depuis le jeu de données
// public hasaneyldrm/exercises-dataset. Elles ne sont pas copiées dans ce dépôt : le téléphone
// les télécharge et les garde en mémoire pour pouvoir les afficher sans internet.
const GIF_BASE = 'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/videos/';
const GIF_CREDIT = 'Animations © Gym visual — gymvisual.com';
const EX_GIF = {
  hip_thrust: '1409-qKBpF7I', goblet_squat: '1760-yn8yg1r', sdt_roumain: '1459-rR0LJzx', abduction: '0597-CHpahtl',
  tirage_vertical: '0150-eYnzaCm', dev_incline: '0314-ns0SIbU', rowing_assis: '0861-fUBheHs', elev_laterales: '0334-DsgkuIt',
  presse: '1463-2Qh2J1e', fente_bulgare: '0410-qx4fgX7', leg_curl: '0586-17lJ1kr', kickback: '0228-Kpajagk',
  dev_epaules: '0405-znQUdHY', rowing_haltere: '0292-C0MA9bC', triceps_poulie: '0200-dU605di', planche: '2135-VBAWRPG',
};
const gifUrl = (exId) => GIF_BASE + EX_GIF[exId] + '.gif';

function gifImg(exId, cls = 'gif') {
  if (!EX_GIF[exId]) return '';
  return `<span class="gif-box ${cls}"><img src="${gifUrl(exId)}" alt="" decoding="async" onerror="this.parentElement.classList.add('off')"><span class="gif-off">📶<br>GIF visible<br>avec internet</span></span>`;
}

// Télécharge les 16 GIF une fois (avec internet) pour qu'ils marchent ensuite hors ligne.
async function prefetchGifs() {
  if (!('caches' in window) || !navigator.onLine) return;
  const cache = await caches.open('farah-gifs');
  for (const id of Object.keys(EX_GIF)) {
    const url = gifUrl(id);
    if (await cache.match(url)) continue;
    try { const r = await fetch(url, { mode: 'cors' }); if (r.ok) await cache.put(url, r); } catch (e) { /* on réessaiera plus tard */ }
  }
}
