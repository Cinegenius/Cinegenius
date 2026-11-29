package co.cinegenius.app.preview.work;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Arrays;
import javax.crypto.Cipher;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

public final class WorkCrypto {
    private WorkCrypto() {}
    public static String hash(byte[] bytes) throws Exception {
        byte[] digest = MessageDigest.getInstance("SHA-256").digest(bytes);
        StringBuilder result = new StringBuilder(64);
        for (byte b : digest) result.append(String.format(java.util.Locale.ROOT, "%02x", b & 255));
        return result.toString();
    }
    public static byte[] encrypt(SecretKey key, String binding, byte[] data) throws Exception {
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.ENCRYPT_MODE, key);
        cipher.updateAAD(binding.getBytes(StandardCharsets.UTF_8));
        byte[] encrypted = cipher.doFinal(data), iv = cipher.getIV();
        if (iv.length != 12) throw new IllegalStateException("storage_error");
        byte[] output = new byte[13 + encrypted.length]; output[0] = 1;
        System.arraycopy(iv, 0, output, 1, 12);
        System.arraycopy(encrypted, 0, output, 13, encrypted.length);
        return output;
    }
    public static byte[] decrypt(SecretKey key, String binding, byte[] data) throws Exception {
        if (data.length < 29 || data[0] != 1) throw new IllegalStateException("storage_error");
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(128, Arrays.copyOfRange(data, 1, 13)));
        cipher.updateAAD(binding.getBytes(StandardCharsets.UTF_8));
        return cipher.doFinal(data, 13, data.length - 13);
    }
}
