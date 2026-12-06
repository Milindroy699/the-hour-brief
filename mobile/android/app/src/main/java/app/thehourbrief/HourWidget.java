package app.thehourbrief;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.Log;
import android.util.SizeF;
import android.widget.RemoteViews;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.TimeZone;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Home-screen widget (v2, 2026-12-05). One featured story over its own picture (AI in the morning, Business at midday,
 * Markets after the close), the reader's streak or today's score, and Listen / Quiz in one tap. Three layouts: small
 * (the story), medium (story + bar), large (story, the other two lanes, bar); Android 12+ switches between them as the
 * widget is resized, older Android picks one from the size it was given.
 * Data: /widget.json (tools/seo/build.mjs, every deploy) + the day's story pictures (R2 social/art/<date>/index.json,
 * story-art.yml). Personal state (streak, today's score) comes from the app itself: mobile.js -> HBNative.setWidgetState.
 * Everything is kept, so the widget shows straight away and offline.
 */
public class HourWidget extends AppWidgetProvider {
    static final String SITE = "https://the-hour-brief.vercel.app";
    static final String ART = "https://pub-1dafea4a948540db8413a044895e083c.r2.dev/social/art/";
    private static final String PREFS = "hb_widget";
    private static final String[] LANES = { "ai", "biz", "mkt" };
    static final String ACTION_REFRESH = "app.thehourbrief.WIDGET_REFRESH";

    // Android only updates widgets every few hours at best, and battery saving can hold that off for a day with no
    // network when it does run (owner, 2026-12-06: still yesterday's stories the next day). So the widget books its own
    // wake-up: just after 7:10 IST for the new edition, every 3 hours otherwise, every 20 minutes while today's edition
    // hasn't arrived. setAndAllowWhileIdle may run even in battery saving, with a short network window.
    static void schedule(Context ctx) {
        try {
            android.app.AlarmManager am = (android.app.AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
            int[] ids = AppWidgetManager.getInstance(ctx).getAppWidgetIds(new ComponentName(ctx, HourWidget.class));
            Intent i = new Intent(ctx, HourWidget.class).setAction(ACTION_REFRESH);
            PendingIntent pi = PendingIntent.getBroadcast(ctx, 7, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            if (ids.length == 0) { am.cancel(pi); return; }
            Calendar now = Calendar.getInstance(TimeZone.getTimeZone("Asia/Kolkata"));
            Calendar seven = (Calendar) now.clone();
            seven.set(Calendar.HOUR_OF_DAY, 7); seven.set(Calendar.MINUTE, 10); seven.set(Calendar.SECOND, 0);
            String today = new SimpleDateFormat("yyyy-MM-dd", Locale.US) {{ setTimeZone(TimeZone.getTimeZone("Asia/Kolkata")); }}.format(now.getTime());
            String have = "";
            try { have = new JSONObject(ctx.getSharedPreferences(PREFS, 0).getString("feed", "{}")).optString("date", ""); } catch (Exception e) { /* none */ }
            long t;
            if (!today.equals(have) && !now.before(seven)) t = now.getTimeInMillis() + 20 * 60000L;
            else {
                if (!seven.after(now)) seven.add(Calendar.DAY_OF_MONTH, 1);
                t = Math.min(seven.getTimeInMillis(), now.getTimeInMillis() + 3 * 3600000L);
            }
            am.setAndAllowWhileIdle(android.app.AlarmManager.RTC_WAKEUP, t, pi);
        } catch (Exception e) {
            Log.w("HourBrief", "widget: schedule failed: " + e);
        }
    }

    @Override
    public void onReceive(Context ctx, Intent intent) {
        if (ACTION_REFRESH.equals(intent.getAction())) {
            final PendingResult pending = goAsync();
            final Context app = ctx.getApplicationContext();
            new Thread(() -> { try { refresh(app); } finally { schedule(app); pending.finish(); } }).start();
            return;
        }
        super.onReceive(ctx, intent);
    }

    @Override
    public void onDisabled(Context ctx) { schedule(ctx); }   // the last one removed: cancels the wake-up

    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
        redraw(ctx);
        final PendingResult pending = goAsync();
        final Context app = ctx.getApplicationContext();
        new Thread(() -> { try { refresh(app); } finally { schedule(app); pending.finish(); } }).start();
    }

    @Override
    public void onAppWidgetOptionsChanged(Context ctx, AppWidgetManager mgr, int id, Bundle opts) {
        redraw(ctx);   // resized: older Android needs the layout picked again
    }

    /** Fetch the feed and the day's pictures, then redraw. From onUpdate and whenever the app comes to the front. */
    static void refresh(Context ctx) {
        try {
            String feed = get(SITE + "/widget.json");
            if (feed == null) return;
            JSONObject f = new JSONObject(feed);
            SharedPreferences p = ctx.getSharedPreferences(PREFS, 0);
            p.edit().putString("feed", feed).apply();
            String date = f.optString("date", "");
            if (!date.isEmpty() && !date.equals(p.getString("picsDate2", ""))) {
                String idx = get(ART + date + "/index.json");
                JSONObject stories = idx == null ? null : new JSONObject(idx).optJSONObject("stories");
                int got = 0;
                for (String lane : LANES) {
                    JSONObject s = stories == null ? null : stories.optJSONObject(lane + "-1");
                    File out = new File(ctx.getFilesDir(), "hbw2_" + lane + ".jpg");
                    if (s != null && save(ART + date + "/" + s.optString("f"), out)) got++;
                    else out.delete();
                }
                if (got > 0 || stories != null) p.edit().putString("picsDate2", date).apply();   // pictures not made yet: try again next time
            }
            redraw(ctx);
        } catch (Exception e) {
            Log.w("HourBrief", "widget: refresh failed: " + e);
        }
    }

    /** Redraw every widget from what is kept (no network): after a refresh, a resize, or the app's new state. */
    static void redraw(Context ctx) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
        int[] ids = mgr.getAppWidgetIds(new ComponentName(ctx, HourWidget.class));
        for (int id : ids) {
            try { mgr.updateAppWidget(id, views(ctx, mgr, id)); } catch (Exception e) { Log.w("HourBrief", "widget: draw failed: " + e); }
        }
    }

    private static RemoteViews views(Context ctx, AppWidgetManager mgr, int id) {
        if (Build.VERSION.SDK_INT >= 31) {
            Map<SizeF, RemoteViews> m = new HashMap<>();
            m.put(new SizeF(110f, 100f), build(ctx, R.layout.hb_widget_small));
            m.put(new SizeF(220f, 150f), build(ctx, R.layout.hb_widget));
            m.put(new SizeF(220f, 280f), build(ctx, R.layout.hb_widget_large));
            return new RemoteViews(m);
        }
        Bundle o = mgr.getAppWidgetOptions(id);
        int w = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 250), h = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 180);
        int layout = (w < 200 || h < 140) ? R.layout.hb_widget_small : h >= 280 ? R.layout.hb_widget_large : R.layout.hb_widget;
        return build(ctx, layout);
    }

    private static RemoteViews build(Context ctx, int layout) {
        RemoteViews v = new RemoteViews(ctx.getPackageName(), layout);
        SharedPreferences p = ctx.getSharedPreferences(PREFS, 0);
        String date = "";
        JSONObject[] byLane = new JSONObject[3];
        try {
            String feed = p.getString("feed", null);
            JSONObject f = feed == null ? null : new JSONObject(feed);
            if (f != null) {
                date = f.optString("date", "");
                JSONArray items = f.optJSONArray("items");
                for (int i = 0; items != null && i < items.length(); i++) {
                    JSONObject it = items.getJSONObject(i);
                    String lane = it.optString("id").split("-")[0];
                    for (int k = 0; k < 3; k++) if (LANES[k].equals(lane) && byLane[k] == null) byLane[k] = it;
                }
            }
        } catch (Exception e) { Log.w("HourBrief", "widget: bad feed: " + e); }

        // the featured lane by the clock (IST): AI until 11, Business until 15:30, then Markets (after the close)
        Calendar now = Calendar.getInstance(TimeZone.getTimeZone("Asia/Kolkata"));
        int mins = now.get(Calendar.HOUR_OF_DAY) * 60 + now.get(Calendar.MINUTE);
        int lead = mins < 11 * 60 ? 0 : mins < 15 * 60 + 30 ? 1 : 2;
        if (byLane[lead] == null) for (int k = 0; k < 3; k++) if (byLane[k] != null) { lead = k; break; }

        try { v.setTextViewText(R.id.hbw_date, new SimpleDateFormat("EEE d MMM", Locale.ENGLISH).format(new SimpleDateFormat("yyyy-MM-dd", Locale.US).parse(date))); }
        catch (Exception e) { v.setTextViewText(R.id.hbw_date, ""); }

        JSONObject hero = byLane[lead];
        if (hero != null) {
            v.setTextViewText(R.id.hbw_lane0, hero.optString("lane").toUpperCase(Locale.ENGLISH));
            v.setInt(R.id.hbw_lane0, "setBackgroundResource", lead == 0 ? R.drawable.hbw_chip_ai : lead == 1 ? R.drawable.hbw_chip_biz : R.drawable.hbw_chip_mkt);
            v.setTextViewText(R.id.hbw_title0, hero.optString("title"));
            v.setOnClickPendingIntent(R.id.hbw_hero, open(ctx, story(date, hero), 10));
        } else {
            v.setTextViewText(R.id.hbw_lane0, "TODAY");
            v.setTextViewText(R.id.hbw_title0, "Today’s brief lands at 7 AM");
            v.setOnClickPendingIntent(R.id.hbw_hero, open(ctx, SITE + "/?src=widget", 10));
        }
        Bitmap pic = picture(ctx, LANES[lead]);
        if (pic != null) v.setImageViewBitmap(R.id.hbw_pic, pic);
        else v.setImageViewResource(R.id.hbw_pic, R.drawable.hbw_sky);   // the brand's night sky until the story pictures arrive

        if (layout == R.layout.hb_widget_large) {
            int row = 1;
            for (int k = 0; k < 3 && row <= 2; k++) {
                if (k == lead || byLane[k] == null) continue;
                int laneId = row == 1 ? R.id.hbw_lane1 : R.id.hbw_lane2, titleId = row == 1 ? R.id.hbw_title1 : R.id.hbw_title2, rowId = row == 1 ? R.id.hbw_row1 : R.id.hbw_row2;
                v.setTextViewText(laneId, byLane[k].optString("lane").toUpperCase(Locale.ENGLISH));
                v.setTextViewText(titleId, byLane[k].optString("title"));
                v.setOnClickPendingIntent(rowId, open(ctx, story(date, byLane[k]), 10 + row));
                row++;
            }
        }

        if (layout != R.layout.hb_widget_small) {
            // the reader's own state, from the app (HBNative.setWidgetState): streak, and today's score once played
            String streakText = "🔥  Start a streak today", quizText = "Quiz";
            try {
                JSONObject st = new JSONObject(p.getString("state", "{}"));
                int streak = st.optInt("streak", 0);
                String today = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(now.getTime());
                boolean played = today.equals(st.optString("playedDay", ""));
                if (played) { quizText = "✓ " + st.optInt("score", 0) + "/" + st.optInt("total", 5); streakText = "🔥  " + Math.max(streak, 1) + "-day streak"; }
                else if (streak > 0) streakText = "🔥  Keep your " + streak + "-day streak";
            } catch (Exception e) { /* defaults */ }
            v.setTextViewText(R.id.hbw_streak, streakText);
            v.setTextViewText(R.id.hbw_quiz, quizText);
            v.setOnClickPendingIntent(R.id.hbw_quiz, open(ctx, SITE + "/?quiz=1&src=widget", 2));
            v.setOnClickPendingIntent(R.id.hbw_streak, open(ctx, SITE + "/?quiz=1&src=widget", 3));
            v.setOnClickPendingIntent(R.id.hbw_listen, open(ctx, SITE + "/?audio=1&src=widget", 4));
        }
        v.setOnClickPendingIntent(R.id.hbw_root, open(ctx, SITE + "/?src=widget", 1));
        return v;
    }

    private static String story(String date, JSONObject it) {
        return SITE + "/archive/" + date + ".html?src=widget#" + it.optString("id");
    }

    private static PendingIntent open(Context ctx, String url, int code) {
        Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(url), ctx, MainActivity.class);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(ctx, code, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static Bitmap picture(Context ctx, String lane) {
        File f = new File(ctx.getFilesDir(), "hbw2_" + lane + ".jpg");
        return f.exists() ? BitmapFactory.decodeFile(f.getPath()) : null;
    }

    private static String get(String url) {
        try {
            HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
            c.setConnectTimeout(8000); c.setReadTimeout(8000); c.setUseCaches(false);
            if (c.getResponseCode() != 200) return null;
            InputStream in = c.getInputStream();
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            for (int n; (n = in.read(buf)) > 0; ) out.write(buf, 0, n);
            in.close();
            return out.toString("UTF-8");
        } catch (Exception e) { return null; }
    }

    /** Download a picture and keep it at most 720px wide (widget bitmaps have a size limit, and it saves memory). */
    private static boolean save(String url, File out) {
        try {
            HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
            c.setConnectTimeout(8000); c.setReadTimeout(12000);
            if (c.getResponseCode() != 200) return false;
            InputStream in = c.getInputStream();
            ByteArrayOutputStream raw = new ByteArrayOutputStream();
            byte[] buf = new byte[16384];
            for (int n; (n = in.read(buf)) > 0; ) raw.write(buf, 0, n);
            in.close();
            byte[] b = raw.toByteArray();
            BitmapFactory.Options o = new BitmapFactory.Options();
            o.inJustDecodeBounds = true;
            BitmapFactory.decodeByteArray(b, 0, b.length, o);
            int sample = 1;
            while (o.outWidth / (sample * 2) >= 600 && o.outHeight / (sample * 2) >= 360) sample *= 2;
            o = new BitmapFactory.Options();
            o.inSampleSize = sample;
            Bitmap bm = BitmapFactory.decodeByteArray(b, 0, b.length, o);
            if (bm == null) return false;
            // a landscape crop from the middle, 600x360: the widget shows a wide band, and Android caps a widget's total
            // picture memory (three sizes x a tall 720px picture went over it: "Can't load widget", 2026-12-06)
            int W = 600, H = 360;
            float scale = Math.max(W / (float) bm.getWidth(), H / (float) bm.getHeight());
            Bitmap scaled = Bitmap.createScaledBitmap(bm, Math.max(W, Math.round(bm.getWidth() * scale)), Math.max(H, Math.round(bm.getHeight() * scale)), true);
            int x = (scaled.getWidth() - W) / 2, y = Math.max(0, (scaled.getHeight() - H) / 3);   // a little above centre: faces sit high
            bm = Bitmap.createBitmap(scaled, x, Math.min(y, scaled.getHeight() - H), W, H);
            FileOutputStream fo = new FileOutputStream(out);
            bm.compress(Bitmap.CompressFormat.JPEG, 82, fo);
            fo.close();
            return true;
        } catch (Exception e) { return false; }
    }
}
