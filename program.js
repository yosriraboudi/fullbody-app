// Programme Full Body 3 jours (A lundi, B mercredi, C vendredi).
// unit : 'reps' | 's' (secondes) | 'm' (mètres)
// big : gros exercice (repos 90–120 s) ; sinon petit (60 s)
// lower : bas du corps (+2,5–5 kg) ; sinon haut du corps (+1–2,5 kg)
// load : true si on note une charge (kg)
const PROGRAM = {
  A: {
    name: 'Full Body A',
    day: 1,
    exercises: [
      { id: 'dev_couche', name: 'Développé couché', min: 6, max: 10, unit: 'reps', big: true, load: true, tip: 'Omoplates serrées, pieds ancrés.' },
      { id: 'rowing', name: 'Rowing (barre ou poulie)', min: 8, max: 12, unit: 'reps', big: true, load: true, tip: 'Tire vers le bas des côtes, pause 1 s.' },
      { id: 'fentes', name: 'Fentes', min: 10, max: 10, unit: 'reps', side: 'jambe', big: true, lower: true, load: true, tip: 'Grand pas, genou arrière près du sol.' },
      { id: 'ext_triceps_nuque', name: 'Extension triceps nuque', min: 10, max: 12, unit: 'reps', load: true },
      { id: 'curl', name: 'Curl', min: 10, max: 12, unit: 'reps', load: true },
      { id: 'elev_laterales', name: 'Élévations latérales', min: 12, max: 15, unit: 'reps', load: true },
      { id: 'planche', name: 'Gainage : planche', min: 30, max: 45, unit: 's', load: false },
      { id: 'dead_bug', name: 'Gainage : dead bug', min: 10, max: 10, unit: 'reps', side: 'côté', load: false },
    ],
  },
  B: {
    name: 'Full Body B',
    day: 3,
    exercises: [
      { id: 'sdt_roumain', name: 'Soulevé de terre roumain', min: 8, max: 10, unit: 'reps', big: true, lower: true, load: true, tip: 'Hanches en arrière, dos plat, barre près des jambes.' },
      { id: 'dev_epaules', name: 'Développé épaules assis', min: 8, max: 10, unit: 'reps', big: true, load: true, tip: 'Ne cambre pas le dos.' },
      { id: 'fente_laterale', name: 'Fente latérale', min: 10, max: 10, unit: 'reps', side: 'côté', big: true, lower: true, load: true },
      { id: 'shrug', name: 'Shrug', min: 12, max: 12, unit: 'reps', load: true },
      { id: 'mollets', name: 'Mollets debout', min: 12, max: 15, unit: 'reps', lower: true, load: true },
      { id: 'oiseau', name: 'Oiseau', min: 15, max: 15, unit: 'reps', load: true, tip: 'Coudes en premier, charge légère.' },
      { id: 'releve_genoux', name: 'Gainage : relevé de genoux', min: 12, max: 12, unit: 'reps', load: false },
      { id: 'planche_laterale', name: 'Gainage : planche latérale', min: 30, max: 30, unit: 's', side: 'côté', load: false },
    ],
  },
  C: {
    name: 'Full Body C',
    day: 5,
    exercises: [
      { id: 'farmer', name: "Farmer's walk", min: 30, max: 40, unit: 'm', big: true, lower: true, load: true, tip: 'Haltères lourds, posture droite, petits pas rapides.' },
      { id: 'goblet_squat', name: 'Goblet squat', min: 10, max: 12, unit: 'reps', big: true, lower: true, load: true, tip: "Coudes à l'intérieur des genoux, descends entre les hanches." },
      { id: 'dev_incline', name: 'Développé incliné', min: 8, max: 10, unit: 'reps', big: true, load: true, tip: 'Banc à 30°, contrôle la descente.' },
      { id: 'rowing_appuye', name: 'Rowing poitrine appuyée', min: 10, max: 12, unit: 'reps', big: true, load: true },
      { id: 'ext_triceps_allonge', name: 'Extension triceps allongé', min: 10, max: 12, unit: 'reps', load: true },
      { id: 'curl_marteau', name: 'Curl marteau', min: 10, max: 12, unit: 'reps', load: true },
      { id: 'crunch_poulie', name: 'Gainage : crunch poulie', min: 12, max: 15, unit: 'reps', load: true },
      { id: 'pallof', name: 'Gainage : Pallof press', min: 10, max: 10, unit: 'reps', side: 'côté', load: true },
    ],
  },
};

const SETS_PER_EXERCISE = 3;
const PROGRAM_WEEKS = 12;

// Salle fermée : aucune séance prévue entre ces dates (incluses), et toute la suite du programme glisse d'une semaine.
// Les jours ne changent pas (A lundi, B mercredi, C vendredi) : chaque pause doit donc durer exactement 7 jours.
// Réveillon 2026 : A faite lundi 28/12, reprise avec la B mercredi 6/1.
const PAUSES = [{ from: '2026-12-30', to: '2027-01-05' }];
