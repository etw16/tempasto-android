package de.tempasto.app;

import android.os.Bundle;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(LiveStepPlugin.class);
        super.onCreate(savedInstanceState);
        fixTextSize();
    }

    @Override
    public void onResume() {
        super.onResume();
        fixTextSize();
    }

    // Schrift wächst mit der Android-Einstellung, bis 130 % (so weit ist das Layout geprüft)
    private void fixTextSize() {
        try {
            WebView wv = getBridge() != null ? getBridge().getWebView() : null;
            if (wv != null) {
                float scale = getResources().getConfiguration().fontScale;
                wv.getSettings().setTextZoom(Math.round(100 * Math.max(1f, Math.min(1.3f, scale))));
                // Tablets: die App skaliert sich über das viewport-Meta-Tag
                wv.getSettings().setUseWideViewPort(true);
                wv.getSettings().setLoadWithOverviewMode(true);
            }
        } catch (Exception ignored) { }
    }
}
