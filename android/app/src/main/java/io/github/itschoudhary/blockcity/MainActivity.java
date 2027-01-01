package io.github.itschoudhary.blockcity;

import android.app.Activity;
import android.content.ClipData;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.MediaStore;
import android.util.Base64;
import android.util.Log;
import android.view.DisplayCutout;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.TextView;
import android.widget.Toast;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

/**
 * One window with the game, full screen, at 60 pictures a second. The page has the address of the public site, so playing online works
 * in the same way, but every file comes from the app itself (Store.java). Nothing else can be opened in here: links go to the browser.
 */
public class MainActivity extends Activity {
    static final String TAG = "BlockCity", HOST = "its-choudhary.github.io", BASE = "/jodhpur-block-city/", SITE = "https://" + HOST + BASE;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private FrameLayout root;
    private WebView web;
    private Store store;
    private boolean ready, looked;
    private int gone;
    private long backAt;
    private String edges = "";
    private ValueCallback<Uri[]> chosen;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        Window w = getWindow();
        w.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        WindowManager.LayoutParams p = w.getAttributes();
        if (Build.VERSION.SDK_INT >= 28) p.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        p.preferredRefreshRate = 60f; // even 60 instead of 90 or 120 that no phone keeps up for long
        w.setAttributes(p);
        root = new FrameLayout(this);
        root.setBackgroundColor(0xFF20345C);
        setContentView(root);
        root.setOnApplyWindowInsetsListener((v, i) -> { cutout(i); return i; });
        full();
        Shot.file(this).delete();
        store = new Store(this);
        start();
    }

    private void start() {
        ready = false;
        try { web = new WebView(this); } catch (RuntimeException e) { say("This phone has no working \"Android System WebView\". Please install or update it in the Play Store, then open the game again."); return; }
        if (BuildConfig.DEBUG) WebView.setWebContentsDebuggingEnabled(true);
        web.setBackgroundColor(0xFF20345C);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        web.setHapticFeedbackEnabled(false);
        web.setOnLongClickListener(v -> true);
        web.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100); // large system letters would break the buttons of the game
        s.setSupportZoom(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setGeolocationEnabled(false);
        s.setUserAgentString(s.getUserAgentString() + " JodhpurApp/" + BuildConfig.VERSION_CODE);
        web.addJavascriptInterface(new Photos(), "AppPhotos"); // only the game's own pages run in here, every other address is refused below
        web.setWebChromeClient(new Chooser());
        web.setWebViewClient(new Client());
        root.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        web.requestFocus();
        web.loadUrl(SITE);
        ui.removeCallbacksAndMessages(null);
        ui.postDelayed(this::ask, 1500);
    }

    /** Has the game started? Then look for new files, once. */
    private void ask() {
        if (web == null || ready) return;
        web.evaluateJavascript("window.G&&G.ready?[G.qName,G.R.vw+'x'+G.R.vh,'of',G.R.gl.canvas.width+'x'+G.R.gl.canvas.height,'dpr',devicePixelRatio,G.R.gpu].join(' '):''", r -> {
            if (r == null || r.length() < 4) { ui.postDelayed(this::ask, 1000); return; }
            ready = true;
            store.good();
            Log.i(TAG, "READY " + r);
            if (looked) return;
            looked = true;
            Thread t = new Thread(() -> { int n = store.update(SITE); if (n > 0) runOnUiThread(() -> js(n == 1 ? "G.Full.fresh()" : "G.HUD.newApp=1;if(G.state==='title')G.HUD.title()")); }, "update");
            t.setPriority(Thread.MIN_PRIORITY);
            t.start();
        });
    }

    private void js(String s) { if (web != null) web.evaluateJavascript(s, null); }

    /** Puts a photo of the phone in the game into the photos of the real phone, album "Jodhpur". It can only add pictures, never read or change others, and needs no permission (Android 10 and newer). */
    private final class Photos {
        @JavascriptInterface public boolean save(String name, String data) {
            if (Build.VERSION.SDK_INT < 29 || name == null || data == null || data.length() > 24_000_000 || !name.matches("jodhpur_[A-Za-z0-9_-]{1,90}\\.jpg")) return false;
            ContentResolver c = getContentResolver();
            Uri u = null;
            try {
                byte[] b = Base64.decode(data, Base64.DEFAULT);
                if (b.length < 4 || (b[0] & 255) != 0xFF || (b[1] & 255) != 0xD8) return false; // pictures only
                ContentValues v = new ContentValues();
                v.put(MediaStore.Images.Media.DISPLAY_NAME, name);
                v.put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg");
                v.put(MediaStore.Images.Media.RELATIVE_PATH, "Pictures/Jodhpur");
                v.put(MediaStore.Images.Media.IS_PENDING, 1);
                u = c.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
                if (u == null) return false;
                try (OutputStream o = c.openOutputStream(u)) { if (o == null) throw new IOException("no file"); o.write(b); }
                v.clear();
                v.put(MediaStore.Images.Media.IS_PENDING, 0);
                c.update(u, v, null, null);
                return true;
            } catch (IOException | RuntimeException e) {
                Log.w(TAG, "photo: " + e);
                if (u != null) try { c.delete(u, null, null); } catch (RuntimeException x) { Log.w(TAG, "photo left over: " + x); }
                return false;
            }
        }
    }

    /**
     * The page asks for a photo (private messages): the photo picker or the camera app of the phone opens, and the player chooses.
     * The app itself never sees the gallery or the camera, only the one picture that was chosen, so it needs no permission.
     */
    private final class Chooser extends WebChromeClient {
        @SuppressWarnings("deprecation")
        @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> back, FileChooserParams q) {
            if (chosen != null) chosen.onReceiveValue(null);
            chosen = back;
            try {
                Shot.file(MainActivity.this).delete();
                if (q.isCaptureEnabled()) {
                    Intent i = new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, Shot.AT).addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    i.setClipData(ClipData.newRawUri("", Shot.AT));
                    startActivityForResult(i, 2);
                } else if (Build.VERSION.SDK_INT >= 33) startActivityForResult(new Intent(MediaStore.ACTION_PICK_IMAGES).setType("image/*"), 1);
                else startActivityForResult(new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*"), 1);
            } catch (RuntimeException e) {
                Log.w(TAG, "chooser: " + e);
                chosen = null;
                back.onReceiveValue(null);
                Toast.makeText(MainActivity.this, q.isCaptureEnabled() ? "No camera app found" : "No gallery found", Toast.LENGTH_LONG).show();
            }
            return true;
        }
    }

    @SuppressWarnings("deprecation")
    @Override protected void onActivityResult(int what, int result, Intent data) {
        super.onActivityResult(what, result, data);
        if (chosen == null || what != 1 && what != 2) return;
        Uri u = result != RESULT_OK ? null : what == 2 ? (Shot.file(this).length() > 0 ? Shot.AT : null) : data == null ? null : data.getData();
        chosen.onReceiveValue(u == null ? null : new Uri[] {u});
        chosen = null;
        if (what == 2) ui.postDelayed(() -> { if (chosen == null) Shot.file(this).delete(); }, 180_000);
    }

    private final class Client extends WebViewClient {
        @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest q) {
            Uri u = q.getUrl();
            String path = u.getPath();
            if ("data".equals(u.getScheme()) || "blob".equals(u.getScheme())) return null;
            if (!HOST.equals(u.getHost()) || path == null || !path.startsWith(BASE) || !"GET".equals(q.getMethod())) return answer(404, "Not here", "text/plain", 0, new ByteArrayInputStream(new byte[0]));
            String name = path.substring(BASE.length());
            if (name.isEmpty()) name = "index.html";
            try {
                long[] size = new long[1];
                InputStream in = store.open(name, size);
                if (in != null) return answer(200, "OK", kind(name), size[0], in);
            } catch (IOException e) { Log.w(TAG, "file " + name + ": " + e); }
            return answer(404, "Not found", "text/plain", 0, new ByteArrayInputStream(new byte[0]));
        }

        @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest q) {
            Uri u = q.getUrl();
            if (HOST.equals(u.getHost()) && u.getPath() != null && u.getPath().startsWith(BASE)) return false;
            if ("https".equals(u.getScheme())) try { startActivity(new Intent(Intent.ACTION_VIEW, u).addCategory(Intent.CATEGORY_BROWSABLE)); } catch (RuntimeException e) { Toast.makeText(MainActivity.this, "No browser found", Toast.LENGTH_LONG).show(); }
            return true;
        }

        @Override public void onPageStarted(WebView v, String url, android.graphics.Bitmap icon) { if (ready) { ready = false; ui.postDelayed(MainActivity.this::ask, 1500); } }

        @Override public void onPageFinished(WebView v, String url) { edges = ""; WindowInsets i = root.getRootWindowInsets(); if (i != null) cutout(i); }

        // the phone needed the memory: start the game again (it begins with lighter graphics then)
        @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
            Log.w(TAG, "the page was closed, crash " + d.didCrash());
            root.removeView(v);
            v.destroy();
            web = null;
            chosen = null;
            if (++gone < 4) start(); else say("The game was closed because this phone ran out of memory. Close other apps and open it again.");
            return true;
        }
    }

    private static WebResourceResponse answer(int code, String word, String kind, long size, InputStream in) {
        Map<String, String> h = new HashMap<>();
        h.put("Content-Length", Long.toString(size));
        h.put("Cache-Control", "no-store");
        h.put("X-Content-Type-Options", "nosniff");
        return new WebResourceResponse(kind, kind.startsWith("text/") || kind.endsWith("json") ? "utf-8" : null, code, word, h, in);
    }

    private static String kind(String n) {
        switch (n.substring(n.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT)) {
            case "html": return "text/html";
            case "js": return "text/javascript";
            case "json": return "application/json";
            case "txt": return "text/plain";
            case "png": return "image/png";
            case "jpg": return "image/jpeg";
            case "woff2": return "font/woff2";
            default: return "application/octet-stream";
        }
    }

    private void say(String t) {
        TextView v = new TextView(this);
        v.setText(t); v.setTextSize(20); v.setTextColor(0xFFFFFFFF); v.setGravity(android.view.Gravity.CENTER);
        int p = (int) (40 * getResources().getDisplayMetrics().density);
        v.setPadding(p, p, p, p);
        root.addView(v, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
    }

    /** Tells the page how far the camera hole reaches into the screen, so that no button lies below it. */
    private void cutout(WindowInsets i) {
        int l = 0, r = 0, t = 0, b = 0;
        if (Build.VERSION.SDK_INT >= 28) { DisplayCutout c = i.getDisplayCutout(); if (c != null) { l = c.getSafeInsetLeft(); r = c.getSafeInsetRight(); t = c.getSafeInsetTop(); b = c.getSafeInsetBottom(); } }
        float d = getResources().getDisplayMetrics().density;
        String s = String.format(Locale.ROOT, "(function(d){if(!d)return;var s=d.style;s.setProperty('--il','%.0fpx');s.setProperty('--ir','%.0fpx');s.setProperty('--it','%.0fpx');s.setProperty('--ib','%.0fpx')})(document.documentElement)", l / d, r / d, t / d, b / d);
        if (s.equals(edges) || web == null) return;
        edges = s;
        js(s);
    }

    @SuppressWarnings("deprecation")
    private void full() {
        Window w = getWindow();
        if (Build.VERSION.SDK_INT >= 30) {
            w.setDecorFitsSystemWindows(false);
            WindowInsetsController c = w.getInsetsController();
            if (c != null) { c.hide(WindowInsets.Type.systemBars()); c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE); }
        } else w.getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    @Override public void onWindowFocusChanged(boolean f) { super.onWindowFocusChanged(f); if (f) full(); }

    @Override protected void onPause() { super.onPause(); if (web != null) web.onPause(); }

    @Override protected void onResume() { super.onResume(); if (web != null) web.onResume(); }

    @Override protected void onDestroy() { ui.removeCallbacksAndMessages(null); if (web != null) { root.removeView(web); web.destroy(); web = null; } super.onDestroy(); }

    /** One step back in the menus of the game; in the main menu the second press leaves. */
    @SuppressWarnings("deprecation")
    @Override public void onBackPressed() {
        if (web == null || !ready) { finish(); return; }
        web.evaluateJavascript("!!G.Full.back()", r -> {
            if ("true".equals(r)) return;
            long t = System.currentTimeMillis();
            if (t - backAt < 2500) finish(); else { backAt = t; Toast.makeText(this, "Press back once more to leave", Toast.LENGTH_SHORT).show(); }
        });
    }
}
