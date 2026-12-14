// Programme de Farahti : 4 séances par semaine (lundi, mardi, jeudi, vendredi à 20h).
// Objectif : perdre du poids et dessiner la silhouette. Niveau débutante à intermédiaire.
// unit : 'reps' | 's' (secondes)
// big : gros exercice (repos 90 s) ; sinon petit (60 s)
// lower : bas du corps (+2,5 kg) ; sinon haut du corps (+1 kg)
// load : true si on note une charge (kg)
const PROGRAM = {
  A: {
    name: 'Fessiers & cuisses',
    icon: '🍑',
    day: 1,
    exercises: [
      { id: 'hip_thrust', name: 'Hip thrust (pont fessier barre)', min: 10, max: 12, unit: 'reps', big: true, lower: true, load: true, tip: 'Serre fort les fessiers en haut et garde le menton rentré.' },
      { id: 'goblet_squat', name: 'Goblet squat', min: 10, max: 12, unit: 'reps', big: true, lower: true, load: true, tip: 'Descends comme pour t’asseoir sur une chaise, talons au sol.' },
      { id: 'sdt_roumain', name: 'Soulevé de terre roumain', min: 10, max: 12, unit: 'reps', big: true, lower: true, load: true, tip: 'Pense « fesses en arrière », pas « dos en avant ».' },
      { id: 'abduction', name: 'Abduction machine', min: 15, max: 20, unit: 'reps', lower: true, load: true, tip: 'Penche-toi un peu vers l’avant pour mieux sentir le haut des fessiers.' },
    ],
  },
  B: {
    name: 'Haut du corps',
    icon: '🌸',
    day: 2,
    exercises: [
      { id: 'tirage_vertical', name: 'Tirage vertical', min: 10, max: 12, unit: 'reps', big: true, load: true, tip: 'Tire la barre vers le haut de la poitrine, poitrine fière.' },
      { id: 'dev_incline', name: 'Développé incliné haltères', min: 10, max: 12, unit: 'reps', big: true, load: true, tip: 'Banc à 30°, descends doucement.' },
      { id: 'rowing_assis', name: 'Rowing poulie assise', min: 10, max: 12, unit: 'reps', big: true, load: true, tip: 'Serre les omoplates comme si tu tenais un crayon entre elles.' },
      { id: 'elev_laterales', name: 'Élévations latérales', min: 12, max: 15, unit: 'reps', load: true, tip: 'Petits haltères, mouvement lent et contrôlé.' },
    ],
  },
  C: {
    name: 'Jambes & fessiers',
    icon: '🌷',
    day: 4,
    exercises: [
      { id: 'presse', name: 'Presse à cuisses', min: 12, max: 15, unit: 'reps', big: true, lower: true, load: true, tip: 'Pieds hauts sur la plateforme pour travailler plus les fessiers.' },
      { id: 'fente_bulgare', name: 'Fentes bulgares', min: 8, max: 10, unit: 'reps', side: 'jambe', big: true, lower: true, load: true, tip: 'Commence sans charge, l’équilibre vient vite.' },
      { id: 'leg_curl', name: 'Leg curl allongé', min: 12, max: 15, unit: 'reps', lower: true, load: true },
      { id: 'kickback', name: 'Kickback à la poulie', min: 12, max: 15, unit: 'reps', side: 'jambe', lower: true, load: true, tip: 'Le mouvement vient de la fesse, pas du bas du dos.' },
    ],
  },
  D: {
    name: 'Haut du corps & ventre',
    icon: '✨',
    day: 5,
    exercises: [
      { id: 'dev_epaules', name: 'Développé épaules haltères', min: 10, max: 12, unit: 'reps', big: true, load: true, tip: 'Dos bien collé au dossier.' },
      { id: 'rowing_haltere', name: 'Rowing haltère un bras', min: 10, max: 12, unit: 'reps', side: 'bras', big: true, load: true, tip: 'Tire le coude vers la hanche.' },
      { id: 'triceps_poulie', name: 'Extension triceps poulie', min: 12, max: 15, unit: 'reps', load: true, tip: 'Coudes collés au corps.' },
      { id: 'planche', name: 'Gainage : planche', min: 20, max: 40, unit: 's', load: false, tip: 'Corps bien droit, ventre et fessiers serrés.' },
    ],
  },
};

const SETS_PER_EXERCISE = 3;
const PROGRAM_WEEKS = 12;
const SESSIONS_PER_WEEK = Object.keys(PROGRAM).length;
