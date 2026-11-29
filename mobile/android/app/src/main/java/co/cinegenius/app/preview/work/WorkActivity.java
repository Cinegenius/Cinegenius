package co.cinegenius.app.preview.work;

import android.content.Intent;
import android.database.Cursor;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.os.SystemClock;
import android.provider.OpenableColumns;
import android.view.View;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.widget.FrameLayout;
import android.widget.TextView;
import androidx.activity.OnBackPressedCallback;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebViewAssetLoader;
import androidx.webkit.WebViewClientCompat;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.nio.ByteBuffer;
import java.nio.charset.CodingErrorAction;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONObject;

/** A retained, packaged Work surface. Only native adapters touch cookies, disk and the picker. */
public final class WorkActivity extends AppCompatActivity {
    private static final String LOCAL = "https://appassets.androidplatform.net";
    private static final String ENTRY = LOCAL + "/assets/public/work/index.html";
    private final WorkGate gate = new WorkGate();
    private final WorkApi api = new WorkApi(), analysisApi = new WorkApi();
    private final ExecutorService io = Executors.newSingleThreadExecutor(), analysis = Executors.newSingleThreadExecutor();
    private WebView web;
    private TextView cover;
    private boolean ready, destroyed;
    private String locale = "en";
    private volatile String analysisID;
    private String pickProject, pickAccount, pickRequest;
    private JavaScriptReplyProxy pickReply;
    private Uri picked;
    private final Runnable loadingWatchdog = () -> {
        if (destroyed || cover.getVisibility() != View.VISIBLE || !gate.isForeground(gate.generation())) return;
        try {
            String language = locale.matches("[a-zA-Z-]{2,10}") ? locale : "en";
            JSONObject copy;
            try (InputStream input = getAssets().open("public/work/locales/" + language + ".json")) {
                copy = new JSONObject(new String(WorkApi.readBounded(input, 64 * 1024), StandardCharsets.UTF_8));
            }
            cover.setText(copy.getString("sessionError") + "\n\n" + copy.getString("retry"));
            cover.setContentDescription(cover.getText()); cover.setPadding(24, 24, 24, 24);
            cover.setOnClickListener(view -> web.evaluateJavascript("typeof window.workResume === 'function' ? window.workResume() : location.reload()", null));
        } catch (Exception ignored) { /* Android Back remains available even if local assets fail. */ }
    };
    private final ActivityResultLauncher<String[]> picker = registerForActivityResult(new ActivityResultContracts.OpenDocument(), uri -> {
        picked = uri;
        // Android delivers the result before onResume; the fresh bootstrap owns continuation.
        if (uri == null) finishPicker(null, "cancelled");
    });

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);
        FrameLayout root = new FrameLayout(this); root.setBackgroundColor(Color.rgb(16, 23, 29));
        web = new WebView(this); web.setBackgroundColor(Color.rgb(16, 23, 29));
        root.addView(web, new FrameLayout.LayoutParams(-1, -1));
        cover = new TextView(this); cover.setText("CineGenius"); cover.setTextColor(0xFFC7F22F);
        cover.setTextSize(24); cover.setGravity(android.view.Gravity.CENTER); cover.setBackgroundColor(Color.rgb(16, 23, 29));
        root.addView(cover, new FrameLayout.LayoutParams(-1, -1)); setContentView(root);
        ViewCompat.setOnApplyWindowInsetsListener(root, (view, insets) -> {
            Insets edges = insets.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout() | WindowInsetsCompat.Type.ime());
            view.setPadding(edges.left, edges.top, edges.right, edges.bottom); return insets;
        });
        WebSettings settings = web.getSettings(); settings.setJavaScriptEnabled(true);
        settings.setAllowFileAccess(false); settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setJavaScriptCanOpenWindowsAutomatically(false); settings.setSupportMultipleWindows(false);
        settings.setMediaPlaybackRequiresUserGesture(true); settings.setDomStorageEnabled(false);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, false);
        WebViewAssetLoader assets = new WebViewAssetLoader.Builder().addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this)).build();
        web.setWebViewClient(new WebViewClientCompat() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if ("https".equals(uri.getScheme()) && "appassets.androidplatform.net".equals(uri.getHost()) && uri.getPath().startsWith("/assets/public/")) {
                    WebResourceResponse resource = assets.shouldInterceptRequest(uri); if (resource != null) return resource;
                }
                return new WebResourceResponse("text/plain", "UTF-8", 403, "Blocked", Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) { return true; }
            @Override public void onPageFinished(WebView view, String url) {
                if (!ENTRY.equals(url)) return;
                ready = true;
                if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
                    view.evaluateJavascript("window.workUnsupported?.()", null); cover.setVisibility(View.GONE);
                }
            }
        });
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            WebViewCompat.addWebMessageListener(web, "CineGeniusWork", Collections.singleton(LOCAL), (view, message, origin, mainFrame, reply) -> {
                if (!mainFrame || !LOCAL.equals(origin.toString()) || !ENTRY.equals(view.getUrl())) return;
                try {
                    String raw = message.getData(); if (raw == null || raw.length() > 4 * 1024 * 1024) return;
                    JSONObject call = new JSONObject(raw); String id = WorkStore.id(call.getString("id"));
                    String method = call.getString("method"); JSONObject args = call.optJSONObject("args");
                    if (args == null) args = new JSONObject();
                    handle(id, method, args, call.optString("account", ""), reply);
                } catch (Exception ignored) { /* No untrusted payloads or personal data in logs. */ }
            });
        }
        web.loadUrl(ENTRY);
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override public void handleOnBackPressed() {
                if (ready) web.evaluateJavascript("(()=>{if(typeof window.workBack==='function'){window.workBack();return true;}return false;})()", result -> { if (!"true".equals(result) && !isFinishing()) finish(); }); else finish();
            }
        });
    }
    @Override protected void onResume() {
        super.onResume(); gate.resume();
        cover.setText("CineGenius"); cover.setOnClickListener(null); cover.removeCallbacks(loadingWatchdog); cover.postDelayed(loadingWatchdog, 45_000);
        if (web != null) { web.onResume(); if (ready) web.evaluateJavascript("window.workResume?.()", null); }
    }
    @Override protected void onPause() {
        cover.setVisibility(View.VISIBLE); gate.pause(); api.cancel(); analysisApi.cancel(); analysisID = null;
        cover.removeCallbacks(loadingWatchdog);
        if (ready) web.evaluateJavascript("window.workLock?.()", null);
        web.onPause(); super.onPause();
    }
    @Override protected void onDestroy() {
        destroyed = true; gate.pause(); api.cancel(); analysisApi.cancel(); io.shutdownNow(); analysis.shutdownNow();
        web.destroy(); super.onDestroy();
    }
    private WorkGate.Lease authorize(long epoch, boolean fresh) throws Exception {
        if (!gate.isForeground(epoch)) throw new WorkApi.Failure("session_changed");
        WorkGate.Lease lease = fresh ? null : gate.current(SystemClock.elapsedRealtime());
        if (lease != null) return lease;
        String cookies = CookieManager.getInstance().getCookie(WorkApi.ORIGIN);
        JSONObject session = api.get("/api/native/v1/session", cookies);
        JSONObject account = api.get("/api/native/v1/workspace-account", cookies);
        String user = session.getString("userId");
        if (!user.equals(account.getString("accountID"))) throw new WorkApi.Failure("session_changed");
        lease = gate.authorize(epoch, user, SystemClock.elapsedRealtime());
        if (lease == null) throw new WorkApi.Failure("session_changed");
        locale = session.optString("locale", "en"); return lease;
    }
    private WorkStore store(WorkGate.Lease lease) throws Exception { return new WorkStore(this, gate, lease); }
    private void handle(String id, String method, JSONObject args, String expectedAccount, JavaScriptReplyProxy reply) throws Exception {
        long epoch = gate.generation();
        if (method.equals("painted")) { if (gate.isForeground(epoch)) { cover.setVisibility(View.GONE); cover.removeCallbacks(loadingWatchdog); } return; }
        if (method.equals("leave")) {
            String destination = args.optString("destination", "back");
            if (!java.util.Arrays.asList("back", "shots", "news", "smart", "projects", "profile", "messages", "search").contains(destination)) return;
            setResult(RESULT_OK, new Intent().putExtra("destination", destination)); finish(); return;
        }
        if (method.equals("cancelAnalysis")) { analysisID = null; analysisApi.cancel(); respond(reply, id, new JSONObject(), null, null); return; }
        io.execute(() -> {
            WorkGate.Lease lease = null;
            try {
                lease = authorize(epoch, method.equals("bootstrap") || method.equals("analyze"));
                if (!method.equals("bootstrap") && !lease.account.equals(expectedAccount)) throw new WorkApi.Failure("session_changed");
                WorkStore vault = store(lease);
                JSONObject value;
                switch (method) {
                    case "bootstrap":
                        resumePicker(lease);
                        value = new JSONObject().put("account", lease.account).put("locale", locale).put("state", vault.state());
                        break;
                    case "state": value = vault.state(); break;
                    case "createProject": value = vault.create(args); break;
                    case "updateProject": value = vault.update(args); break;
                    case "preferences": value = vault.preferences(args); break;
                    case "openDocument": value = vault.open(args.getString("projectID"), args.getString("documentID"), true); break;
                    case "savePages": value = vault.savePages(args); break;
                    case "import":
                        String projectID = WorkStore.id(args.getString("projectID"));
                        WorkGate.Lease selected = lease;
                        runOnUiThread(() -> {
                            if (!gate.accepts(selected)) { respond(reply, id, null, "session_changed", null); return; }
                            if (pickReply != null) { respond(reply, id, null, "conflict", null); return; }
                            pickProject = projectID; pickAccount = selected.account; pickReply = reply; pickRequest = id;
                            picker.launch(new String[]{"application/pdf", "text/plain", "image/png", "image/jpeg"});
                        }); return;
                    case "analyze": startAnalysis(id, args, reply, lease, vault.analysisRequest(args)); return;
                    default: throw new WorkApi.Failure("invalid_request");
                }
                respond(reply, id, value, null, lease);
            } catch (Exception failure) { respond(reply, id, null, code(failure), null); }
        });
    }
    private void startAnalysis(String id, JSONObject args, JavaScriptReplyProxy reply, WorkGate.Lease lease, JSONObject request) {
        if (analysisID != null) { respond(reply, id, null, "conflict", null); return; }
        analysisID = id;
        analysis.execute(() -> {
            try {
                if (!gate.accepts(lease) || !id.equals(analysisID)) throw new WorkApi.Failure("session_changed");
                JSONObject result = analysisApi.analyze(CookieManager.getInstance().getCookie(WorkApi.ORIGIN), lease.account, request, () -> gate.accepts(lease) && id.equals(analysisID));
                io.execute(() -> {
                    try {
                        WorkGate.Lease fresh = authorize(lease.epoch, true);
                        if (!fresh.account.equals(lease.account) || !id.equals(analysisID)) throw new WorkApi.Failure("session_changed");
                        respond(reply, id, store(fresh).saveAnalysis(args, result, request), null, fresh);
                    } catch (Exception failure) { respond(reply, id, null, code(failure), null); }
                    finally { if (id.equals(analysisID)) analysisID = null; }
                });
            } catch (Exception failure) { if (id.equals(analysisID)) analysisID = null; respond(reply, id, null, code(failure), null); }
        });
    }
    private void resumePicker(WorkGate.Lease lease) throws Exception {
        if (pickReply == null || picked == null) return;
        if (!lease.account.equals(pickAccount)) { finishPicker(null, "session_changed"); return; }
        Uri uri = picked; picked = null;
        try {
            String name = "document";
            try (Cursor cursor = getContentResolver().query(uri, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
                if (cursor != null && cursor.moveToFirst()) name = cursor.getString(0);
            }
            if (name == null) name = "document";
            name = name.replaceAll("[\\p{Cntrl}/\\\\]", "_").trim(); if (name.isEmpty()) name = "document";
            if (name.length() > 200) name = name.substring(0, 200);
            byte[] bytes;
            try (InputStream input = getContentResolver().openInputStream(uri)) { bytes = WorkApi.readBounded(input, WorkStore.FILE_LIMIT); }
            String mime = detectType(bytes, getContentResolver().getType(uri));
            finishPicker(store(lease).importFile(pickProject, name, mime, bytes), null);
        } catch (Exception failure) { finishPicker(null, code(failure)); }
    }
    static String detectType(byte[] bytes, String reported) throws Exception {
        if (bytes.length >= 5 && new String(bytes, 0, 5, StandardCharsets.US_ASCII).equals("%PDF-")) return "application/pdf";
        if (bytes.length >= 8 && bytes[0] == (byte) 137 && bytes[1] == 80 && bytes[2] == 78 && bytes[3] == 71 && bytes[4] == 13 && bytes[5] == 10 && bytes[6] == 26 && bytes[7] == 10) return "image/png";
        if (bytes.length >= 3 && bytes[0] == (byte) 255 && bytes[1] == (byte) 216 && bytes[2] == (byte) 255) return "image/jpeg";
        if ("text/plain".equals(reported)) {
            String text = StandardCharsets.UTF_8.newDecoder().onMalformedInput(CodingErrorAction.REPORT).onUnmappableCharacter(CodingErrorAction.REPORT).decode(ByteBuffer.wrap(bytes)).toString();
            if (!text.contains("\0")) return "text/plain";
        }
        throw new WorkApi.Failure("file_error");
    }
    private void finishPicker(JSONObject value, String error) {
        JavaScriptReplyProxy reply = pickReply; String request = pickRequest;
        pickReply = null; picked = null; pickProject = pickAccount = pickRequest = null;
        WorkGate.Lease active = gate.current(SystemClock.elapsedRealtime());
        if (error == null && active == null) error = "session_changed";
        if (reply != null) respond(reply, request, value, error, active);
    }
    private String code(Exception failure) { return failure instanceof WorkApi.Failure ? ((WorkApi.Failure) failure).code : "unavailable"; }
    private void respond(JavaScriptReplyProxy reply, String id, JSONObject value, String error, WorkGate.Lease lease) {
        final String encoded;
        try {
            JSONObject response = new JSONObject().put("id", id);
            if (error != null) response.put("error", error); else response.put("value", value == null ? new JSONObject() : value);
            encoded = response.toString(); // Large originals are serialized on the I/O executor, not the UI thread.
        } catch (Exception ignored) { return; }
        runOnUiThread(() -> {
            if (destroyed) return;
            try {
                if (value != null && lease != null && !gate.accepts(lease)) reply.postMessage(new JSONObject().put("id", id).put("error", "session_changed").toString());
                else reply.postMessage(encoded);
            } catch (Exception ignored) { /* Closed diagnostics only; never log bridge payloads. */ }
        });
    }
}
