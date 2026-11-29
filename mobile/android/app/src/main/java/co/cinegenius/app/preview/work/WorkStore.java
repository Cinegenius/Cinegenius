package co.cinegenius.app.preview.work;

import android.content.Context;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.AtomicFile;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.util.UUID;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import org.json.JSONArray;
import org.json.JSONObject;

/** Android-local v1, deliberately not an iPhone archive writer or a cloud replica. */
public final class WorkStore {
    public static final int FILE_LIMIT = 12 * 1024 * 1024;
    private final File directory;
    private final String binding;
    private final SecretKey key;
    private final WorkGate gate;
    private final WorkGate.Lease lease;
    // Storage adapter seam: tests exercise the real repository/encryption/AtomicFile code with a JVM key.
    WorkStore(File directory, String binding, SecretKey key, WorkGate gate, WorkGate.Lease lease) {
        this.directory = directory; this.binding = binding; this.key = key; this.gate = gate; this.lease = lease;
    }
    public WorkStore(Context context, WorkGate gate, WorkGate.Lease lease) throws Exception {
        this.gate = gate; this.lease = lease;
        binding = WorkCrypto.hash(lease.account.getBytes(StandardCharsets.UTF_8));
        directory = new File(context.getFilesDir(), "android-work-v1/" + binding);
        if (!directory.isDirectory() && !directory.mkdirs()) throw new WorkApi.Failure("storage_error");
        KeyStore keys = KeyStore.getInstance("AndroidKeyStore"); keys.load(null);
        String alias = "cinegenius.work.v1." + binding;
        if (!keys.containsAlias(alias)) {
            // Missing key for existing data is an error, never a reason to recreate/reset the archive.
            String[] existing = directory.list();
            if (existing != null && existing.length > 0) throw new WorkApi.Failure("storage_error");
            KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
            generator.init(new KeyGenParameterSpec.Builder(alias, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setKeySize(256).setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());
            generator.generateKey();
        }
        key = (SecretKey) keys.getKey(alias, null);
    }
    private void active() throws WorkApi.Failure { if (!gate.accepts(lease)) throw new WorkApi.Failure("session_changed"); }
    private AtomicFile file(String name) { return new AtomicFile(new File(directory, name + ".bin")); }
    private byte[] read(String name) throws Exception {
        active();
        try (FileInputStream input = file(name).openRead()) {
            byte[] data = WorkCrypto.decrypt(key, binding + "/" + name, WorkApi.readBounded(input, 25 * 1024 * 1024));
            active(); return data;
        }
    }
    private void write(String name, byte[] data) throws Exception {
        active(); if (data.length > 24 * 1024 * 1024) throw new WorkApi.Failure("too_large");
        byte[] encrypted = WorkCrypto.encrypt(key, binding + "/" + name, data);
        AtomicFile target = file(name); FileOutputStream output = null;
        try {
            active(); output = target.startWrite(); output.write(encrypted); output.getFD().sync();
            FileOutputStream prepared = output;
            gate.commit(lease, () -> target.finishWrite(prepared)); output = null;
        } finally { if (output != null) target.failWrite(output); }
    }
    private JSONObject readJSON(String name) throws Exception { return new JSONObject(new String(read(name), StandardCharsets.UTF_8)); }
    private void writeJSON(String name, JSONObject value) throws Exception { write(name, value.toString().getBytes(StandardCharsets.UTF_8)); }
    public JSONObject state() throws Exception {
        active(); AtomicFile manifest = file("manifest");
        if (!manifest.getBaseFile().exists() && !new File(manifest.getBaseFile() + ".bak").exists())
            return new JSONObject().put("schemaVersion", 1).put("revision", 0).put("projects", new JSONArray());
        JSONObject value = readJSON("manifest");
        if (value.getInt("schemaVersion") != 1 || value.optJSONArray("projects") == null) throw new WorkApi.Failure("storage_error");
        return value;
    }
    private void save(JSONObject state) throws Exception {
        state.put("revision", state.getLong("revision") + 1); writeJSON("manifest", state);
    }
    public static String id(String value) throws WorkApi.Failure {
        if (value == null || !value.matches("[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}")) throw new WorkApi.Failure("invalid_request");
        return value;
    }
    private static String text(JSONObject args, String key, int min, int max) throws Exception {
        Object value = args.get(key);
        if (!(value instanceof String) || ((String) value).length() < min || ((String) value).length() > max || ((String) value).contains("\0")) throw new WorkApi.Failure("invalid_request");
        return (String) value;
    }
    private JSONObject project(JSONObject state, String projectID) throws Exception {
        id(projectID); JSONArray projects = state.getJSONArray("projects");
        for (int i = 0; i < projects.length(); i++) if (projects.getJSONObject(i).getString("id").equals(projectID)) return projects.getJSONObject(i);
        throw new WorkApi.Failure("not_found");
    }
    private JSONObject document(JSONObject state, String projectID, String documentID) throws Exception {
        id(documentID); JSONArray files = project(state, projectID).getJSONArray("documents");
        for (int i = 0; i < files.length(); i++) if (files.getJSONObject(i).getString("id").equals(documentID)) return files.getJSONObject(i);
        throw new WorkApi.Failure("not_found");
    }
    public JSONObject create(JSONObject args) throws Exception {
        String title = text(args, "title", 1, 120).trim(); if (title.isEmpty()) throw new WorkApi.Failure("invalid_request");
        JSONObject state = state(); JSONArray projects = state.getJSONArray("projects");
        String creationID = args.has("creationID") ? id(args.getString("creationID")) : UUID.randomUUID().toString();
        for (int i = 0; i < projects.length(); i++) {
            JSONObject existing = projects.getJSONObject(i);
            if (!creationID.equals(existing.getString("id"))) continue;
            if (!title.equals(existing.getString("title"))) throw new WorkApi.Failure("conflict");
            return new JSONObject().put("state", state).put("projectID", creationID);
        }
        if (projects.length() >= 200) throw new WorkApi.Failure("too_large");
        long now = System.currentTimeMillis();
        JSONObject project = new JSONObject().put("id", creationID).put("title", title)
            .put("notes", "").put("archived", false).put("createdAt", now).put("updatedAt", now).put("documents", new JSONArray());
        projects.put(project); save(state); return new JSONObject().put("state", state).put("projectID", project.getString("id"));
    }
    public JSONObject update(JSONObject args) throws Exception {
        JSONObject state = state(), project = project(state, args.getString("projectID"));
        if (args.has("title")) { String title = text(args, "title", 1, 120).trim(); if (title.isEmpty()) throw new WorkApi.Failure("invalid_request"); project.put("title", title); }
        if (args.has("notes")) project.put("notes", text(args, "notes", 0, 50000));
        if (args.has("archived")) { if (!(args.get("archived") instanceof Boolean)) throw new WorkApi.Failure("invalid_request"); project.put("archived", args.getBoolean("archived")); }
        project.put("updatedAt", System.currentTimeMillis()); save(state); return state;
    }
    public JSONObject preferences(JSONObject args) throws Exception {
        JSONObject state = state();
        if (args.has("theme")) {
            String theme = args.getString("theme");
            if (!theme.equals("dark") && !theme.equals("light")) throw new WorkApi.Failure("invalid_request");
            state.put("theme", theme);
        }
        if (args.has("view")) {
            JSONObject view = args.getJSONObject("view");
            if (!java.util.Arrays.asList("home", "projects", "files", "dispos", "notes", "project", "document").contains(view.getString("type"))) throw new WorkApi.Failure("invalid_request");
            JSONObject safe = new JSONObject().put("type", view.getString("type"));
            if (view.has("projectID")) { project(state, view.getString("projectID")); safe.put("projectID", view.getString("projectID")); }
            if (view.has("documentID")) { document(state, view.getString("projectID"), view.getString("documentID")); safe.put("documentID", view.getString("documentID")); }
            state.put("view", safe);
        }
        save(state); return state;
    }
    public JSONObject importFile(String projectID, String name, String mime, byte[] bytes) throws Exception {
        if (bytes.length == 0 || bytes.length > FILE_LIMIT) throw new WorkApi.Failure("too_large");
        JSONObject state = state(), project = project(state, projectID); JSONArray files = project.getJSONArray("documents");
        if (project.getBoolean("archived")) throw new WorkApi.Failure("conflict");
        String hash = WorkCrypto.hash(bytes);
        for (int i = 0; i < files.length(); i++) if (hash.equals(files.getJSONObject(i).getString("sha256")))
            return new JSONObject().put("state", state).put("documentID", files.getJSONObject(i).getString("id"));
        if (files.length() >= 100) throw new WorkApi.Failure("too_large");
        String documentID = UUID.randomUUID().toString();
        JSONObject metadata = new JSONObject().put("id", documentID).put("title", name).put("mime", mime)
            .put("sha256", hash).put("size", bytes.length).put("createdAt", System.currentTimeMillis()).put("analyzed", false);
        // Original first, manifest last. A crash can leave an encrypted orphan, never a dangling published entry.
        write("original-" + documentID, bytes);
        writeJSON("document-" + documentID, new JSONObject().put("metadata", metadata));
        files.put(metadata); project.put("updatedAt", System.currentTimeMillis()); save(state);
        return new JSONObject().put("state", state).put("documentID", documentID);
    }
    public JSONObject open(String projectID, String documentID, boolean original) throws Exception {
        JSONObject metadata = document(state(), projectID, documentID), value = readJSON("document-" + id(documentID));
        if (!value.getJSONObject("metadata").getString("sha256").equals(metadata.getString("sha256"))) throw new WorkApi.Failure("storage_error");
        if (original) {
            byte[] bytes = read("original-" + documentID);
            if (!WorkCrypto.hash(bytes).equals(metadata.getString("sha256"))) throw new WorkApi.Failure("storage_error");
            value.put("base64", android.util.Base64.encodeToString(bytes, android.util.Base64.NO_WRAP));
        }
        return value;
    }
    public JSONObject savePages(JSONObject args) throws Exception {
        String projectID = args.getString("projectID"), documentID = args.getString("documentID");
        JSONObject document = open(projectID, documentID, false), metadata = document.getJSONObject("metadata");
        if (!metadata.getString("sha256").equals(args.getString("sha256"))) throw new WorkApi.Failure("conflict");
        JSONArray pages = args.getJSONArray("pages");
        if (pages.length() < 1 || pages.length() > 100) throw new WorkApi.Failure("too_large");
        int total = 0; boolean nonempty = false;
        for (int i = 0; i < pages.length(); i++) {
            JSONObject page = pages.getJSONObject(i); String content = text(page, "text", 0, 100000);
            if (page.length() != 2 || page.getInt("number") != i + 1) throw new WorkApi.Failure("invalid_request");
            total += content.length(); nonempty |= !content.trim().isEmpty();
        }
        if (total > 250000) throw new WorkApi.Failure("too_large");
        if (!nonempty) throw new WorkApi.Failure("no_text");
        // Once extracted, evidence offsets remain immutable for this original. Never replace them under an analysis.
        if (document.has("pages") && !document.getJSONArray("pages").toString().equals(pages.toString())) throw new WorkApi.Failure("conflict");
        document.put("pages", pages); writeJSON("document-" + documentID, document); return document;
    }
    public JSONObject analysisRequest(JSONObject args) throws Exception {
        JSONObject document = open(args.getString("projectID"), args.getString("documentID"), false);
        JSONObject meta = document.getJSONObject("metadata");
        String locale = args.getString("locale");
        if (!java.util.Arrays.asList("de", "en", "es", "it", "cs", "hu", "nl", "nl-BE", "sv").contains(locale)) throw new WorkApi.Failure("unsupported_locale");
        if (!document.has("pages")) throw new WorkApi.Failure("no_text");
        return new JSONObject().put("schemaVersion", 1).put("locale", locale).put("document", new JSONObject()
            .put("id", meta.getString("id")).put("title", meta.getString("title")).put("sha256", meta.getString("sha256")).put("pages", document.getJSONArray("pages")));
    }
    public JSONObject saveAnalysis(JSONObject args, JSONObject result, JSONObject request) throws Exception {
        String projectID = args.getString("projectID"), documentID = args.getString("documentID");
        JSONObject document = open(projectID, documentID, false), meta = document.getJSONObject("metadata");
        if (result.getInt("schemaVersion") != 1 || !documentID.equals(result.getString("documentID")) ||
            !meta.getString("sha256").equals(result.getString("sourceSHA256")) || result.optJSONArray("days") == null ||
            !document.getJSONArray("pages").toString().equals(request.getJSONObject("document").getJSONArray("pages").toString())) throw new WorkApi.Failure("invalid_result");
        document.put("analysis", result); writeJSON("document-" + documentID, document);
        JSONObject state = state(); document(state, projectID, documentID).put("analyzed", true); save(state);
        return new JSONObject().put("document", document).put("state", state);
    }
}
