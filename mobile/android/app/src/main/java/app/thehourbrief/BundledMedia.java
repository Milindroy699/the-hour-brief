package app.thehourbrief;

import android.content.res.AssetManager;
import android.net.Uri;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * The welcome clip, the background loops and their stills, served from inside the app instead of the network
 * (owner, 2026-11-30: "videos critical from app branding ... already downloaded"). Files live in assets/bundled/<path>,
 * copied there by tools/app/bundle-media.sh from brand/motion, brand/onboarding and brand/backgrounds. A path that isn't
 * bundled (or a newer file the site adds) simply loads from the network as before. Byte ranges are answered, which video
 * playback asks for.
 */
final class BundledMedia {
    private static final String HOST = "the-hour-brief.vercel.app";
    private static final String[] DIRS = { "/brand/motion/", "/brand/onboarding/", "/brand/backgrounds/" };
    private static final Pattern RANGE = Pattern.compile("bytes=(\\d*)-(\\d*)");
    private final AssetManager assets;
    private final Map<String, byte[]> cache = new HashMap<>();

    BundledMedia(AssetManager assets) { this.assets = assets; }

    WebResourceResponse serve(WebResourceRequest req) {
        Uri u = req.getUrl();
        if (!"GET".equalsIgnoreCase(req.getMethod()) || !HOST.equals(u.getHost())) return null;
        String p = u.getPath();
        if (p == null || p.contains("..")) return null;
        boolean ours = false;
        for (String d : DIRS) if (p.startsWith(d)) { ours = true; break; }
        if (!ours) return null;
        byte[] all = load("bundled" + p);
        if (all == null) return null;
        Map<String, String> h = new HashMap<>();
        h.put("Access-Control-Allow-Origin", "*");
        h.put("Accept-Ranges", "bytes");
        h.put("Cache-Control", "public, max-age=31536000");
        String mime = mime(p);
        String range = null;
        for (Map.Entry<String, String> e : req.getRequestHeaders().entrySet()) if ("range".equalsIgnoreCase(e.getKey())) range = e.getValue();
        if (range != null) {
            Matcher m = RANGE.matcher(range.trim());
            if (m.matches()) {
                int n = all.length, start, end;
                if (m.group(1).isEmpty()) { int suf = Integer.parseInt(m.group(2)); start = Math.max(0, n - suf); end = n - 1; }
                else { start = Integer.parseInt(m.group(1)); end = m.group(2).isEmpty() ? n - 1 : Math.min(n - 1, Integer.parseInt(m.group(2))); }
                if (start < n && start <= end) {
                    h.put("Content-Range", "bytes " + start + "-" + end + "/" + n);
                    h.put("Content-Length", String.valueOf(end - start + 1));
                    return new WebResourceResponse(mime, null, 206, "Partial Content", h, new ByteArrayInputStream(all, start, end - start + 1));
                }
            }
        }
        h.put("Content-Length", String.valueOf(all.length));
        return new WebResourceResponse(mime, null, 200, "OK", h, new ByteArrayInputStream(all));
    }

    private synchronized byte[] load(String path) {
        if (cache.containsKey(path)) return cache.get(path);
        byte[] b = null;
        try (InputStream in = assets.open(path)) {
            java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream();
            byte[] buf = new byte[65536]; int r;
            while ((r = in.read(buf)) > 0) out.write(buf, 0, r);
            b = out.toByteArray();
        } catch (IOException e) { /* not bundled: the network serves it */ }
        cache.put(path, b);
        return b;
    }

    private static String mime(String p) {
        if (p.endsWith(".mp4")) return "video/mp4";
        if (p.endsWith(".jpg") || p.endsWith(".jpeg")) return "image/jpeg";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".webp")) return "image/webp";
        if (p.endsWith(".svg")) return "image/svg+xml";
        return "application/octet-stream";
    }
}
