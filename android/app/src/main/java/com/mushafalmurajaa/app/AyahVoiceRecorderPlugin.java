package com.mushafalmurajaa.app;

import android.Manifest;
import android.content.pm.PackageManager;
import android.media.MediaRecorder;
import android.os.Build;
import android.util.Base64;

import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.io.DataInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;

@CapacitorPlugin(
    name = "AyahVoiceRecorder",
    permissions = @Permission(alias = "microphone", strings = Manifest.permission.RECORD_AUDIO)
)
public class AyahVoiceRecorderPlugin extends Plugin {
    private static final String MICROPHONE = "microphone";
    private static final String INTERRUPTED = "RECORDING_INTERRUPTED";
    private static final long MAX_AUDIO_BYTES = 12L * 1024 * 1024;
    // The UI normally finalizes a take at 15 minutes. This cap also protects a stalled WebView.
    private static final int NATIVE_MAX_DURATION_MS = 16 * 60 * 1000;
    private static final String DRAFT_PREFIX = "ayah-recorder-";

    private MediaRecorder recorder;
    private File draft;
    private String activeId;
    private String permissionRequestId;
    private boolean permissionRequestCancelled;

    @PluginMethod
    public synchronized void start(PluginCall call) {
        String id = call.getString("id", "");
        if (id.isEmpty() || id.length() > 64 || recorder != null || permissionRequestId != null) {
            call.reject("Cannot start another recording", "RECORDING_BUSY");
            return;
        }
        if (!getContext().getPackageManager().hasSystemFeature(PackageManager.FEATURE_MICROPHONE)) {
            call.reject("Microphone unavailable", "MIC_UNAVAILABLE");
            return;
        }
        if (getPermissionState(MICROPHONE) != PermissionState.GRANTED) {
            permissionRequestId = id;
            permissionRequestCancelled = false;
            try {
                requestPermissionForAlias(MICROPHONE, call, "microphonePermissionResult");
            } catch (RuntimeException error) {
                permissionRequestId = null;
                call.reject("Could not request microphone permission", "MIC_PERMISSION", error);
            }
            return;
        }
        beginRecording(call, id);
    }

    @PermissionCallback
    private synchronized void microphonePermissionResult(PluginCall call) {
        String id = call.getString("id", "");
        boolean cancelled = permissionRequestCancelled;
        if (!id.equals(permissionRequestId)) {
            call.reject("Recording cancelled", INTERRUPTED);
            return;
        }
        permissionRequestId = null;
        permissionRequestCancelled = false;
        if (cancelled) {
            call.reject("Recording cancelled", INTERRUPTED);
        } else if (getPermissionState(MICROPHONE) != PermissionState.GRANTED) {
            call.reject("Microphone permission denied", "MIC_PERMISSION");
        } else {
            beginRecording(call, id);
        }
    }

    @SuppressWarnings("deprecation")
    private void beginRecording(PluginCall call, String id) {
        try {
            File cache = getContext().getCacheDir();
            removeAbandonedDrafts(cache);
            draft = File.createTempFile(DRAFT_PREFIX, ".m4a", cache);
            recorder = Build.VERSION.SDK_INT >= Build.VERSION_CODES.S
                ? new MediaRecorder(getContext()) : new MediaRecorder();
            recorder.setAudioSource(MediaRecorder.AudioSource.MIC);
            recorder.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4);
            recorder.setAudioEncoder(MediaRecorder.AudioEncoder.AAC);
            recorder.setAudioChannels(1);
            recorder.setAudioSamplingRate(44100);
            recorder.setAudioEncodingBitRate(64000);
            recorder.setMaxDuration(NATIVE_MAX_DURATION_MS);
            recorder.setMaxFileSize(MAX_AUDIO_BYTES);
            recorder.setOutputFile(draft.getAbsolutePath());
            recorder.setOnErrorListener((source, what, extra) -> interruptRecorder(source));
            recorder.setOnInfoListener((source, what, extra) -> {
                if (what == MediaRecorder.MEDIA_RECORDER_INFO_MAX_DURATION_REACHED ||
                    what == MediaRecorder.MEDIA_RECORDER_INFO_MAX_FILESIZE_REACHED) interruptRecorder(source);
            });
            recorder.prepare();
            recorder.start();
            activeId = id;
            call.resolve();
        } catch (SecurityException error) {
            clearRecording();
            call.reject("Microphone permission denied", "MIC_PERMISSION", error);
        } catch (IOException | RuntimeException error) {
            clearRecording();
            call.reject("Could not start recording", "RECORDING_FAILED", error);
        }
    }

    @PluginMethod
    public synchronized void getInputLevel(PluginCall call) {
        double level = 0;
        if (recorder != null && call.getString("id", "").equals(activeId)) {
            try {
                level = Math.max(0, Math.min(1, recorder.getMaxAmplitude() / 32768.0));
            } catch (RuntimeException ignored) {
                // Reading the meter is optional and must not interfere with recording.
            }
        }
        JSObject result = new JSObject();
        result.put("level", level);
        call.resolve(result);
    }

    @PluginMethod
    public synchronized void stop(PluginCall call) {
        if (recorder == null || !call.getString("id", "").equals(activeId)) {
            call.reject("Recording stopped before it could be saved", INTERRUPTED);
            return;
        }

        try {
            recorder.stop();
            releaseRecorder();
            long byteCount = draft.length();
            if (byteCount <= 0 || byteCount > MAX_AUDIO_BYTES) throw new IOException("Invalid recording size");
            byte[] bytes = new byte[(int) byteCount];
            try (DataInputStream input = new DataInputStream(new FileInputStream(draft))) {
                input.readFully(bytes);
            }
            JSObject result = new JSObject();
            result.put("audio", Base64.encodeToString(bytes, Base64.NO_WRAP));
            result.put("mimeType", "audio/mp4");
            call.resolve(result);
        } catch (IOException | RuntimeException error) {
            call.reject("Could not finish recording", "RECORDING_FAILED", error);
        } finally {
            clearRecording();
        }
    }

    @PluginMethod
    public synchronized void cancel(PluginCall call) {
        String id = call.getString("id", "");
        if (id.equals(permissionRequestId)) permissionRequestCancelled = true;
        if (id.equals(activeId)) clearRecording();
        call.resolve();
    }

    private synchronized void interruptRecorder(MediaRecorder source) {
        if (source != recorder || activeId == null) return;
        JSObject event = new JSObject();
        event.put("id", activeId);
        clearRecording();
        notifyListeners("interrupted", event);
    }

    private void releaseRecorder() {
        MediaRecorder previous = recorder;
        recorder = null;
        if (previous != null) {
            try { previous.release(); } catch (RuntimeException ignored) { }
        }
    }

    private void clearRecording() {
        activeId = null;
        releaseRecorder();
        if (draft != null) {
            draft.delete();
            draft = null;
        }
    }

    private void removeAbandonedDrafts(File cache) {
        File[] files = cache.listFiles((directory, name) -> name.startsWith(DRAFT_PREFIX));
        if (files == null) return;
        long cutoff = System.currentTimeMillis() - 60 * 60 * 1000;
        for (File file : files) {
            if (file.isFile() && file.lastModified() < cutoff) file.delete();
        }
    }

    @Override
    protected synchronized void handleOnStop() {
        if (permissionRequestId != null) permissionRequestCancelled = true;
        interruptRecorder(recorder);
    }

    @Override
    protected synchronized void handleOnDestroy() {
        permissionRequestId = null;
        clearRecording();
    }
}
