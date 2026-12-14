package tn.yosri.fullbody;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Après un redémarrage, une mise à jour ou un changement d'heure : reprogramme le prochain rappel. */
public class BootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent intent) {
        Reminders.scheduleNext(c);
    }
}
