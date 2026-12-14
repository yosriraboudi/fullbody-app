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
// Lendemain d'une séance : rappel de rattrapage (le téléphone ne l'affiche que si la séance n'a pas été faite).
const missed = { Tue: 'A', Thu: 'B', Sat: 'C' }[day];
const ymd = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(d);
const yesterday = ymd(new Date(Date.now() - 86400000));

let payload;
if (kind === 'test') {
  payload = { title: 'Full Body 💪', body: 'Les notifications marchent ! Tu recevras tes rappels lundi, mercredi et vendredi, et un rappel de rattrapage le lendemain si tu rates une séance.' };
} else if (kind === 'test-rattrapage') {
  // Test du rappel de rattrapage, n'importe quel jour : fait comme si la séance A était à rattraper depuis aujourd'hui.
  // S'affiche si la séance A n'a pas encore été faite aujourd'hui ; ne s'affiche pas si elle est faite.
  payload = { title: 'Test rattrapage : séance A 🔁', body: 'Le rappel de rattrapage marche ! (Il ne s’affiche pas si la séance est déjà faite.)', catchup: 'A', since: ymd(new Date()) };
} else if (!session && missed) {
  payload = kind === 'morning'
    ? { title: `Séance ${missed} ratée hier ? 🔁`, body: 'Pas grave : rattrape-la ce soir à 20h. Jamais deux séances ratées de suite !', catchup: missed, since: yesterday }
    : { title: `Rattrapage séance ${missed} dans 30 min ⏰`, body: 'Ouvre l’app : la séance à rattraper est en haut de l’accueil.', catchup: missed, since: yesterday };
} else if (!session) {
  console.log(`Pas de séance aujourd'hui (${day}).`); process.exit(0);
} else if (kind === 'morning') {
  payload = { title: `Séance ${session} ce soir 💪`, body: 'Rendez-vous à 20h. Prépare ton sac et mange bien aujourd’hui !' };
} else {
  payload = { title: `Séance ${session} dans 30 min ⏰`, body: 'C’est bientôt l’heure. Ouvre l’app pour voir tes exercices.' };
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
