package co.cinegenius.app.preview;

import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;
import android.os.Bundle;
import android.webkit.CookieManager;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import org.json.JSONObject;
import android.content.Intent;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import java.util.Collections;
import co.cinegenius.app.preview.work.WorkActivity;
import co.cinegenius.app.preview.work.WorkApi;

public class MainActivity extends BridgeActivity {
    private boolean workOpen;
    private String pendingDestination, pendingPath;
    private final ActivityResultLauncher<Intent> workplace = registerForActivityResult(new ActivityResultContracts.StartActivityForResult(), result -> {
        workOpen = false;
        if (getBridge() == null || result.getData() == null) return;
        String destination = result.getData().getStringExtra("destination");
        String path;
        if ("shots".equals(destination)) path = "/app/shots";
        else if ("news".equals(destination)) path = "/news";
        else if ("smart".equals(destination)) path = "/search?smart=1";
        else if ("projects".equals(destination)) path = "/projects";
        else if ("profile".equals(destination)) path = "/dashboard";
        else if ("messages".equals(destination)) path = "/messages";
        else if ("search".equals(destination)) path = "/search";
        else return; // Retain the existing Community document on ordinary Back.
        pendingDestination = destination; pendingPath = path;
        routeCommunity();
    });
    private void routeCommunity() {
        if (pendingPath == null || getBridge() == null || !trustedServer()) return;
        final String destination = pendingDestination, path = pendingPath;
        pendingPath = pendingDestination = null;
        WebView view = getBridge().getWebView();
        if (view.getUrl() == null || !view.getUrl().startsWith(WorkApi.ORIGIN + "/")) {
            view.loadUrl(WorkApi.ORIGIN + path); return;
        }
        // The public area router owns the draft guard. Claimed intents never fall back to a reload.
        // Activity results can precede WebView visibility; defer the intent until its real resume.
        String area = JSONObject.quote(destination), fallback = JSONObject.quote(WorkApi.ORIGIN + path);
        view.evaluateJavascript("(()=>{const run=()=>{if(document.hidden)return;document.removeEventListener('visibilitychange',run);"
            + "const area=" + area + ";const event=new CustomEvent('cinegenius:native-area-navigation',{cancelable:true,detail:area});"
            + "if(['shots','news','smart','projects'].includes(area)&&!window.dispatchEvent(event))return;"
            + "location.assign(" + fallback + ");};if(document.hidden)document.addEventListener('visibilitychange',run);else run();})()", null);
    }
    @Override public void onResume() { super.onResume(); routeCommunity(); }
    private boolean trustedServer() {
        return getBridge() != null && (WorkApi.ORIGIN.equals(getBridge().getServerUrl()) || (WorkApi.ORIGIN + "/").equals(getBridge().getServerUrl()));
    }
    @Override
    public void onCreate(Bundle savedInstanceState) {
        bridgeBuilder.addWebViewListener(new WebViewListener() {
            @Override
            public void onPageLoaded(WebView view) {
                if (getBridge() != null && trustedServer() &&
                    view.getUrl() != null && view.getUrl().startsWith(WorkApi.ORIGIN + "/") &&
                    WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
                    // Presentation only; Work independently verifies the current session and account.
                    view.evaluateJavascript("(()=>{const r=document.documentElement;r.setAttribute('data-cg-native-community-appearance','app');r.setAttribute('data-cg-native-workspace-ready','v1');if(!window.cgAndroidWorkEntry){window.cgAndroidWorkEntry=true;document.addEventListener('click',e=>{if(e.target.closest?.('[data-native-workspace-open]'))CineGeniusAndroidWork.postMessage('open');});}})()", null);
                }
                if (getBridge() == null || !getBridge().getErrorUrl().equals(view.getUrl())) return;
                String cookies = CookieManager.getInstance().getCookie(getBridge().getServerUrl());
                if (cookies == null) return;
                for (String cookie : cookies.split(";")) {
                    String value = cookie.trim();
                    if (!value.startsWith("cg_locale=")) continue;
                    // No session cookies leave the native cookie store.
                    String locale = JSONObject.quote(value.substring("cg_locale=".length()));
                    view.evaluateJavascript("window.cinegeniusSavedLocale=" + locale
                        + ";window.dispatchEvent(new CustomEvent('cinegenius:locale',{detail:window.cinegeniusSavedLocale}));", null);
                    break;
                }
            }
        });
        super.onCreate(savedInstanceState);
        if (trustedServer() && WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            WebViewCompat.addWebMessageListener(getBridge().getWebView(), "CineGeniusAndroidWork", Collections.singleton(WorkApi.ORIGIN), (view, message, origin, mainFrame, reply) -> {
                if (!mainFrame || !WorkApi.ORIGIN.equals(origin.toString()) || !"open".equals(message.getData()) || workOpen || isFinishing()) return;
                workOpen = true; workplace.launch(new Intent(this, WorkActivity.class));
            });
        }
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (getBridge() != null && getBridge().getWebView().canGoBack()) {
                    getBridge().getWebView().goBack();
                } else {
                    moveTaskToBack(true);
                }
            }
        });
    }
}
