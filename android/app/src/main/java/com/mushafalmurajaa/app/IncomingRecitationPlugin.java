package com.mushafalmurajaa.app;

import android.content.ClipData;
import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Process;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.BufferedInputStream;
import java.io.DataInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.lang.ref.WeakReference;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.util.ArrayDeque;
import java.util.Arrays;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(name = "IncomingRecitation")
public class IncomingRecitationPlugin extends Plugin {
    private static final String EXTENSION = ".mushaf-recitation";
    // Capacitor's local WebView server needs a recognized extension to serve the staged bytes.
    private static final String CACHE_EXTENSION = ".bin";
    private static final String EVENT = "incomingImport";
    private static final byte[] MAGIC = "MSHFREC1".getBytes(StandardCharsets.US_ASCII);
    private static final long MAX_PACKAGE_BYTES = 256L * 1024 * 1024;
    private static final int MAX_MANIFEST_BYTES = 1024 * 1024;
    private static final int MAX_PENDING_IMPORTS = 2;

    // Retain the pending head across Activity recreation, with one worker and
    // a bounded queue for the whole application process.
    private static final Object LOCK = new Object();
    private static final ArrayDeque<PendingImport> pending = new ArrayDeque<>();
    private static final ExecutorService worker = Executors.newSingleThreadExecutor();
    private static WeakReference<IncomingRecitationPlugin> receiver = new WeakReference<>(null);
    private static boolean cleanupScheduled;

    private static final class PendingImport {
        final String id = UUID.randomUUID().toString();
        File file;
        boolean ready;
        volatile boolean cancelled;
    }

    @Override
    public void load() {
        File directory = cacheDirectory(getContext());
        synchronized (LOCK) {
            receiver = new WeakReference<>(this);
            if (!cleanupScheduled) {
                cleanupScheduled = true;
                worker.execute(() -> {
                    File[] stale = directory.listFiles((parent, name) -> name.endsWith(CACHE_EXTENSION) || name.endsWith(EXTENSION));
                    if (stale != null) for (File file : stale) file.delete();
                });
            }
        }
    }

    @Override
    protected void handleOnDestroy() {
        synchronized (LOCK) {
            if (receiver.get() == this) receiver.clear();
        }
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        // BridgeActivity also delivers the initial Activity intent here.
        String action = intent.getAction();
        boolean view = Intent.ACTION_VIEW.equals(action);
        if (!view && !Intent.ACTION_SEND.equals(action)) return;

        if (getActivity().getIntent() == intent) {
            getActivity().setIntent(new Intent(Intent.ACTION_MAIN).setClass(getActivity(), MainActivity.class));
        }
        String type = intent.getType();
        boolean plainTextView = view && "text/plain".equals(type);
        if (type != null && !plainTextView && !"application/octet-stream".equals(type)
                && !"application/x-mushaf-recitation".equals(type) && !"application/*".equals(type)
                && !"*/*".equals(type)) return;

        Uri uri;
        try {
            uri = incomingUri(intent, view);
        } catch (RuntimeException ignored) {
            return;
        }
        if (uri == null || !ContentResolver.SCHEME_CONTENT.equals(uri.getScheme()) || uri.getAuthority() == null) return;
        String path = uri.getPath();
        if (plainTextView && (path == null || !path.endsWith(EXTENSION))) return;

        Context context = getContext().getApplicationContext();
        synchronized (LOCK) {
            if (pending.size() >= MAX_PENDING_IMPORTS) return;
            PendingImport entry = new PendingImport();
            pending.addLast(entry);
            if (pending.peekFirst() == entry) signalPendingChanged();
            worker.execute(() -> stageImport(context, uri, entry));
        }
    }

    @SuppressWarnings("deprecation")
    private static Uri incomingUri(Intent intent, boolean view) {
        if (view) return intent.getData();
        ClipData clip = intent.getClipData();
        if (clip != null && clip.getItemCount() != 1) return null;
        Uri attachment = clip == null ? null : clip.getItemAt(0).getUri();
        Object stream = intent.getParcelableExtra(Intent.EXTRA_STREAM);
        if (stream == null) return attachment;
        if (!(stream instanceof Uri) || (attachment != null && !attachment.equals(stream))) return null;
        return (Uri) stream;
    }

    private static File cacheDirectory(Context context) {
        return new File(context.getCacheDir(), "incoming-recitation");
    }

    private static void copyPackage(Context context, Uri uri, File target, PendingImport entry) throws IOException {
        int readGrant = context.checkUriPermission(uri, Process.myPid(), Process.myUid(), Intent.FLAG_GRANT_READ_URI_PERMISSION);
        if (readGrant != PackageManager.PERMISSION_GRANTED) throw new IOException("Missing attachment grant");

        InputStream source = context.getContentResolver().openInputStream(uri);
        if (source == null) throw new IOException("Attachment unreadable");
        try (DataInputStream input = new DataInputStream(new BufferedInputStream(source))) {
            byte[] header = new byte[MAGIC.length + Integer.BYTES];
            input.readFully(header);
            if (!Arrays.equals(MAGIC, Arrays.copyOf(header, MAGIC.length))) throw new IOException("Unknown package format");
            int manifestLength = ByteBuffer.wrap(header).getInt(MAGIC.length);
            if (manifestLength <= 0 || manifestLength > MAX_MANIFEST_BYTES) throw new IOException("Invalid package header");

            File directory = cacheDirectory(context);
            if (!directory.isDirectory() && !directory.mkdirs()) throw new IOException("Cannot prepare import cache");
            long total = header.length;
            try (FileOutputStream output = new FileOutputStream(target)) {
                output.write(header);
                byte[] buffer = new byte[64 * 1024];
                int count;
                while ((count = input.read(buffer)) != -1) {
                    if (entry.cancelled) throw new IOException("Attachment dismissed");
                    total += count;
                    if (total > MAX_PACKAGE_BYTES) throw new IOException("Attachment too large");
                    output.write(buffer, 0, count);
                }
            }
            if (total <= header.length + manifestLength) throw new IOException("Incomplete attachment");
        }
    }

    private static void stageImport(Context context, Uri uri, PendingImport entry) {
        if (entry.cancelled) return;
        File target = new File(cacheDirectory(context), entry.id + CACHE_EXTENSION);
        File file = null;
        try {
            copyPackage(context, uri, target, entry);
            file = target;
        } catch (IOException | RuntimeException ignored) {
            target.delete();
            // Report only the failure status. Provider URIs and names stay out of logs.
        }
        synchronized (LOCK) {
            if (!entry.cancelled) {
                entry.file = file;
                entry.ready = true;
                if (pending.peekFirst() == entry) signalPendingChanged();
                return;
            }
        }
        if (file != null) file.delete();
    }

    private static void signalPendingChanged() {
        IncomingRecitationPlugin plugin = receiver.get();
        if (plugin == null) return;
        plugin.getBridge().execute(() -> {
            synchronized (LOCK) {
                if (receiver.get() != plugin) return;
            }
            plugin.notifyListeners(EVENT, new JSObject());
        });
    }

    @PluginMethod
    public void getPendingImport(PluginCall call) {
        JSObject response = new JSObject();
        synchronized (LOCK) {
            PendingImport entry = pending.peekFirst();
            if (entry != null) {
                response.put("id", entry.id);
                if (!entry.ready) response.put("loading", true);
                else if (entry.file == null) response.put("error", true);
                else response.put("url", Uri.fromFile(entry.file).toString());
            }
        }
        call.resolve(response);
    }

    @PluginMethod
    public void discardPendingImport(PluginCall call) {
        File file = null;
        synchronized (LOCK) {
            PendingImport entry = pending.peekFirst();
            if (entry != null && entry.id.equals(call.getString("id"))) {
                pending.removeFirst();
                entry.cancelled = true;
                file = entry.file;
                signalPendingChanged();
            }
        }
        if (file != null) file.delete();
        call.resolve();
    }
}
