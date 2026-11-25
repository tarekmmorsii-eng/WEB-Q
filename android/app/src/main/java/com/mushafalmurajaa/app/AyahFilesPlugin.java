package com.mushafalmurajaa.app;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.*;
import com.getcapacitor.annotation.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import java.util.regex.Pattern;

@CapacitorPlugin(name = "AyahFiles")
public class AyahFilesPlugin extends Plugin {
    private static final int MAX_RECITATION_CHUNK = 512 * 1024;
    private static final long MAX_RECITATION_FILE = 256L * 1024 * 1024;
    private static final long MAX_RECITATION_CLIP = 12L * 1024 * 1024;
    private static final int MAX_RECITATION_CLIPS = 6236;
    private static final long RECITATION_CACHE_AGE = 48L * 60 * 60 * 1000;
    private static final String RECITATION_AUDIO_SOURCE = "recitation-source.bin";
    private static final Pattern RECITATION_NAME = Pattern.compile(
        "[\\p{L}\\p{N}][\\p{L}\\p{M}\\p{N} ._-]*\\.(?:mushaf-recitation|m4a|wav)"
    );

    @PluginMethod public void prepareFile(PluginCall call) {
        String name=call.getString("name", ""), encoded=call.getString("base64", "");
        if(!name.matches("[A-Za-z0-9][A-Za-z0-9._-]{0,99}") || encoded.length()>28000000) {
            call.reject("Invalid file");return;
        }
        try {
            File directory=new File(getContext().getCacheDir(),"ayah-share");
            if(!directory.exists()&&!directory.mkdirs())throw new IOException("No cache directory");
            File[] old=directory.listFiles();
            if(old!=null)for(File f:old)if(f.isFile()&&System.currentTimeMillis()-f.lastModified()>172800000L)f.delete();
            File target=new File(directory,System.currentTimeMillis()+"-"+name);
            byte[] bytes=Base64.decode(encoded,Base64.DEFAULT);
            try(FileOutputStream out=new FileOutputStream(target)){out.write(bytes);}
            JSObject result=new JSObject();result.put("url",Uri.fromFile(target).toString());call.resolve(result);
        }catch(Exception error){call.reject("Could not prepare file",error);}
    }

    @PluginMethod public void saveBackup(PluginCall call) {
        String text=call.getString("text","");
        if(text.length()>40000000){call.reject("Backup too large");return;}
        Intent intent=new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);intent.setType("application/json");
        intent.putExtra(Intent.EXTRA_TITLE,"mushaf-personal-notes.json");
        startActivityForResult(call,intent,"backupCreated");
    }

    @PluginMethod public void saveText(PluginCall call) {
        String text=call.getString("text","");
        if(text.length()>40000000){call.reject("Text too large");return;}
        Intent intent=new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);intent.setType("text/plain");
        intent.putExtra(Intent.EXTRA_TITLE,"mushaf-notes.txt");
        startActivityForResult(call,intent,"backupCreated");
    }

    private File recitationDirectory() {
        return new File(getContext().getCacheDir(), "recitation-share");
    }

    private static boolean isRecitationExportName(String name) {
        return name.length() <= 240 && name.getBytes(StandardCharsets.UTF_8).length <= 240
                && RECITATION_NAME.matcher(name).matches();
    }

    private File newRecitationFile(String name) throws IOException {
        File directory = new File(recitationDirectory(), UUID.randomUUID().toString());
        if (!directory.mkdirs()) throw new IOException("Could not open export directory");
        File file = new File(directory, name);
        try {
            if (!file.createNewFile()) throw new IOException("Could not open export file");
            return file;
        } catch (IOException error) {
            directory.delete();
            throw error;
        }
    }

    private File recitationFile(String token) throws IOException {
        if (!token.matches("[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}")) {
            throw new IOException("Invalid export token");
        }
        File[] files = new File(recitationDirectory(), token).listFiles(File::isFile);
        if (files == null || files.length != 1) throw new IOException("Export file not found");
        return files[0];
    }

    @PluginMethod public void openRecitationFile(PluginCall call) {
        String name = call.getString("name", "");
        if (!RECITATION_AUDIO_SOURCE.equals(name) && !isRecitationExportName(name)) {
            call.reject("Invalid export file name");
            return;
        }
        try {
            File root = recitationDirectory();
            File[] oldExports = root.listFiles(File::isDirectory);
            if (oldExports != null) {
                for (File old : oldExports) {
                    if (System.currentTimeMillis() - old.lastModified() <= RECITATION_CACHE_AGE) continue;
                    File[] files = old.listFiles(File::isFile);
                    if (files != null) for (File file : files) file.delete();
                    old.delete();
                }
            }
            File file = newRecitationFile(name);
            JSObject result = new JSObject();
            result.put("token", file.getParentFile().getName());
            call.resolve(result);
        } catch (IOException error) {
            call.reject("Could not open export file", error);
        }
    }

    @PluginMethod public void mergeRecitationAudio(PluginCall call) {
        String name = call.getString("name", "");
        JSArray clipSizes = call.getArray("clipSizes");
        if (!isRecitationExportName(name) || !name.endsWith(".m4a") || clipSizes == null
                || clipSizes.length() == 0 || clipSizes.length() > MAX_RECITATION_CLIPS) {
            call.reject("Invalid recording export");
            return;
        }

        File output = null;
        try {
            File source = recitationFile(call.getString("token", ""));
            if (!RECITATION_AUDIO_SOURCE.equals(source.getName())) throw new IOException("Invalid recording source");
            long[] sizes = new long[clipSizes.length()];
            long total = 0;
            for (int index = 0; index < sizes.length; index++) {
                Object value = clipSizes.opt(index);
                double length = value instanceof Number ? ((Number) value).doubleValue() : 0;
                if (length < 12 || length > MAX_RECITATION_CLIP || length != (long) length) {
                    throw new IOException("Invalid recording clip size");
                }
                sizes[index] = (long) length;
                total += sizes[index];
                if (total > MAX_RECITATION_FILE) throw new IOException("Recording export is too large");
            }
            if (total != source.length()) throw new IOException("Incomplete recording export source");

            output = newRecitationFile(name);
            RecitationAudioMuxer.merge(source, sizes, output);
            if (output.length() <= 0 || output.length() > MAX_RECITATION_FILE) {
                throw new IOException("Invalid merged recording size");
            }
            JSObject result = new JSObject();
            result.put("token", output.getParentFile().getName());
            result.put("url", Uri.fromFile(output).toString());
            call.resolve(result);
            output = null;
        } catch (RecitationAudioMuxer.IncompatibleAudio error) {
            call.reject("Incompatible AAC recordings", "RECITATION_INCOMPATIBLE", error);
        } catch (IOException | RuntimeException error) {
            call.reject("Could not create one audio file", error);
        } finally {
            if (output != null && output.delete()) output.getParentFile().delete();
        }
    }

    @PluginMethod public void writeRecitationChunk(PluginCall call) {
        String encoded = call.getString("base64", "");
        try {
            if (encoded.length() > ((MAX_RECITATION_CHUNK + 2) / 3) * 4) throw new IOException("Chunk too large");
            byte[] bytes = Base64.decode(encoded, Base64.DEFAULT);
            File file = recitationFile(call.getString("token", ""));
            if (bytes.length == 0 || bytes.length > MAX_RECITATION_CHUNK || file.length() + bytes.length > MAX_RECITATION_FILE) {
                throw new IOException("Invalid export size");
            }
            try (FileOutputStream output = new FileOutputStream(file, true)) {
                output.write(bytes);
            }
            call.resolve();
        } catch (IOException | IllegalArgumentException error) {
            call.reject("Could not write export file", error);
        }
    }

    @PluginMethod public void finishRecitationFile(PluginCall call) {
        try {
            File file = recitationFile(call.getString("token", ""));
            int size = call.getInt("size", 0);
            if (size <= 0 || file.length() != size) throw new IOException("Incomplete export file");
            JSObject result = new JSObject();
            result.put("url", Uri.fromFile(file).toString());
            call.resolve(result);
        } catch (IOException error) {
            call.reject("Could not finish export file", error);
        }
    }

    @PluginMethod public void discardRecitationFile(PluginCall call) {
        try {
            File file = recitationFile(call.getString("token", ""));
            if (file.delete()) file.getParentFile().delete();
        } catch (IOException ignored) {
            // A temporary file can already have been cleared by the system.
        }
        call.resolve();
    }

    @PluginMethod public void saveRecitationFile(PluginCall call) {
        try {
            File file = recitationFile(call.getString("token", ""));
            String name = file.getName();
            if (!isRecitationExportName(name)) throw new IOException("Invalid export file");
            Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
            intent.addCategory(Intent.CATEGORY_OPENABLE);
            String type = "application/octet-stream";
            if (name.endsWith(".m4a")) type = "audio/mp4";
            else if (name.endsWith(".wav")) type = "audio/wav";
            intent.setType(type);
            intent.putExtra(Intent.EXTRA_TITLE, name);
            startActivityForResult(call, intent, "recitationFileCreated");
        } catch (IOException error) {
            call.reject("Could not open export file", error);
        }
    }

    @ActivityCallback private void recitationFileCreated(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Intent data = result.getData();
        Uri uri = data == null ? null : data.getData();
        if (result.getResultCode() != Activity.RESULT_OK || uri == null) {
            JSObject response = new JSObject();
            response.put("saved", false);
            call.resolve(response);
            return;
        }
        try (InputStream input = new FileInputStream(recitationFile(call.getString("token", "")));
             OutputStream output = getContext().getContentResolver().openOutputStream(uri, "wt")) {
            if (output == null) throw new IOException("No output stream");
            byte[] buffer = new byte[64 * 1024];
            int count;
            while ((count = input.read(buffer)) != -1) output.write(buffer, 0, count);
        } catch (IOException error) {
            call.reject("Could not save export file", error);
            return;
        }
        JSObject response = new JSObject();
        response.put("saved", true);
        call.resolve(response);
    }

    @ActivityCallback private void backupCreated(PluginCall call,ActivityResult result) {
        if(call==null)return;
        if(result.getResultCode()!=Activity.RESULT_OK||result.getData()==null||result.getData().getData()==null){call.reject("Cancelled");return;}
        try(OutputStream out=getContext().getContentResolver().openOutputStream(result.getData().getData(),"wt")){
            if(out==null)throw new IOException("No output stream");
            out.write(call.getString("text","").getBytes(StandardCharsets.UTF_8));
        }catch(Exception error){call.reject("Could not save backup",error);return;}
        call.resolve();
    }
}
