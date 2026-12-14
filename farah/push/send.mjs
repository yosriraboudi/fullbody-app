// Envoie les petits rappels de Farahti par notification push (lancé par GitHub Actions).
// La configuration (abonnement du téléphone + clés) est dans le secret PUSH_CONFIG_FARAH,
// générée par l'app dans Réglages → Petits rappels.
import webpush from 'web-push';

const raw = process.env.PUSH_CONFIG;
if (!raw) { console.log('PUSH_CONFIG_FARAH absent : rien à envoyer.'); process.exit(0); }
const cfg = JSON.parse(Buffer.from(raw.trim(), 'base64').toString('utf8'));

const kind = process.env.KIND || 'test';
const tz = 'Africa/Tunis';
const day = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: tz }).format(new Date());
const SESSIONS = {
  Mon: { name: 'Fessiers & cuisses', icon: '🍑' },
  Tue: { name: 'Haut du corps', icon: '🌸' },
  Thu: { name: 'Jambes & fessiers', icon: '🌷' },
  Fri: { name: 'Haut du corps & ventre', icon: '✨' },
};
const session = SESSIONS[day];

const MIDI = [
  'Coucou Farahti ! Ce soir à 20h : {s}. Pense à bien manger et à boire de l’eau 💧',
  'Petit rappel tout doux : {s} ce soir à 20h. Tu vas être géniale 💗',
  'Bonjour ma belle ! Séance {s} ce soir à 20h, prépare ton sac 🎀',
];
const SOIR = [
  'Dans 30 minutes : {s}. Tu es plus forte que tu ne crois 🌸',
  'C’est presque l’heure ! {s} à 20h, on y va doucement mais sûrement 💪',
  'Ta séance {s} commence dans 30 min. Fière de toi d’avance 💗',
];
const pick = (list) => list[new Date().getDate() % list.length].replace('{s}', session ? session.name.toLowerCase() : '');

let payload;
if (kind === 'test') {
  payload = { title: 'Entraînement 🌸', body: 'Les rappels marchent ! Tu en recevras le lundi, mardi, jeudi et vendredi à 12h et 19h30.' };
} else if (!session) {
  console.log(`Pas de séance aujourd'hui (${day}).`); process.exit(0);
} else if (kind === 'morning' || kind === 'midi') {
  payload = { title: `${session.icon} ${session.name} ce soir`, body: pick(MIDI) };
} else {
  payload = { title: `${session.icon} Séance dans 30 min`, body: pick(SOIR) };
}

webpush.setVapidDetails('mailto:noreply@example.com', cfg.publicKey, cfg.privateKey);
try {
  // urgency 'high' : Android livre tout de suite même si le téléphone est en veille (sinon le message
  // peut attendre la sortie de veille et expirer). Le rappel de midi reste valable 4 h, celui du soir 1 h.
  const res = await webpush.sendNotification(cfg.subscription, JSON.stringify(payload), {
    TTL: kind === 'morning' || kind === 'midi' ? 4 * 3600 : 3600,
    urgency: 'high',
  });
  console.log('Réponse du service push :', res.statusCode);
  console.log('Notification envoyée :', payload.title);
} catch (e) {
  console.error('Échec de l’envoi :', e.statusCode, e.body);
  process.exit(1);
}
