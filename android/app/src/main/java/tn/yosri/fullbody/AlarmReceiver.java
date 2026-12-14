package tn.yosri.fullbody;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class AlarmReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent intent) {
        if ("test".equals(intent.getStringExtra("kind"))) {
            if (Reminders.FARAH) Reminders.notify(c, "Entraînement 🌸", "Coucou Farahti ! Les petits rappels marchent, même téléphone en veille 💗");
            else Reminders.notify(c, "Test réussi 💪", "Les rappels marchent, même téléphone en veille !");
            return;
        }
        try {
            Reminders.fire(c);
        } finally {
            Reminders.scheduleNext(c);
        }
    }
}
