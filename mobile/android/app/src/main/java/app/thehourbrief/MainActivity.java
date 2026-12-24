package app.thehourbrief;

import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.util.Log;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.ViewTreeObserver;
import android.view.Window;
import android.webkit.WebView;
import android.widget.FrameLayout;
import android.widget.ImageView;
import androidx.core.content.ContextCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;
import com.getcapacitor.PluginHandle;
import com.getcapacitor.WebViewListener;
import java.lang.reflect.Field;
import java.lang.reflect.Method;

/**
 * The app's own launch splash on Android, to match iOS: the icon with the name and tagline under it (owner, 2026-11-18).
 *
 * Android 12+ draws a system splash first, and that can only hold an icon (its bottom "branding image" isn't drawn on
 * many phones). So this shows the system splash only for the moment the app needs to start, then a screen of its own
 * with the very same icon in the very same place (no jump) plus the wordmark and tagline, the way the iOS splash looks.
 * It fades out once the page has loaded and has been up long enough to read; a few seconds at most.
 *
 * The SplashScreen plugin would otherwise hold the system splash (icon only) for up to 2s and hide this behind it, so
 * its hold is released here (iOS keeps the plugin's behaviour; this file is Android only). If that ever fails, the
 * plugin's own splash simply runs first, as before.
 */
public class MainActivity extends BridgeActivity {
    private static final long MIN_MS = 1400;   // long enough to take in the name and tagline
    private static final long MAX_MS = 4000;   // never keep someone waiting on a slow network
    private static final long MAX_LINK_MS = 7000;   // started by a link: two pages to load before it's ready

    private final Handler handler = new Handler(Looper.getMainLooper());
    private View splash;
    private long shownAt;
    private boolean pageLoaded;
    // Started by a link (a shared story, a quiz challenge, a league invite, the widget): the app loads Home first and
    // only then goes to the link, so the splash waits for that second page instead of showing Home in between
    // (owner, 2026-12-06). linkLaunch is false for links that are Home anyway (/, /e/latest).
    private boolean linkLaunch;
    private boolean linkReady(String url) {
        if (!linkLaunch) return true;
        try {
            android.net.Uri u = android.net.Uri.parse(url == null ? "" : url);
            String path = u.getPath() == null ? "" : u.getPath();
            boolean home = (path.isEmpty() || path.equals("/") || path.equals("/index.html")) && u.getQuery() == null && u.getFragment() == null;
            return !home;
        } catch (Exception e) { return true; }
    }
    private int splashColor;
    private Integer wantedStatusColor, wantedNavColor;      // what the page asked for while the splash was up
    private Boolean wantedLightStatus, wantedLightNav;
    private ViewTreeObserver.OnPreDrawListener barGuard;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Firebase normally starts itself (FirebaseInitProvider), but on some phones it didn't (AI+ Nova 2, Android 16,
        // 2026-11-30), and the first push/sign-in call then killed the app. Start it here if it isn't running yet.
        try {
            if (com.google.firebase.FirebaseApp.getApps(this).isEmpty()) {
                com.google.firebase.FirebaseApp.initializeApp(this);
                Log.i("HourBrief", "firebase: started by MainActivity");
            }
        } catch (Throwable t) { Log.w("HourBrief", "firebase: could not start: " + t); }
        super.onCreate(savedInstanceState);
        try {
            android.content.Intent in = getIntent();
            android.net.Uri d = in == null ? null : in.getData();
            if (d != null && android.content.Intent.ACTION_VIEW.equals(in.getAction()) && ("the-hour-brief.vercel.app".equals(d.getHost()) || "www.thehourbrief.com".equals(d.getHost()))) {
                String p = d.getPath() == null ? "" : d.getPath();
                linkLaunch = !(p.isEmpty() || p.equals("/") || p.equals("/index.html") || p.equals("/e/latest")) || d.getQuery() != null || d.getFragment() != null;
            }
        } catch (Exception e) { linkLaunch = false; }
        // window.HBNative for the page (home.js's widget card): whether the launcher can pin a widget, pin ours in one tap
        // (the launcher shows its own "Add to home screen?" confirmation), and how many are on the home screen already.
        try { bridge.getWebView().addJavascriptInterface(new WidgetBridge(), "HBNative"); } catch (Exception e) { Log.w("HourBrief", "widget bridge: " + e); }
        // the branding videos and backgrounds from inside the app (BundledMedia); everything else as before
        final BundledMedia media = new BundledMedia(getAssets());
        bridge.setWebViewClient(new BridgeWebViewClient(bridge) {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                WebResourceResponse r = media.serve(request);
                return r != null ? r : super.shouldInterceptRequest(view, request);
            }
        });
        // requests the site's service worker makes go through this client, not the WebView's
        try {
            android.webkit.ServiceWorkerController.getInstance().setServiceWorkerClient(new android.webkit.ServiceWorkerClient() {
                @Override
                public WebResourceResponse shouldInterceptRequest(WebResourceRequest request) {
                    return media.serve(request);
                }
            });
        } catch (Throwable t) { Log.w("HourBrief", "media: no service worker client: " + t); }
        if (savedInstanceState == null) {                  // a fresh launch, not a rotation or theme change
            showSplash();
            releasePluginHold();
        }
    }

    private int dp(int v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }

    private void showSplash() {
        splashColor = ContextCompat.getColor(this, R.color.splash_background);
        FrameLayout v = new FrameLayout(this);
        v.setBackgroundColor(splashColor);
        v.setClickable(true);                               // nothing underneath reacts while it's up

        // Same drawable, size and centre as the system splash's icon (288dp canvas, centred in the window).
        ImageView icon = new ImageView(this);
        icon.setImageResource(R.drawable.splash_icon);
        v.addView(icon, new FrameLayout.LayoutParams(dp(288), dp(288), Gravity.CENTER));

        // Wordmark + tagline under the icon, spaced as on iOS (see tools/brand/android-splash.py).
        ImageView text = new ImageView(this);
        text.setImageResource(R.drawable.splash_text);
        text.setTranslationY(dp(135));
        v.addView(text, new FrameLayout.LayoutParams(dp(240), dp(96), Gravity.CENTER));

        // On the window's decor view, so it covers the whole screen and centres exactly like the system splash.
        ViewGroup decor = (ViewGroup) getWindow().getDecorView();
        decor.addView(v, new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        splash = v;
        shownAt = SystemClock.uptimeMillis();

        // Dark system bars with light icons while it's up. The page sets its own bar colours as it loads (behind the
        // splash); note what it asked for, keep the splash's look until the splash goes, then hand the bars back.
        forceSplashBars();
        barGuard = () -> {
            Window w = getWindow();
            WindowInsetsControllerCompat c = WindowCompat.getInsetsController(w, w.getDecorView());
            if (w.getStatusBarColor() != splashColor) { wantedStatusColor = w.getStatusBarColor(); wantedLightStatus = c.isAppearanceLightStatusBars(); }
            if (w.getNavigationBarColor() != splashColor) { wantedNavColor = w.getNavigationBarColor(); wantedLightNav = c.isAppearanceLightNavigationBars(); }
            if (wantedStatusColor != null || wantedNavColor != null) forceSplashBars();
            return true;
        };
        decor.getViewTreeObserver().addOnPreDrawListener(barGuard);

        bridge.addWebViewListener(new WebViewListener() {
            @Override
            public void onPageLoaded(WebView webView) {
                if (!linkReady(webView.getUrl())) return;
                pageLoaded = true;
                maybeHide();
            }

            // The page's first screen is ready to draw: go a moment later instead of waiting for every picture and
            // video to finish loading (that kept the splash up ~10s on a budget phone, AI+ Nova 2, 2026-12-04).
            @Override
            public void onPageCommitVisible(WebView view, String url) {
                if (!linkReady(url)) return;
                handler.postDelayed(() -> { pageLoaded = true; maybeHide(); }, 700);
            }
        });
        handler.postDelayed(this::maybeHide, MIN_MS);
        handler.postDelayed(this::hideSplash, linkLaunch ? MAX_LINK_MS : MAX_MS);
    }

    @SuppressWarnings("deprecation")
    private void forceSplashBars() {
        Window w = getWindow();
        if (w.getStatusBarColor() != splashColor) w.setStatusBarColor(splashColor);
        if (w.getNavigationBarColor() != splashColor) w.setNavigationBarColor(splashColor);
        WindowInsetsControllerCompat c = WindowCompat.getInsetsController(w, w.getDecorView());
        if (c.isAppearanceLightStatusBars()) c.setAppearanceLightStatusBars(false);
        if (c.isAppearanceLightNavigationBars()) c.setAppearanceLightNavigationBars(false);
    }

    private void maybeHide() {
        if (splash == null) return;
        if (pageLoaded && SystemClock.uptimeMillis() - shownAt >= MIN_MS) hideSplash();
    }

    @SuppressWarnings("deprecation")
    private void hideSplash() {
        final View v = splash;
        if (v == null) return;
        splash = null;
        handler.removeCallbacksAndMessages(null);
        if (barGuard != null) {
            getWindow().getDecorView().getViewTreeObserver().removeOnPreDrawListener(barGuard);
            barGuard = null;
        }
        Window w = getWindow();
        WindowInsetsControllerCompat c = WindowCompat.getInsetsController(w, w.getDecorView());
        if (wantedStatusColor != null) w.setStatusBarColor(wantedStatusColor);
        if (wantedNavColor != null) w.setNavigationBarColor(wantedNavColor);
        if (wantedLightStatus != null) c.setAppearanceLightStatusBars(wantedLightStatus);
        if (wantedLightNav != null) c.setAppearanceLightNavigationBars(wantedLightNav);
        v.animate().alpha(0f).setDuration(260).withEndAction(() -> {
            ViewGroup parent = (ViewGroup) v.getParent();
            if (parent != null) parent.removeView(v);
        }).start();
    }

    // Lets the window draw now instead of after the SplashScreen plugin's hold. The plugin keeps its splash object in a
    // private field; this is the same hide() its own JS call (SplashScreen.hide() in capacitor-bridge.js) ends up in.
    private void releasePluginHold() {
        try {
            PluginHandle handle = bridge.getPlugin("SplashScreen");
            if (handle == null) return;
            Object plugin = handle.getInstance();
            Field field = plugin.getClass().getDeclaredField("splashScreen");
            field.setAccessible(true);
            Object splashScreen = field.get(plugin);
            if (splashScreen == null) return;
            Class<?> settingsClass = Class.forName("com.capacitorjs.plugins.splashscreen.SplashScreenSettings");
            Method hide = splashScreen.getClass().getMethod("hide", settingsClass);
            hide.invoke(splashScreen, settingsClass.getConstructor().newInstance());
            Log.d("HourBrief", "splash: plugin hold released");
        } catch (Throwable t) {
            // The plugin's own hold stays; this splash then simply appears after it.
            Log.w("HourBrief", "splash: could not release the plugin hold: " + t);
        }
    }

    // The home-screen widget catches up whenever the app is opened (Android alone refreshes it every few hours).
    @Override
    public void onResume() {
        super.onResume();
        final android.content.Context app = getApplicationContext();
        new Thread(() -> { HourWidget.refresh(app); HourWidget.schedule(app); }).start();
    }

    private class WidgetBridge {
        private android.appwidget.AppWidgetManager mgr() { return android.appwidget.AppWidgetManager.getInstance(getApplicationContext()); }
        private android.content.ComponentName widget() { return new android.content.ComponentName(getApplicationContext(), HourWidget.class); }

        @android.webkit.JavascriptInterface
        public boolean canPinWidget() {
            return android.os.Build.VERSION.SDK_INT >= 26 && mgr().isRequestPinAppWidgetSupported();
        }

        @android.webkit.JavascriptInterface
        public boolean pinWidget() {
            if (!canPinWidget()) return false;
            try { return mgr().requestPinAppWidget(widget(), null, null); } catch (Exception e) { return false; }
        }

        // the reader's streak and today's score, for the widget's bar (mobile.js pushWidgetState); redraws straight away
        @android.webkit.JavascriptInterface
        public void setWidgetState(String json) {
            if (json == null || json.length() > 2000) return;
            getApplicationContext().getSharedPreferences("hb_widget", 0).edit().putString("state", json).apply();
            final android.content.Context app = getApplicationContext();
            new Thread(() -> HourWidget.redraw(app)).start();
        }

        // The 9 AM sprint (timer.js): the time left as an ongoing notification while a sprint runs (SprintNotify)
        @android.webkit.JavascriptInterface
        public void sprintStart(double end, String label) { SprintNotify.showLive(getApplicationContext(), (long) end, label); }

        @android.webkit.JavascriptInterface
        public void sprintUpdate(String label) { SprintNotify.update(getApplicationContext(), label); }

        @android.webkit.JavascriptInterface
        public void sprintEnd() { SprintNotify.cancel(getApplicationContext()); }

        @android.webkit.JavascriptInterface
        public int widgetCount() {
            try { return mgr().getAppWidgetIds(widget()).length; } catch (Exception e) { return 0; }
        }
    }
}
