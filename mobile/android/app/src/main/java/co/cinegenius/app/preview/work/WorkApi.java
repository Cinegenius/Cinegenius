package co.cinegenius.app.preview.work;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import org.json.JSONObject;

/** Fixed first-party routes only. Session cookies stay native and are never persisted here. */
public final class WorkApi {
    public static final String ORIGIN = "https://www.cinegenius.co";
    private final Set<HttpURLConnection> calls = ConcurrentHashMap.newKeySet();
    public static final class Failure extends Exception {
        public final String code;
        public Failure(String code) { super(code); this.code = code; }
    }
    public void cancel() { for (HttpURLConnection call : calls) call.disconnect(); calls.clear(); }
    public JSONObject get(String path, String cookies) throws Exception { return request(path, cookies, null, null, () -> true); }
    public JSONObject analyze(String cookies, String account, JSONObject body, java.util.function.BooleanSupplier allowed) throws Exception {
        return request("/api/native/v1/genie/personal-dispo", cookies, account, body, allowed);
    }
    private JSONObject request(String path, String cookies, String account, JSONObject body, java.util.function.BooleanSupplier allowed) throws Exception {
        if (!java.util.Arrays.asList("/api/native/v1/session", "/api/native/v1/workspace-account", "/api/native/v1/genie/personal-dispo").contains(path)) throw new Failure("invalid_request");
        if (cookies == null || cookies.isEmpty()) throw new Failure("unauthorized");
        HttpURLConnection call = (HttpURLConnection) new URL(ORIGIN + path).openConnection();
        calls.add(call);
        try {
            if (!allowed.getAsBoolean()) throw new Failure("cancelled");
            call.setInstanceFollowRedirects(false); call.setUseCaches(false);
            call.setConnectTimeout(12_000); call.setReadTimeout(body == null ? 15_000 : 550_000);
            call.setRequestProperty("Accept", "application/json");
            call.setRequestProperty("Cookie", cookies);
            call.setRequestProperty("Origin", ORIGIN);
            call.setRequestProperty("Referer", ORIGIN + "/app/workspace");
            call.setRequestProperty("Cache-Control", "no-store");
            if (body != null) {
                byte[] bytes = body.toString().getBytes(StandardCharsets.UTF_8);
                if (bytes.length > 4 * 1024 * 1024) throw new Failure("too_large");
                call.setRequestMethod("POST"); call.setDoOutput(true);
                call.setRequestProperty("Content-Type", "application/json");
                call.setRequestProperty("X-CineGenius-Genie-Account", account);
                call.setRequestProperty("X-CineGenius-Genie-Contract", "personal-test.v1");
                call.setFixedLengthStreamingMode(bytes.length);
                if (!allowed.getAsBoolean()) throw new Failure("cancelled");
                try (java.io.OutputStream out = call.getOutputStream()) { out.write(bytes); }
            }
            int status = call.getResponseCode();
            if (!allowed.getAsBoolean()) throw new Failure("cancelled");
            if (status != 200) {
                // Keep diagnostics closed: do not forward HTML, server stacks or provider bodies.
                throw new Failure(status == 401 ? "unauthorized" : status == 403 ? "forbidden" :
                    status == 409 ? "conflict" : status == 429 ? "rate_limited" :
                    status == 413 ? "too_large" : status == 422 ? "no_source_structure" : "unavailable");
            }
            if (body != null && !account.equals(call.getHeaderField("X-CineGenius-Genie-Account"))) throw new Failure("session_changed");
            String type = call.getContentType();
            if (type == null || !type.toLowerCase(java.util.Locale.ROOT).contains("application/json")) throw new Failure("unavailable");
            try (InputStream input = call.getInputStream()) {
                return new JSONObject(new String(readBounded(input, body == null ? 256 * 1024 : 2 * 1024 * 1024), StandardCharsets.UTF_8));
            }
        } finally { calls.remove(call); call.disconnect(); }
    }
    public static byte[] readBounded(InputStream input, int max) throws Exception {
        if (input == null) throw new Failure("file_error");
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        byte[] buffer = new byte[16 * 1024]; int count;
        while ((count = input.read(buffer)) != -1) {
            if (output.size() + count > max) throw new Failure("too_large");
            output.write(buffer, 0, count);
        }
        return output.toByteArray();
    }
}
