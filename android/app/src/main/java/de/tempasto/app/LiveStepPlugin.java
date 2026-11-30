package de.tempasto.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.os.Build;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Dauerhafte, stille Benachrichtigung mit Countdown zum nächsten Teigschritt.
 * Android zählt selbst herunter (Chronometer), die App muss dafür nicht laufen.
 */
@CapacitorPlugin(name = "LiveStep")
public class LiveStepPlugin extends Plugin {
    private static final String CHANNEL = "tempasto-live2"; // normale Priorität, lautlos, auf dem Sperrbildschirm sichtbar
    private static final int ID = 4242;

    @PluginMethod
    public void show(PluginCall call) {
        try {
            Context ctx = getContext();
            NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) { call.resolve(); return; }
            String title = call.getString("title", "Tempasto");
            String text = call.getString("text", "");
            String chName = call.getString("channel", "Nächster Schritt");
            String sub = call.getString("sub", "");
            Integer step = call.getInt("step");
            Integer total = call.getInt("total");
            Double atD = call.getDouble("at");
            long at = atD == null ? 0L : atD.longValue();

            Notification.Builder b;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                try { nm.deleteNotificationChannel("tempasto-live"); } catch (Exception ignored) { }
                NotificationChannel ch = new NotificationChannel(CHANNEL, chName, NotificationManager.IMPORTANCE_DEFAULT);
                ch.setShowBadge(false);
                ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
                ch.setSound(null, null);
                ch.enableVibration(false);
                nm.createNotificationChannel(ch);
                b = new Notification.Builder(ctx, CHANNEL);
            } else {
                b = new Notification.Builder(ctx);
                b.setPriority(Notification.PRIORITY_DEFAULT);
                b.setSound(null);
                b.setDefaults(0);
            }

            Intent open = ctx.getPackageManager().getLaunchIntentForPackage(ctx.getPackageName());
            if (open != null) {
                open.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
                b.setContentIntent(PendingIntent.getActivity(ctx, 0, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
            }

            b.setSmallIcon(R.drawable.ic_stat_tempasto)
                .setColor(0xFFC2281B)
                .setContentTitle(title)
                .setContentText(text)
                .setOngoing(true)
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .setOnlyAlertOnce(true)
                .setAutoCancel(false);
            // Pizza-Logo rechts und Fortschritt durch den Plan
            try {
                Bitmap logo = BitmapFactory.decodeResource(ctx.getResources(), R.drawable.notif_logo);
                if (logo != null) b.setLargeIcon(logo);
            } catch (Exception ignored) { }
            if (total != null && step != null && total > 0) b.setProgress(total, Math.min(total, step + 1), false);
            // Kopfzeile bewusst schlicht: nur App-Name, kein Untertitel, keine Uhr
            b.setShowWhen(false);
            nm.notify(ID, b.build());
        } catch (Exception ignored) { }
        call.resolve();
    }

    @PluginMethod
    public void hide(PluginCall call) {
        try {
            NotificationManager nm = (NotificationManager) getContext().getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) nm.cancel(ID);
        } catch (Exception ignored) { }
        call.resolve();
    }
}
