package app.thehourbrief;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.net.Uri;
import android.os.Build;
import android.util.Log;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Map;

/**
 * The 9 AM sprint's countdown on Android (owner, 2026-12-25: "do a 5 min countdown timer at 9 am" with "some nice banner").
 *
 * - showPush: the 09:00 push (a data-only message, see TimerMessagingService and api/_push.js sendSprint) drawn as a
 *   notification whose clock counts down to the end of the five minutes, with the sprint banner as its big picture.
 * - showLive: while a sprint runs in the app (timer.js → HBNative.sprintStart), a quiet ongoing notification with the same
 *   counting-down clock, so leaving the app still shows the time left. sprintEnd removes it.
 * Both use one notification id, so the push turns into the running clock when the sprint starts.
 */
final class SprintNotify {
    static final int ID = 905;
    private static final String CH_PUSH = "sprint";
    private static final String CH_LIVE = "sprint_live";
    private static final String SITE = "https://the-hour-brief.vercel.app";

    private SprintNotify() {}

    private static void channels(Context ctx) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = ctx.getSystemService(NotificationManager.class);
        if (nm == null) return;
        if (nm.getNotificationChannel(CH_PUSH) == null) {
            NotificationChannel c = new NotificationChannel(CH_PUSH, "The 5-minute sprint", NotificationManager.IMPORTANCE_HIGH);
            c.setDescription("The morning push that starts your five minutes");
            nm.createNotificationChannel(c);
        }
        if (nm.getNotificationChannel(CH_LIVE) == null) {
            NotificationChannel c = new NotificationChannel(CH_LIVE, "Sprint clock", NotificationManager.IMPORTANCE_LOW);
            c.setDescription("The time left while a sprint is running");
            c.setShowBadge(false);
            nm.createNotificationChannel(c);
        }
    }

    private static PendingIntent open(Context ctx, String url) {
        Intent in = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
        in.setClass(ctx, MainActivity.class);
        in.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0);
        return PendingIntent.getActivity(ctx, ID, in, flags);
    }

    private static boolean allowed(Context ctx) {
        if (Build.VERSION.SDK_INT >= 33 && ContextCompat.checkSelfPermission(ctx, android.Manifest.permission.POST_NOTIFICATIONS) != android.content.pm.PackageManager.PERMISSION_GRANTED) return false;
        return NotificationManagerCompat.from(ctx).areNotificationsEnabled();
    }

    private static Bitmap fetch(String src) {
        if (src == null || !src.startsWith("https://")) return null;
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL(src).openConnection();
            c.setConnectTimeout(5000);
            c.setReadTimeout(8000);
            try (InputStream in = c.getInputStream()) { return BitmapFactory.decodeStream(in); }
        } catch (Exception e) {
            Log.w("HourBrief", "sprint: no banner: " + e);
            return null;
        } finally {
            if (c != null) c.disconnect();
        }
    }

    private static NotificationCompat.Builder base(Context ctx, String channel, long end) {
        long now = System.currentTimeMillis();
        return new NotificationCompat.Builder(ctx, channel)
            .setSmallIcon(R.drawable.ic_stat_thb)
            .setColor(0xFF5B3E96)
            .setWhen(end)
            .setShowWhen(true)
            .setUsesChronometer(true)
            .setChronometerCountDown(true)
            .setTimeoutAfter(Math.max(1000, end - now))
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC);
    }

    /** The 09:00 push. Runs on FCM's background thread, so the banner can be downloaded here. */
    static void showPush(Context ctx, Map<String, String> d) {
        try {
            channels(ctx);
            if (!allowed(ctx)) return;
            long end = Long.parseLong(d.get("end"));
            if (end <= System.currentTimeMillis()) return;
            String title = d.get("title") != null ? d.get("title") : "Your 5-minute sprint starts now";
            String body = d.get("body") != null ? d.get("body") : "The brief, the quiz and The Hour Word. Tap to start.";
            String url = d.get("url") != null && d.get("url").startsWith(SITE) ? d.get("url") : SITE + "/?timer=1&end=" + end + "&src=push-timer-n";
            PendingIntent go = open(ctx, url);
            NotificationCompat.Builder b = base(ctx, CH_PUSH, end)
                .setContentTitle(title)
                .setContentText(body)
                .setContentIntent(go)
                .setAutoCancel(true)
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .addAction(0, "Start my 5 minutes", go);
            Bitmap pic = fetch(d.get("image"));
            if (pic != null) b.setLargeIcon(pic).setStyle(new NotificationCompat.BigPictureStyle().bigPicture(pic).bigLargeIcon((Bitmap) null).setSummaryText(body));
            else b.setStyle(new NotificationCompat.BigTextStyle().bigText(body));
            NotificationManagerCompat.from(ctx).notify(ID, b.build());
        } catch (SecurityException e) {
            Log.w("HourBrief", "sprint: not allowed to notify");
        } catch (Exception e) {
            Log.w("HourBrief", "sprint: push not shown: " + e);
        }
    }

    /** A sprint running in the app: the time left, quietly, until it ends. */
    static void showLive(Context ctx, long end, String label) {
        try {
            channels(ctx);
            if (!allowed(ctx) || end <= System.currentTimeMillis()) return;
            ctx.getSharedPreferences("hb_sprint", 0).edit().putLong("end", end).apply();
            String text = (label == null || label.isEmpty() ? "" : label + " · ") + "the brief, the quiz and the word";
            NotificationCompat.Builder b = base(ctx, CH_LIVE, end)
                .setContentTitle("The 5-minute sprint")
                .setContentText(text)
                .setContentIntent(open(ctx, SITE + "/?timer=1&end=" + end + "&src=sprint-live"))
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setSilent(true)
                .setPriority(NotificationCompat.PRIORITY_LOW);
            NotificationManagerCompat.from(ctx).notify(ID, b.build());
        } catch (SecurityException e) {
            Log.w("HourBrief", "sprint: not allowed to notify");
        } catch (Exception e) {
            Log.w("HourBrief", "sprint: clock not shown: " + e);
        }
    }

    static void update(Context ctx, String label) {
        long end = ctx.getSharedPreferences("hb_sprint", 0).getLong("end", 0);
        if (end > System.currentTimeMillis()) showLive(ctx, end, label);
    }

    static void cancel(Context ctx) {
        ctx.getSharedPreferences("hb_sprint", 0).edit().remove("end").apply();
        try { NotificationManagerCompat.from(ctx).cancel(ID); } catch (Exception e) { /* gone */ }
    }
}
