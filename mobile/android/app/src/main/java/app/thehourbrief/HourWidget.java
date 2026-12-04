package app.thehourbrief;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.util.Log;
import android.widget.RemoteViews;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.text.SimpleDateFormat;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Home-screen widget (2026-12-03): today's date and the lead story of AI, Business and Markets, from /widget.json
 * (written on every deploy by tools/seo/build.mjs). Tapping a story opens it in the app; tapping the header opens today.
 * The last feed is kept, so the widget shows something straight away and offline.
 */
public class HourWidget extends AppWidgetProvider {
    static final String SITE = "https://the-hour-brief.vercel.app";
    private static final String PREFS = "hb_widget";
    private static final int[] LANE = { R.id.hbw_lane0, R.id.hbw_lane1, R.id.hbw_lane2 };
    private static final int[] TITLE = { R.id.hbw_title0, R.id.hbw_title1, R.id.hbw_title2 };
    private static final int[] ROW = { R.id.hbw_row0, R.id.hbw_row1, R.id.hbw_row2 };

    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
        render(ctx, mgr, ids, ctx.getSharedPreferences(PREFS, 0).getString("feed", null));
        final PendingResult pending = goAsync();
        final Context app = ctx.getApplicationContext();
        new Thread(() -> {
            try { refresh(app); } finally { pending.finish(); }
        }).start();
    }

    /** Fetch the feed and redraw every widget. Called from onUpdate and when the app comes to the front. */
    static void refresh(Context ctx) {
        try {
            HttpURLConnection c = (HttpURLConnection) new URL(SITE + "/widget.json").openConnection();
            c.setConnectTimeout(8000);
            c.setReadTimeout(8000);
            c.setUseCaches(false);
            if (c.getResponseCode() != 200) return;
            InputStream in = c.getInputStream();
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            for (int n; (n = in.read(buf)) > 0; ) out.write(buf, 0, n);
            in.close();
            String feed = out.toString("UTF-8");
            new JSONObject(feed); // valid before it is kept
            ctx.getSharedPreferences(PREFS, 0).edit().putString("feed", feed).apply();
            AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
            int[] ids = mgr.getAppWidgetIds(new ComponentName(ctx, HourWidget.class));
            if (ids.length > 0) render(ctx, mgr, ids, feed);
        } catch (Exception e) {
            Log.w("HourBrief", "widget: refresh failed: " + e);
        }
    }

    private static PendingIntent open(Context ctx, String url, int code) {
        Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(url), ctx, MainActivity.class);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(ctx, code, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static void render(Context ctx, AppWidgetManager mgr, int[] ids, String feed) {
        RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.hb_widget);
        String date = "";
        String home = SITE + "/?src=widget";
        try {
            JSONObject f = feed == null ? null : new JSONObject(feed);
            if (f != null) {
                String d = f.optString("date", "");
                try { date = new SimpleDateFormat("EEE d MMM", Locale.ENGLISH).format(new SimpleDateFormat("yyyy-MM-dd", Locale.US).parse(d)); } catch (Exception e) { date = d; }
                JSONArray items = f.optJSONArray("items");
                // one story per lane: the lead of each
                int row = 0;
                String seen = "";
                for (int i = 0; items != null && i < items.length() && row < 3; i++) {
                    JSONObject it = items.getJSONObject(i);
                    String lane = it.optString("lane");
                    if (seen.contains("|" + lane + "|")) continue;
                    seen += "|" + lane + "|";
                    v.setTextViewText(LANE[row], lane.toUpperCase(Locale.ENGLISH));
                    v.setTextViewText(TITLE[row], it.optString("title"));
                    v.setOnClickPendingIntent(ROW[row], open(ctx, SITE + "/archive/" + d + ".html?src=widget#" + it.optString("id"), 10 + row));
                    row++;
                }
            }
        } catch (Exception e) {
            Log.w("HourBrief", "widget: bad feed: " + e);
        }
        if (feed == null) v.setTextViewText(TITLE[0], "Today's brief is loading…");
        v.setTextViewText(R.id.hbw_date, date);
        v.setOnClickPendingIntent(R.id.hbw_root, open(ctx, home, 1));
        v.setOnClickPendingIntent(R.id.hbw_quiz, open(ctx, SITE + "/?src=widget#quiz", 2));
        mgr.updateAppWidget(ids, v);
    }
}
