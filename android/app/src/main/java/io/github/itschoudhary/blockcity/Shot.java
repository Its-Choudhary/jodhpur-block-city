package io.github.itschoudhary.blockcity;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.File;
import java.io.FileNotFoundException;

/** One single file: the camera app of the phone writes its photo here, the page reads it, then it is deleted. No other app can open it. */
public final class Shot extends ContentProvider {
    static final Uri AT = Uri.parse("content://io.github.itschoudhary.blockcity.shot/photo.jpg");

    static File file(Context c) { return new File(c.getCacheDir(), "shot.jpg"); }

    @Override public boolean onCreate() { return true; }
    @Override public String getType(Uri u) { return "image/jpeg"; }
    @Override public ParcelFileDescriptor openFile(Uri u, String mode) throws FileNotFoundException {
        Context c = getContext();
        if (c == null || !AT.equals(u)) throw new FileNotFoundException("not here");
        return ParcelFileDescriptor.open(file(c), ParcelFileDescriptor.parseMode(mode));
    }
    @Override public Cursor query(Uri u, String[] p, String s, String[] a, String o) {
        Context c = getContext();
        MatrixCursor m = new MatrixCursor(new String[] {OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE});
        if (c != null && AT.equals(u)) m.addRow(new Object[] {"photo.jpg", file(c).length()});
        return m;
    }
    @Override public Uri insert(Uri u, ContentValues v) { return null; }
    @Override public int delete(Uri u, String s, String[] a) { return 0; }
    @Override public int update(Uri u, ContentValues v, String s, String[] a) { return 0; }
}
