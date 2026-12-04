package com.pharmosia.app;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.os.SystemClock;
import android.webkit.CookieManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebSettings;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

/**
 * Pharmosia for Android. The interface is the live Pharmosia app (https://pharmosia.pages.dev/app/), opened inside
 * this shell with the phone's own abilities added by {@link PharmoNativePlugin}. Same sign-in cookies, same security
 * headers and the same server checks as the website: nothing about the account lives in the APK.
 */
public class MainActivity extends BridgeActivity {

    private static long lastRecovery = 0;
    private static int recoveries = 0;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(PharmoNativePlugin.class);
        super.onCreate(savedInstanceState);
        if (getBridge() == null) return;
        WebView web = getBridge().getWebView();
        WebSettings s = web.getSettings();
        s.setAllowFileAccess(false);            // the app never reads local files through the web view
        s.setGeolocationEnabled(false);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);   // no browser-style edge glow: it should feel like an app
        CookieManager.getInstance().setAcceptCookie(true);
        // In-app YouTube lessons: the embedded player needs its own cookies (Android blocks third-party cookies in a
        // web view by default), otherwise YouTube often asks to "sign in to confirm you're not a bot".
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, true);
        // The person already tapped Play in Pharmosia; the embedded player may start without a second tap.
        s.setMediaPlaybackRequiresUserGesture(false);
        // If the page's renderer is killed (low memory, a graphics driver fault), Android would close the whole app.
        // Instead the screen is rebuilt and the person lands back in Pharmosia, still signed in.
        getBridge().addWebViewListener(new WebViewListener() {
            @Override
            public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                long now = SystemClock.elapsedRealtime();
                recoveries = now - lastRecovery < 60_000 ? recoveries + 1 : 1;
                lastRecovery = now;
                if (recoveries > 3) { finishAndRemoveTask(); return true; }   // keeps failing: close cleanly, never loop
                runOnUiThread(MainActivity.this::recreate);
                return true;
            }
        });
        // A file link that isn't Pharmosia's own (rare: links inside messages) opens in the right app instead of nowhere.
        web.setDownloadListener((url, userAgent, contentDisposition, mimeType, length) -> {
            if (url == null || !(url.startsWith("https://"))) return;
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
            } catch (ActivityNotFoundException ignored) {
                // nothing on the phone can open it
            }
        });
    }

    @Override
    public void onPause() {
        super.onPause();
        // Write the sign-in cookie to disk now, so a phone that kills the app in the background keeps the person signed in.
        CookieManager.getInstance().flush();
    }
}
