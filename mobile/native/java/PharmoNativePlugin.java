package com.pharmosia.app;

import android.Manifest;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.SystemClock;
import android.provider.MediaStore;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.util.Base64;
import android.view.WindowManager;
import android.widget.Toast;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

/**
 * The phone abilities the Pharmosia interface uses inside the app (window.Capacitor → "PharmoNative"):
 *  - speech recognition (the microphone, after the person allows it) and reading answers aloud,
 *  - screen protection on lessons (no screenshots or screen recording while a lesson is open),
 *  - saving a file the person asked for (their data copy) into Downloads,
 *  - the installed version, for the update notice.
 * Only pages from the app's own address can reach this (Capacitor injects the bridge for that origin only).
 */
@CapacitorPlugin(
    name = "PharmoNative",
    permissions = {
        @Permission(alias = "microphone", strings = { Manifest.permission.RECORD_AUDIO }),
        @Permission(alias = "storage", strings = { Manifest.permission.WRITE_EXTERNAL_STORAGE })
    }
)
public class PharmoNativePlugin extends Plugin {

    private static final int MAX_SAVE_BYTES = 25 * 1024 * 1024;
    private SpeechRecognizer recognizer;
    private boolean listening = false;
    private long lastLevel = 0;
    private TextToSpeech tts;
    private boolean ttsReady = false;
    private final ArrayList<Runnable> ttsQueue = new ArrayList<>();
    private final Map<String, PluginCall> speaking = new HashMap<>();
    private int utterances = 0;

    // ---------------------------------------------------------------- app info
    @PluginMethod
    public void info(PluginCall call) {
        JSObject r = new JSObject();
        try {
            PackageInfo p = getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0);
            r.put("versionName", p.versionName);
            r.put("versionCode", Build.VERSION.SDK_INT >= 28 ? p.getLongVersionCode() : p.versionCode);
        } catch (Exception e) {
            r.put("versionName", "");
            r.put("versionCode", 0);
        }
        r.put("sdk", Build.VERSION.SDK_INT);
        r.put("speech", SpeechRecognizer.isRecognitionAvailable(getContext()));
        r.put("microphone", getPermissionState("microphone") == PermissionState.GRANTED);
        call.resolve(r);
    }

    // ---------------------------------------------------------------- screen protection
    @PluginMethod
    public void secure(PluginCall call) {
        final boolean on = Boolean.TRUE.equals(call.getBoolean("on", false));
        getActivity().runOnUiThread(() -> {
            if (on) getActivity().getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
            else getActivity().getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
            call.resolve();
        });
    }

    // ---------------------------------------------------------------- speech recognition
    @PluginMethod
    public void speechStart(PluginCall call) {
        if (getPermissionState("microphone") != PermissionState.GRANTED) {
            requestPermissionForAlias("microphone", call, "micAnswered");
            return;
        }
        startListening(call);
    }

    @PermissionCallback
    private void micAnswered(PluginCall call) {
        if (getPermissionState("microphone") == PermissionState.GRANTED) startListening(call);
        else call.reject("not-allowed", "not-allowed");
    }

    private void startListening(final PluginCall call) {
        final String lang = call.getString("lang", "ar-IQ");
        getActivity().runOnUiThread(() -> {
            if (!SpeechRecognizer.isRecognitionAvailable(getContext())) {
                call.reject("service-not-allowed", "service-not-allowed");
                return;
            }
            dropRecognizer();
            recognizer = SpeechRecognizer.createSpeechRecognizer(getContext());
            recognizer.setRecognitionListener(new RecognitionListener() {
                @Override public void onReadyForSpeech(Bundle b) { state("start"); }
                @Override public void onBeginningOfSpeech() {}
                @Override public void onRmsChanged(float rms) {
                    long now = SystemClock.uptimeMillis();
                    if (now - lastLevel < 80) return;
                    lastLevel = now;
                    JSObject o = new JSObject();
                    o.put("level", Math.max(0d, Math.min(1d, (rms + 2d) / 12d)));
                    notifyListeners("speechLevel", o);
                }
                @Override public void onBufferReceived(byte[] buffer) {}
                @Override public void onEndOfSpeech() {}
                @Override public void onError(int error) {
                    JSObject o = new JSObject();
                    o.put("error", errorName(error));
                    notifyListeners("speechError", o);
                    finish();
                }
                @Override public void onResults(Bundle results) {
                    result(results, true);
                    finish();
                }
                @Override public void onPartialResults(Bundle partial) { result(partial, false); }
                @Override public void onEvent(int type, Bundle params) {}
            });
            Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
            i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang);
            i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, lang);
            i.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
            i.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
            i.putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, getContext().getPackageName());
            listening = true;
            try {
                recognizer.startListening(i);
                call.resolve();
            } catch (Exception e) {
                listening = false;
                call.reject("audio-capture", "audio-capture");
            }
        });
    }

    private void result(Bundle b, boolean isFinal) {
        ArrayList<String> m = b == null ? null : b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
        if (m == null || m.isEmpty()) return;
        JSObject o = new JSObject();
        o.put("text", m.get(0));
        o.put("final", isFinal);
        notifyListeners("speechResult", o);
    }

    private void state(String s) {
        JSObject o = new JSObject();
        o.put("state", s);
        notifyListeners("speechState", o);
    }

    private void finish() {
        if (!listening) return;
        listening = false;
        state("end");
        getActivity().runOnUiThread(this::dropRecognizer);
    }

    private static String errorName(int e) {
        switch (e) {
            case SpeechRecognizer.ERROR_NO_MATCH:
            case SpeechRecognizer.ERROR_SPEECH_TIMEOUT: return "no-speech";
            case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS: return "not-allowed";
            case SpeechRecognizer.ERROR_NETWORK:
            case SpeechRecognizer.ERROR_NETWORK_TIMEOUT: return "network";
            case SpeechRecognizer.ERROR_AUDIO: return "audio-capture";
            case SpeechRecognizer.ERROR_CLIENT: return "aborted";
            case SpeechRecognizer.ERROR_RECOGNIZER_BUSY: return "busy";
            case 12: // ERROR_LANGUAGE_NOT_SUPPORTED
            case 13: return "language-not-supported"; // ERROR_LANGUAGE_UNAVAILABLE
            default: return "error";
        }
    }

    @PluginMethod
    public void speechStop(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (recognizer != null) recognizer.stopListening();
            call.resolve();
        });
    }

    @PluginMethod
    public void speechAbort(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (recognizer != null) recognizer.cancel();
            finish();
            call.resolve();
        });
    }

    private void dropRecognizer() {
        if (recognizer != null) {
            try { recognizer.destroy(); } catch (Exception ignored) {}
            recognizer = null;
        }
    }

    // ---------------------------------------------------------------- reading aloud
    @PluginMethod
    public void speak(final PluginCall call) {
        final String text = call.getString("text", "");
        if (text == null || text.trim().isEmpty()) { call.resolve(); return; }
        final String lang = call.getString("lang", "ar-SA");
        final float rate = call.getFloat("rate", 1f);
        Runnable go = () -> {
            int ok = tts.setLanguage(Locale.forLanguageTag(lang));
            if (ok == TextToSpeech.LANG_MISSING_DATA || ok == TextToSpeech.LANG_NOT_SUPPORTED) {
                call.reject("language-unavailable", "language-unavailable");
                return;
            }
            tts.setSpeechRate(Math.max(0.5f, Math.min(2f, rate)));
            String id = "u" + (++utterances);
            speaking.put(id, call);
            Bundle params = new Bundle();
            if (tts.speak(text.length() > 3900 ? text.substring(0, 3900) : text, TextToSpeech.QUEUE_FLUSH, params, id) != TextToSpeech.SUCCESS) {
                speaking.remove(id);
                call.reject("synthesis-failed", "synthesis-failed");
            }
        };
        if (tts == null) {
            ttsQueue.add(go);
            tts = new TextToSpeech(getContext(), status -> {
                ttsReady = status == TextToSpeech.SUCCESS;
                if (ttsReady) {
                    tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                        @Override public void onStart(String id) {}
                        @Override public void onDone(String id) { settle(id, false); }
                        @Override public void onError(String id) { settle(id, true); }
                        @Override public void onStop(String id, boolean interrupted) { settle(id, false); }
                    });
                    for (Runnable r : ttsQueue) r.run();
                } else {
                    call.reject("tts-unavailable", "tts-unavailable");
                }
                ttsQueue.clear();
            });
        } else if (!ttsReady) {
            ttsQueue.add(go);
        } else {
            go.run();
        }
    }

    private void settle(String id, boolean failed) {
        PluginCall c = speaking.remove(id);
        if (c == null) return;
        if (failed) c.reject("synthesis-failed", "synthesis-failed");
        else c.resolve();
    }

    @PluginMethod
    public void stopSpeaking(PluginCall call) {
        if (tts != null) tts.stop();
        for (PluginCall c : new ArrayList<>(speaking.values())) c.resolve();
        speaking.clear();
        call.resolve();
    }

    // ---------------------------------------------------------------- saving a file to Downloads
    @PluginMethod
    public void saveFile(PluginCall call) {
        if (Build.VERSION.SDK_INT < 29 && getPermissionState("storage") != PermissionState.GRANTED) {
            requestPermissionForAlias("storage", call, "storageAnswered");
            return;
        }
        writeFile(call);
    }

    @PermissionCallback
    private void storageAnswered(PluginCall call) {
        if (getPermissionState("storage") == PermissionState.GRANTED) writeFile(call);
        else call.reject("not-allowed", "not-allowed");
    }

    private void writeFile(PluginCall call) {
        String data = call.getString("data", "");
        String mime = call.getString("mime", "application/octet-stream");
        String name = safeName(call.getString("name", "pharmosia-file"));
        byte[] bytes;
        try {
            bytes = Base64.decode(data == null ? "" : data, Base64.DEFAULT);
        } catch (IllegalArgumentException e) {
            call.reject("bad-data", "bad-data");
            return;
        }
        if (bytes.length == 0 || bytes.length > MAX_SAVE_BYTES) {
            call.reject("bad-size", "bad-size");
            return;
        }
        if (mime == null || !mime.matches("[a-z]+/[a-z0-9.+-]{1,60}")) mime = "application/octet-stream";
        try {
            if (Build.VERSION.SDK_INT >= 29) {
                ContentResolver cr = getContext().getContentResolver();
                ContentValues v = new ContentValues();
                v.put(MediaStore.Downloads.DISPLAY_NAME, name);
                v.put(MediaStore.Downloads.MIME_TYPE, mime);
                v.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/Pharmosia");
                Uri uri = cr.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                if (uri == null) throw new IllegalStateException("no uri");
                try (OutputStream out = cr.openOutputStream(uri)) {
                    if (out == null) throw new IllegalStateException("no stream");
                    out.write(bytes);
                }
            } else {
                File dir = new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS), "Pharmosia");
                if (!dir.exists() && !dir.mkdirs()) throw new IllegalStateException("no dir");
                try (FileOutputStream out = new FileOutputStream(new File(dir, name))) {
                    out.write(bytes);
                }
            }
            getActivity().runOnUiThread(() ->
                Toast.makeText(getContext(), getContext().getString(R.string.saved_to_downloads, name), Toast.LENGTH_LONG).show()
            );
            JSObject r = new JSObject();
            r.put("name", name);
            call.resolve(r);
        } catch (Exception e) {
            call.reject("save-failed", "save-failed");
        }
    }

    private static String safeName(String n) {
        if (n == null) n = "";
        n = n.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", "_").replaceAll("^[.\\s]+", "").trim();
        if (n.isEmpty()) n = "pharmosia-file";
        return n.length() > 80 ? n.substring(n.length() - 80) : n;
    }

    // ---------------------------------------------------------------- lifecycle
    @Override
    protected void handleOnDestroy() {
        dropRecognizer();
        if (tts != null) {
            tts.stop();
            tts.shutdown();
            tts = null;
        }
        super.handleOnDestroy();
    }
}
