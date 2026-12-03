package com.cloudnine.ielts;

import android.Manifest;
import android.content.Intent;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.util.ArrayList;

/**
 * Speech recognition with the phone's own recogniser (Android's SpeechRecognizer), for Speaking practice.
 *
 * Android's WebView has no Web Speech recognition, so the web app reaches this plugin through a small stand-in for
 * window.SpeechRecognition (src/lib/speech/native-recognition.ts). One call to start() is one listening session,
 * like the browser's one-shot mode; the web side chains sessions across pauses.
 *
 * Events: "partial" {text}, "result" {text}, "level" {level 0..1}, "error" {error: a Web Speech error name}, "end" {}.
 * Free: it uses the recogniser already on the phone. Costs nothing and needs no key.
 */
@CapacitorPlugin(
    name = "PhoneSpeech",
    permissions = { @Permission(strings = { Manifest.permission.RECORD_AUDIO }, alias = "microphone") }
)
public class PhoneSpeechPlugin extends Plugin {

    private final Handler main = new Handler(Looper.getMainLooper());
    private SpeechRecognizer recognizer;

    @PluginMethod
    public void available(PluginCall call) {
        main.post(() -> {
            JSObject result = new JSObject();
            boolean ok = false;
            try {
                ok = SpeechRecognizer.isRecognitionAvailable(getContext());
            } catch (Exception ignored) {
                ok = false;
            }
            result.put("available", ok);
            call.resolve(result);
        });
    }

    @PluginMethod
    public void start(PluginCall call) {
        if (getPermissionState("microphone") != PermissionState.GRANTED) {
            requestPermissionForAlias("microphone", call, "afterPermission");
            return;
        }
        begin(call);
    }

    @PermissionCallback
    private void afterPermission(PluginCall call) {
        if (getPermissionState("microphone") == PermissionState.GRANTED) {
            begin(call);
        } else {
            call.reject("Microphone permission denied", "not-allowed");
        }
    }

    private void begin(PluginCall call) {
        final String lang = call.getString("lang", "en-GB");
        final boolean partial = Boolean.TRUE.equals(call.getBoolean("partial", true));
        main.post(() -> {
            try {
                close();
                if (!SpeechRecognizer.isRecognitionAvailable(getContext())) {
                    call.reject("No speech recognition on this phone", "unavailable");
                    return;
                }
                recognizer = SpeechRecognizer.createSpeechRecognizer(getContext());
                recognizer.setRecognitionListener(new Listener(recognizer));
                Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
                intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
                intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang);
                intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, partial);
                intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
                intent.putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, getContext().getPackageName());
                // Learners pause to think: give them longer before the recogniser decides they have finished.
                intent.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 4000L);
                intent.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 4000L);
                recognizer.startListening(intent);
                call.resolve();
            } catch (Exception e) {
                close();
                call.reject("Speech recognition could not start", "unavailable");
            }
        });
    }

    @PluginMethod
    public void stop(PluginCall call) {
        main.post(() -> {
            try {
                if (recognizer != null) recognizer.stopListening();
            } catch (Exception ignored) {
                // already stopped
            }
            call.resolve();
        });
    }

    @PluginMethod
    public void abort(PluginCall call) {
        main.post(() -> {
            close();
            call.resolve();
        });
    }

    @Override
    protected void handleOnDestroy() {
        main.post(this::close);
    }

    private void close() {
        if (recognizer == null) return;
        try {
            recognizer.cancel();
        } catch (Exception ignored) {
            // nothing to cancel
        }
        try {
            recognizer.destroy();
        } catch (Exception ignored) {
            // already destroyed
        }
        recognizer = null;
    }

    private static String firstText(Bundle bundle) {
        if (bundle == null) return "";
        ArrayList<String> texts = bundle.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
        if (texts == null || texts.isEmpty() || texts.get(0) == null) return "";
        return texts.get(0);
    }

    /** Android's error numbers as the Web Speech API names them, so the web side handles both alike. */
    private static String errorName(int code) {
        switch (code) {
            case SpeechRecognizer.ERROR_NO_MATCH:
            case SpeechRecognizer.ERROR_SPEECH_TIMEOUT:
                return "no-speech";
            case SpeechRecognizer.ERROR_CLIENT:
                return "aborted";
            case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS:
                return "not-allowed";
            case SpeechRecognizer.ERROR_AUDIO:
                return "audio-capture";
            case SpeechRecognizer.ERROR_NETWORK:
            case SpeechRecognizer.ERROR_NETWORK_TIMEOUT:
            case SpeechRecognizer.ERROR_SERVER:
                return "network";
            case 12: // ERROR_LANGUAGE_NOT_SUPPORTED (Android 12)
            case 13: // ERROR_LANGUAGE_UNAVAILABLE (Android 12)
                return "language-not-supported";
            default:
                return "unavailable";
        }
    }

    private class Listener implements RecognitionListener {
        private final SpeechRecognizer owner;
        private boolean ended = false;

        Listener(SpeechRecognizer owner) {
            this.owner = owner;
        }

        private boolean current() {
            return recognizer == owner;
        }

        private void end() {
            if (ended) return;
            ended = true;
            notifyListeners("end", new JSObject());
            if (current()) close();
        }

        @Override
        public void onReadyForSpeech(Bundle params) {}

        @Override
        public void onBeginningOfSpeech() {}

        @Override
        public void onRmsChanged(float rmsdB) {
            if (!current()) return;
            // Android reports roughly -2 dB (silence) to 10 dB (loud speech).
            float level = Math.max(0f, Math.min(1f, (rmsdB + 2f) / 12f));
            JSObject data = new JSObject();
            data.put("level", level);
            notifyListeners("level", data);
        }

        @Override
        public void onBufferReceived(byte[] buffer) {}

        @Override
        public void onEndOfSpeech() {}

        @Override
        public void onError(int error) {
            if (!current()) return;
            JSObject data = new JSObject();
            data.put("error", errorName(error));
            notifyListeners("error", data);
            end();
        }

        @Override
        public void onResults(Bundle results) {
            if (!current()) return;
            JSObject data = new JSObject();
            data.put("text", firstText(results));
            notifyListeners("result", data);
            end();
        }

        @Override
        public void onPartialResults(Bundle partialResults) {
            if (!current()) return;
            String text = firstText(partialResults);
            if (text.isEmpty()) return;
            JSObject data = new JSObject();
            data.put("text", text);
            notifyListeners("partial", data);
        }

        @Override
        public void onEvent(int eventType, Bundle params) {}
    }
}
