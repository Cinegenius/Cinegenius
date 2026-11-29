package co.cinegenius.app.preview.work;

import java.io.File;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Before;
import org.junit.Rule;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.junit.rules.TemporaryFolder;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.annotation.Config;
import static org.junit.Assert.*;

@RunWith(RobolectricTestRunner.class) @Config(sdk = 28, manifest = Config.NONE)
public class WorkStoreTest {
    @Rule public TemporaryFolder temporary = new TemporaryFolder();
    private WorkStore store; private WorkGate gate; private WorkGate.Lease lease; private File folder; private SecretKey key;
    @Before public void setup() throws Exception {
        folder = temporary.newFolder(); key = KeyGenerator.getInstance("AES").generateKey(); gate = new WorkGate(); lease = gate.authorize(gate.resume(), "user_test", 0);
        store = new WorkStore(folder, "account-a", key, gate, lease);
    }
    private JSONObject args(String title) throws Exception { return new JSONObject().put("title", title); }
    private String create() throws Exception { return store.create(args("Synthetic production")).getString("projectID"); }
    @Test public void encryptedProjectSurvivesReopenAndArchiveRoundTrip() throws Exception {
        String id = create(); store.update(new JSONObject().put("projectID", id).put("notes", "Private notes").put("archived", true));
        WorkStore reopened = new WorkStore(folder, "account-a", key, gate, lease);
        JSONObject project = reopened.state().getJSONArray("projects").getJSONObject(0);
        assertEquals("Private notes", project.getString("notes")); assertTrue(project.getBoolean("archived"));
        assertFalse(new String(Files.readAllBytes(new File(folder, "manifest.bin").toPath()), StandardCharsets.ISO_8859_1).contains("Private notes"));
        reopened.update(new JSONObject().put("projectID", id).put("archived", false));
        assertFalse(reopened.state().getJSONArray("projects").getJSONObject(0).getBoolean("archived"));
    }
    @Test public void creationRetryAfterLostReplyCannotDuplicateOrOverwriteProject() throws Exception {
        JSONObject input = args("Production").put("creationID", "00000000-0000-4000-8000-000000000001");
        String id = store.create(input).getString("projectID");
        assertEquals(id, store.create(input).getString("projectID"));
        assertEquals(1, store.state().getJSONArray("projects").length());
        input.put("title", "Changed after failure");
        assertThrows(WorkApi.Failure.class, () -> store.create(input));
        assertEquals("Production", store.state().getJSONArray("projects").getJSONObject(0).getString("title"));
    }
    @Test public void originalIsUnchangedAndDuplicateImportIsIdempotent() throws Exception {
        String id = create(); byte[] source = "Synthetic call sheet\n08:00".getBytes(StandardCharsets.UTF_8);
        String document = store.importFile(id, "sheet.txt", "text/plain", source).getString("documentID");
        assertEquals(document, store.importFile(id, "sheet.txt", "text/plain", source).getString("documentID"));
        JSONObject opened = store.open(id, document, true);
        assertArrayEquals(source, android.util.Base64.decode(opened.getString("base64"), android.util.Base64.DEFAULT));
        assertEquals(WorkCrypto.hash(source), opened.getJSONObject("metadata").getString("sha256"));
        assertEquals(1, store.state().getJSONArray("projects").getJSONObject(0).getJSONArray("documents").length());
    }
    @Test public void evidenceTextCannotBeReplacedAfterFirstExtraction() throws Exception {
        String id = create(); String document = store.importFile(id, "sheet.txt", "text/plain", "08:00".getBytes()).getString("documentID");
        JSONObject metadata = store.open(id, document, false).getJSONObject("metadata");
        JSONObject input = new JSONObject().put("projectID", id).put("documentID", document).put("sha256", metadata.getString("sha256"))
            .put("pages", new JSONArray().put(new JSONObject().put("number", 1).put("text", "08:00")));
        store.savePages(input); store.savePages(input);
        input.getJSONArray("pages").getJSONObject(0).put("text", "09:00");
        assertThrows(WorkApi.Failure.class, () -> store.savePages(input));
        assertEquals("08:00", store.open(id, document, false).getJSONArray("pages").getJSONObject(0).getString("text"));
    }
    @Test public void corruptArchiveIsNotSilentlyReplaced() throws Exception {
        create(); File manifest = new File(folder, "manifest.bin"); byte[] bytes = Files.readAllBytes(manifest.toPath()); bytes[20] ^= 1; Files.write(manifest.toPath(), bytes);
        assertThrows(Exception.class, () -> store.create(args("Must not overwrite")));
        assertArrayEquals(bytes, Files.readAllBytes(manifest.toPath()));
    }
    @Test public void pausedOrDifferentAccountCannotReadOrWrite() throws Exception {
        String id = create(); gate.pause();
        assertThrows(Exception.class, () -> store.update(new JSONObject().put("projectID", id).put("notes", "bad")));
        assertThrows(Exception.class, store::state);
        WorkGate.Lease another = gate.authorize(gate.resume(), "user_other", 0);
        WorkStore wrongBinding = new WorkStore(folder, "account-b", key, gate, another);
        assertThrows(Exception.class, wrongBinding::state);
    }
    @Test public void unsupportedLanguageAndPathTraversalAreRejected() throws Exception {
        String id = create(); String document = store.importFile(id, "sheet.txt", "text/plain", "08:00".getBytes()).getString("documentID");
        assertThrows(Exception.class, () -> store.open(id, "../manifest", true));
        assertThrows(Exception.class, () -> store.analysisRequest(new JSONObject().put("projectID", id).put("documentID", document).put("locale", "ja")));
    }
    @Test public void spoofedFileTypesAndInvalidUtf8AreRejected() throws Exception {
        assertThrows(Exception.class, () -> WorkActivity.detectType("<script>".getBytes(), "application/pdf"));
        assertThrows(Exception.class, () -> WorkActivity.detectType(new byte[]{(byte) 255, 0}, "text/plain"));
        assertEquals("application/pdf", WorkActivity.detectType("%PDF-1.7".getBytes(), "application/octet-stream"));
    }
}
