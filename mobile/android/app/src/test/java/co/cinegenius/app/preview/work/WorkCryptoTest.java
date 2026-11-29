package co.cinegenius.app.preview.work;

import java.nio.charset.StandardCharsets;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import org.junit.Test;
import static org.junit.Assert.*;

public class WorkCryptoTest {
    @Test public void ciphertextIsBoundToAccountAndFileAndAuthenticatesEveryByte() throws Exception {
        SecretKey key = KeyGenerator.getInstance("AES").generateKey();
        byte[] source = "Synthetic private project".getBytes(StandardCharsets.UTF_8);
        byte[] sealed = WorkCrypto.encrypt(key, "account-a/document-1", source);
        assertArrayEquals(source, WorkCrypto.decrypt(key, "account-a/document-1", sealed));
        assertThrows(Exception.class, () -> WorkCrypto.decrypt(key, "account-b/document-1", sealed));
        assertThrows(Exception.class, () -> WorkCrypto.decrypt(key, "account-a/document-2", sealed));
        sealed[sealed.length - 1] ^= 1;
        assertThrows(Exception.class, () -> WorkCrypto.decrypt(key, "account-a/document-1", sealed));
    }
    @Test public void repeatedSavesHaveDistinctNoncesAndStableOriginalHash() throws Exception {
        SecretKey key = KeyGenerator.getInstance("AES").generateKey(); byte[] bytes = "abc".getBytes(StandardCharsets.UTF_8);
        assertFalse(java.util.Arrays.equals(WorkCrypto.encrypt(key, "a/file", bytes), WorkCrypto.encrypt(key, "a/file", bytes)));
        assertEquals("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad", WorkCrypto.hash(bytes));
    }
}
