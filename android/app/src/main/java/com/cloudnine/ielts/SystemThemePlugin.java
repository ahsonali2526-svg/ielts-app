package com.cloudnine.ielts;

import android.content.res.Configuration;
import android.webkit.WebView;
import androidx.webkit.WebSettingsCompat;
import androidx.webkit.WebViewFeature;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Tells the web app whether the phone is in dark mode, live.
 *
 * The activity handles uiMode changes itself (AndroidManifest configChanges), so it is not recreated when the phone
 * switches between light and dark, and the WebView does not update prefers-color-scheme on its own then. The web
 * app's "Auto" theme (src/lib/native/systemTheme.ts) asks get() at start and listens for "change" {dark} here.
 *
 * The app draws its own dark theme, so the WebView's algorithmic darkening stays off: it would darken a page that is
 * already dark, or darken the light theme when the learner chose Light.
 */
@CapacitorPlugin(name = "SystemTheme")
public class SystemThemePlugin extends Plugin {

    private Boolean lastDark = null;

    @Override
    public void load() {
        getActivity().runOnUiThread(() -> {
            try {
                WebView webView = getBridge().getWebView();
                if (webView != null && WebViewFeature.isFeatureSupported(WebViewFeature.ALGORITHMIC_DARKENING)) {
                    WebSettingsCompat.setAlgorithmicDarkeningAllowed(webView.getSettings(), false);
                }
            } catch (Throwable ignored) {
                // An old WebView without the setting: nothing to turn off.
            }
        });
    }

    private static boolean isDark(Configuration config) {
        return config != null && (config.uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
    }

    private boolean currentDark() {
        return isDark(getContext().getResources().getConfiguration());
    }

    private void report(boolean dark) {
        if (lastDark != null && lastDark == dark) return;
        lastDark = dark;
        JSObject data = new JSObject();
        data.put("dark", dark);
        notifyListeners("change", data);
    }

    @PluginMethod
    public void get(PluginCall call) {
        boolean dark = currentDark();
        lastDark = dark;
        JSObject result = new JSObject();
        result.put("dark", dark);
        call.resolve(result);
    }

    @Override
    protected void handleOnConfigurationChanged(Configuration newConfig) {
        report(isDark(newConfig));
    }

    @Override
    protected void handleOnResume() {
        // A switch made while the app was in the background.
        report(currentDark());
    }
}
