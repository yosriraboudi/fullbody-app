package tn.yosri.fullbody;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;

import org.json.JSONArray;
import org.json.JSONObject;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;

/**
 * Rappels de séance programmés dans le téléphone (comme une alarme) :
 * pas besoin d'internet ni de serveur, et ils sonnent même en veille.
 *  - lun / mer / ven (séances A / B / C) : 12h00 et 19h30 ;
 *  - mar / jeu / sam : rappel de rattrapage à 12h00 et 19h30, seulement si la séance de la veille n'est pas faite.
 */
public final class Reminders {
    // Le son d'un canal ne peut plus changer une fois créé : nouveau canal pour le son personnalisé.
    static final String CHANNEL = "rappels-son";
    static final String PREFS = "fullbody";
    /** Appli de Farah (lun/mar/jeu/ven, pas de rattrapage) ou de yosri. */
    static final boolean FARAH = "farah".equals(BuildConfig.FLAVOR);
    static final String DEF1 = "12:00";
    static final String DEF2 = "19:30";

    private Reminders() {}

    /** Séance prévue ce jour-là (A, B, C) ou null. */
    static String sessionOf(DayOfWeek d) {
        if (FARAH) {
            switch (d) {
                case MONDAY: return "🍑|Fessiers & cuisses";
                case TUESDAY: return "🌸|Haut du corps";
                case THURSDAY: return "🌷|Jambes & fessiers";
                case FRIDAY: return "✨|Haut du corps & ventre";
                default: return null;
            }
        }
        switch (d) {
            case MONDAY: return "A";
            case WEDNESDAY: return "B";
            case FRIDAY: return "C";
            default: return null;
        }
    }

    /** Séance de la veille à rattraper ce jour-là, ou null. */
    static String catchupOf(DayOfWeek d) {
        if (FARAH) return null;
        switch (d) {
            case TUESDAY: return "A";
            case THURSDAY: return "B";
            case SATURDAY: return "C";
            default: return null;
        }
    }

    static boolean remindersOn(Context c) {
        return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean("on", true);
    }

    static void setOn(Context c, boolean on) {
        c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putBoolean("on", on).apply();
        scheduleNext(c);
    }

    /** Les 2 heures de rappel choisies dans l'app (par défaut 12:00 et 19:30), dans l'ordre. */
    static LocalTime[] times(Context c) {
        SharedPreferences p = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        LocalTime a = parse(p.getString("t1", DEF1), DEF1), b = parse(p.getString("t2", DEF2), DEF2);
        return a.isAfter(b) ? new LocalTime[]{b, a} : new LocalTime[]{a, b};
    }

    static LocalTime parse(String v, String def) {
        try { return LocalTime.parse(v); } catch (Exception e) { return LocalTime.parse(def); }
    }

    static void setTimes(Context c, String t1, String t2) {
        LocalTime a = parse(t1, DEF1), b = parse(t2, DEF2);
        if (a.isAfter(b)) { LocalTime x = a; a = b; b = x; }
        c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString("t1", a.toString()).putString("t2", b.toString()).apply();
        scheduleNext(c);
    }

    static String timesJson(Context c) {
        LocalTime[] t = times(c);
        return "[\"" + t[0] + "\",\"" + t[1] + "\"]";
    }

    static void saveState(Context c, String json) {
        c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString("state", json).apply();
    }

    /** Prochain créneau (12h00 ou 19h30) d'un jour qui a un rappel. */
    static LocalDateTime nextSlot(LocalDateTime now, LocalTime[] times) {
        for (int i = 0; i < 8; i++) {
            LocalDate day = now.toLocalDate().plusDays(i);
            DayOfWeek dow = day.getDayOfWeek();
            if (sessionOf(dow) == null && catchupOf(dow) == null) continue;
            for (LocalTime t : times) {
                LocalDateTime slot = day.atTime(t);
                if (slot.isAfter(now)) return slot;
            }
        }
        return null;
    }

    static PendingIntent alarmIntent(Context c, String kind, int code) {
        Intent i = new Intent(c, AlarmReceiver.class).putExtra("kind", kind);
        return PendingIntent.getBroadcast(c, code, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static PendingIntent openApp(Context c) {
        Intent i = new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return PendingIntent.getActivity(c, 0, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static void setExact(Context c, long at, PendingIntent pi) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        boolean exactOk = Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms();
        if (exactOk) {
            // Type « réveil » : le plus fiable, le système ne le retarde jamais (même en veille / économie d'énergie).
            am.setAlarmClock(new AlarmManager.AlarmClockInfo(at, openApp(c)), pi);
        } else {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
        }
    }

    /** Programme le prochain rappel (appelé au démarrage de l'app, après chaque rappel et après un redémarrage). */
    static void scheduleNext(Context c) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        PendingIntent pi = alarmIntent(c, "rappel", 1);
        am.cancel(pi);
        if (!remindersOn(c)) return;
        LocalDateTime next = nextSlot(LocalDateTime.now(), times(c));
        if (next == null) return;
        long at = next.atZone(ZoneId.systemDefault()).toInstant().toEpochMilli();
        setExact(c, at, pi);
        boolean exact = Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms();
        c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putLong("next", at).putBoolean("exact", exact).apply();
    }

    /** Prochain rappel programmé, pour l'afficher dans l'app : {"at": millis, "exact": true}. */
    static String nextInfo(Context c) {
        SharedPreferences p = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        long at = p.getLong("next", 0);
        if (at < System.currentTimeMillis()) { scheduleNext(c); at = p.getLong("next", 0); }
        return "{\"at\":" + at + ",\"exact\":" + p.getBoolean("exact", false) + "}";
    }

    static void scheduleTest(Context c, int seconds) {
        setExact(c, System.currentTimeMillis() + seconds * 1000L, alarmIntent(c, "test", 2));
    }

    /** Une séance de ce type a-t-elle été terminée depuis cette date (incluse) ? */
    static boolean doneSince(JSONObject st, String type, LocalDate since) {
        JSONArray done = st.optJSONArray("done");
        if (done == null) return false;
        for (int i = 0; i < done.length(); i++) {
            JSONObject x = done.optJSONObject(i);
            if (x == null) continue;
            if (type.equals(x.optString("t")) && x.optString("d").compareTo(since.toString()) >= 0) return true;
        }
        return false;
    }

    /** Appelé à 12h00 / 19h30 : affiche le bon rappel s'il y a lieu. */
    static void fire(Context c) {
        LocalDateTime now = LocalDateTime.now();
        LocalDate today = now.toLocalDate();
        // 1er ou 2e rappel de la journée : celui dont l'heure est la plus proche.
        LocalTime[] t = times(c);
        long d1 = Math.abs(java.time.Duration.between(t[0], now.toLocalTime()).toMinutes());
        long d2 = Math.abs(java.time.Duration.between(t[1], now.toLocalTime()).toMinutes());
        boolean midi = d1 <= d2;
        JSONObject st;
        try {
            st = new JSONObject(c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("state", "{}"));
        } catch (Exception e) {
            st = new JSONObject();
        }
        String start = st.optString("startDate", "");

        if (FARAH) { fireFarah(c, st, today, midi); return; }
        String session = sessionOf(today.getDayOfWeek());
        String missed = catchupOf(today.getDayOfWeek());
        if (session != null) {
            if (!start.isEmpty() && today.toString().compareTo(start) < 0) return; // programme pas encore commencé
            if (doneSince(st, session, today)) return; // déjà faite aujourd'hui
            if (midi) notify(c, "Séance " + session + " ce soir 💪", "Rendez-vous à 20h. Prépare ton sac et mange bien aujourd’hui !");
            else notify(c, "Séance " + session + " bientôt ⏰", "C’est bientôt l’heure. Ouvre l’app pour voir tes exercices.");
        } else if (missed != null) {
            LocalDate yesterday = today.minusDays(1);
            if (!start.isEmpty() && yesterday.toString().compareTo(start) < 0) return;
            if (doneSince(st, missed, yesterday)) return; // déjà rattrapée (ou faite hier)
            if (midi) notify(c, "Séance " + missed + " ratée hier ? 🔁", "Pas grave : rattrape-la ce soir à 20h. Jamais deux séances ratées de suite !");
            else notify(c, "Rattrapage séance " + missed + " bientôt ⏰", "Ouvre l’app : la séance à rattraper est en haut de l’accueil.");
        }
    }

    static final String[] FARAH_MIDI = {
        "Coucou Farahti ! Ce soir à 20h : %s. Pense à bien manger et à boire de l’eau 💧",
        "Petit rappel tout doux : %s ce soir à 20h. Tu vas être géniale 💗",
        "Bonjour ma belle ! Séance %s ce soir à 20h, prépare ton sac 🎀",
    };
    static final String[] FARAH_SOIR = {
        "C’est bientôt l’heure : %s. Tu es plus forte que tu ne crois 🌸",
        "Presque l’heure ! %s à 20h, on y va doucement mais sûrement 💪",
        "Ta séance %s arrive bientôt. Fière de toi d’avance 💗",
    };

    static void fireFarah(Context c, JSONObject st, LocalDate today, boolean midi) {
        String s = sessionOf(today.getDayOfWeek());
        if (s == null) return;
        String start = st.optString("startDate", "");
        if (!start.isEmpty() && today.toString().compareTo(start) < 0) return;
        // Séance déjà faite aujourd'hui : pas de rappel.
        JSONArray done = st.optJSONArray("done");
        if (done != null) for (int i = 0; i < done.length(); i++) {
            JSONObject x = done.optJSONObject(i);
            if (x != null && today.toString().equals(x.optString("d"))) return;
        }
        String icon = s.substring(0, s.indexOf('|')), name = s.substring(s.indexOf('|') + 1);
        String[] list = midi ? FARAH_MIDI : FARAH_SOIR;
        String body = String.format(list[today.getDayOfMonth() % list.length], name.toLowerCase());
        notify(c, midi ? icon + " " + name + " ce soir" : icon + " Séance bientôt", body);
    }

    static void ensureChannel(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        nm.deleteNotificationChannel("rappels"); // ancien canal (son par défaut)
        NotificationChannel ch = new NotificationChannel(CHANNEL, "Rappels de séance", NotificationManager.IMPORTANCE_HIGH);
        // Son de l'appli : sifflet de coach (yosri) ou papillon cartoon (Farah).
        ch.setSound(android.net.Uri.parse("android.resource://" + c.getPackageName() + "/" + R.raw.rappel),
                new android.media.AudioAttributes.Builder()
                        .setUsage(android.media.AudioAttributes.USAGE_NOTIFICATION)
                        .setContentType(android.media.AudioAttributes.CONTENT_TYPE_SONIFICATION)
                        .build());
        ch.setDescription("Rappels les jours de séance");
        ch.enableVibration(true);
        ch.setVibrationPattern(new long[]{0, 200, 100, 200});
        nm.createNotificationChannel(ch);
    }

    static void notify(Context c, String title, String body) {
        ensureChannel(c);
        NotificationCompat.Builder b = new NotificationCompat.Builder(c, CHANNEL)
                .setSmallIcon(R.drawable.ic_notif)
                .setColor(BuildConfig.ACCENT)
                .setContentTitle(title)
                .setContentText(body)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setCategory(NotificationCompat.CATEGORY_REMINDER)
                .setVibrate(new long[]{0, 200, 100, 200})
                .setAutoCancel(true)
                .setContentIntent(openApp(c));
        try {
            NotificationManagerCompat.from(c).notify(1, b.build());
        } catch (SecurityException e) {
            // notifications refusées par l'utilisateur
        }
    }
}
