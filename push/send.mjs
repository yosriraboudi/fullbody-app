// Envoie le rappel de séance par notification push (lancé par GitHub Actions).
// La configuration (abonnement du téléphone + clés) est dans le secret PUSH_CONFIG,
// généré par l'app dans Réglages → Notifications.
import webpush from 'web-push';

const raw = process.env.PUSH_CONFIG;
if (!raw) { console.log('PUSH_CONFIG absent : rien à envoyer.'); process.exit(0); }
const cfg = JSON.parse(Buffer.from(raw.trim(), 'base64').toString('utf8'));

const kind = process.env.KIND || 'test';
const tz = 'Africa/Tunis';
const day = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: tz }).format(new Date());
const session = { Mon: 'A', Wed: 'B', Fri: 'C' }[day];

let payload;
if (kind === 'test') {
  payload = { title: 'Full Body 💪', body: 'Les notifications marchent ! Tu recevras tes rappels lundi, mercredi et vendredi.' };
} else if (!session) {
  console.log(`Pas de séance aujourd'hui (${day}).`); process.exit(0);
} else if (kind === 'morning') {
  payload = { title: `Séance ${session} ce soir 💪`, body: 'Rendez-vous à 20h. Prépare ton sac et mange bien aujourd’hui !' };
} else {
  payload = { title: `Séance ${session} dans 30 min ⏰`, body: 'C’est bientôt l’heure. Ouvre l’app pour voir tes exercices.' };
}

webpush.setVapidDetails('mailto:noreply@example.com', cfg.publicKey, cfg.privateKey);
try {
  await webpush.sendNotification(cfg.subscription, JSON.stringify(payload), { TTL: 3600 });
  console.log('Notification envoyée :', payload.title);
} catch (e) {
  console.error('Échec de l’envoi :', e.statusCode, e.body);
  process.exit(1);
}
