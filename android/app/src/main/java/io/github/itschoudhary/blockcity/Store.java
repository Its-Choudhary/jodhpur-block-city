package io.github.itschoudhary.blockcity;

import android.content.Context;
import android.content.SharedPreferences;
import android.net.ConnectivityManager;
import android.util.Log;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Iterator;
import java.util.Map;
import java.util.Set;
import javax.net.ssl.HttpsURLConnection;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * The files of the game. One version is inside the app. When the public site has a newer one, only the changed files are fetched
 * and kept in the app's own folder, each under its checksum. A file that does not have the expected checksum is never used.
 */
final class Store {
    static final class Item { String sha; long size; }
    static final class Version { long t; int app; String text; final Map<String, Item> files = new HashMap<>(); }

    private final Context ctx;
    private final File dir;
    private final SharedPreferences prefs;
    private Version inside, now, next;

    Store(Context c) {
        ctx = c.getApplicationContext();
        dir = new File(ctx.getFilesDir(), "game");
        dir.mkdirs();
        prefs = ctx.getSharedPreferences("store", Context.MODE_PRIVATE);
        try (InputStream in = ctx.getAssets().open("www/files.json")) { inside = parse(new String(all(in, 4 << 20), StandardCharsets.UTF_8)); } catch (Exception e) { throw new IllegalStateException(e); }
        now = inside;
        File f = new File(dir, "files.json");
        if (!f.isFile()) return;
        try (InputStream in = new FileInputStream(f)) {
            Version v = parse(new String(all(in, 4 << 20), StandardCharsets.UTF_8));
            int tries = prefs.getInt("tries", 0);
            if (v.t > inside.t && complete(v) && tries < 3) { now = v; prefs.edit().putInt("tries", tries + 1).commit(); }
            else { if (tries >= 3) prefs.edit().putLong("skip", v.t).putInt("tries", 0).apply(); f.delete(); }
        } catch (Exception e) { f.delete(); }
        clean();
    }

    /** The game has started well with these files. */
    void good() { prefs.edit().putInt("tries", 0).apply(); }

    private static Version parse(String s) throws Exception {
        JSONObject o = new JSONObject(s), f = o.getJSONObject("f");
        Version v = new Version();
        v.t = o.getLong("t"); v.app = o.optInt("app", 1); v.text = s;
        long sum = 0;
        for (Iterator<String> i = f.keys(); i.hasNext(); ) {
            String k = i.next();
            JSONArray a = f.getJSONArray(k);
            Item q = new Item();
            q.sha = a.getString(0); q.size = a.getLong(1); sum += q.size;
            if (!k.matches("[A-Za-z0-9._/-]{1,120}") || k.contains("..") || k.startsWith("/") || !q.sha.matches("[0-9a-f]{64}") || q.size < 0) throw new IOException("bad list");
            v.files.put(k, q);
        }
        if (!v.files.containsKey("index.html") || v.files.size() > 2000 || sum > 80_000_000L) throw new IOException("bad list");
        return v;
    }

    private boolean isInside(String name, Item q) { Item b = inside.files.get(name); return b != null && b.sha.equals(q.sha); }
    private boolean have(String name, Item q) { return isInside(name, q) || new File(dir, q.sha).length() == q.size && q.size > 0; }
    private boolean complete(Version v) { for (Map.Entry<String, Item> e : v.files.entrySet()) if (!have(e.getKey(), e.getValue())) return false; return true; }

    private static boolean same(Version a, Version b) {
        if (a.files.size() != b.files.size()) return false;
        for (Map.Entry<String, Item> e : a.files.entrySet()) { Item q = b.files.get(e.getKey()); if (q == null || !q.sha.equals(e.getValue().sha)) return false; }
        return true;
    }

    /** Opens a file of the game; size[0] gets its length. Null: there is no such file. */
    synchronized InputStream open(String name, long[] size) throws IOException {
        if (name.equals("index.html") && next != null) { now = next; next = null; }
        Item q = now.files.get(name);
        if (q == null) return null;
        size[0] = q.size;
        if (isInside(name, q)) return ctx.getAssets().open("www/" + (name.endsWith(".gz") ? name + "_" : name));
        return new FileInputStream(new File(dir, q.sha));
    }

    private void clean() {
        Set<String> keep = new HashSet<>();
        for (Item q : now.files.values()) keep.add(q.sha);
        File[] l = dir.listFiles();
        if (l != null) for (File f : l) if (!keep.contains(f.getName()) && !f.getName().equals("files.json")) f.delete();
    }

    /** Looks for a newer version. Returns 0: nothing new, 1: new files are ready, 2: the app itself is too old for the newest game. */
    int update(String site) {
        try {
            Version v = parse(new String(get(site + "files.json?t=" + System.currentTimeMillis() / 60000, 4 << 20), StandardCharsets.UTF_8));
            if (v.app > BuildConfig.VERSION_CODE) return 2;
            if (v.t <= now.t || v.t == prefs.getLong("skip", 0)) return 0;
            if (same(v, now)) { Log.i(MainActivity.TAG, "no update: the files are the same"); return 0; }
            long sum = 0;
            for (Map.Entry<String, Item> e : v.files.entrySet()) if (!have(e.getKey(), e.getValue())) sum += e.getValue().size;
            ConnectivityManager cm = (ConnectivityManager) ctx.getSystemService(Context.CONNECTIVITY_SERVICE);
            if (sum > 6_000_000 && cm != null && cm.isActiveNetworkMetered()) { Log.i(MainActivity.TAG, "update waits for wifi: " + sum); return 0; }
            for (Map.Entry<String, Item> e : v.files.entrySet()) {
                Item q = e.getValue();
                if (have(e.getKey(), q)) continue;
                byte[] b = get(site + e.getKey() + "?v=" + q.sha.substring(0, 12), (int) Math.min(40_000_000L, q.size + 1));
                if (b.length != q.size || !sha(b).equals(q.sha)) throw new IOException("checksum of " + e.getKey());
                write(new File(dir, q.sha), b);
            }
            write(new File(dir, "files.json"), v.text.getBytes(StandardCharsets.UTF_8));
            prefs.edit().putInt("tries", 0).commit();
            synchronized (this) { next = v; }
            Log.i(MainActivity.TAG, "UPDATED " + sum + " bytes");
            return 1;
        } catch (Exception e) { Log.i(MainActivity.TAG, "no update: " + e); return 0; }
    }

    private static void write(File f, byte[] b) throws IOException {
        File t = new File(f.getPath() + ".part");
        try (FileOutputStream o = new FileOutputStream(t)) { o.write(b); o.getFD().sync(); }
        if (!t.renameTo(f)) throw new IOException("rename");
    }

    private static byte[] get(String url, int max) throws IOException {
        HttpsURLConnection c = (HttpsURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(8000); c.setReadTimeout(15000); c.setUseCaches(false);
        try { if (c.getResponseCode() != 200) throw new IOException("answer " + c.getResponseCode()); try (InputStream in = c.getInputStream()) { return all(in, max); } } finally { c.disconnect(); }
    }

    private static byte[] all(InputStream in, int max) throws IOException {
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        byte[] b = new byte[65536];
        for (int n; (n = in.read(b)) > 0; ) { o.write(b, 0, n); if (o.size() > max) throw new IOException("too large"); }
        return o.toByteArray();
    }

    private static String sha(byte[] b) throws IOException {
        try { StringBuilder s = new StringBuilder(); for (byte x : MessageDigest.getInstance("SHA-256").digest(b)) s.append(String.format("%02x", x)); return s.toString(); } catch (java.security.NoSuchAlgorithmException e) { throw new IOException(e); }
    }
}
