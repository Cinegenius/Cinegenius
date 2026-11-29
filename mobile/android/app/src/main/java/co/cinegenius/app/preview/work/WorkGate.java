package co.cinegenius.app.preview.work;

/** Foreground authorization, never reconstructed from saved UI state. */
public final class WorkGate {
    public static final class Lease {
        public final long epoch;
        public final String account;
        Lease(long epoch, String account) { this.epoch = epoch; this.account = account; }
    }
    private long epoch;
    private boolean foreground;
    private String account;
    private long verifiedAt;
    public synchronized long resume() { foreground = true; account = null; return ++epoch; }
    public synchronized void pause() { foreground = false; account = null; ++epoch; }
    public synchronized long generation() { return epoch; }
    public synchronized Lease authorize(long generation, String id, long now) {
        if (!foreground || generation != epoch || id == null || !id.matches("user_[A-Za-z0-9]{1,180}")) return null;
        if (account != null && !account.equals(id)) ++epoch;
        account = id; verifiedAt = now; return new Lease(epoch, account);
    }
    public synchronized Lease current(long now) {
        return foreground && account != null && now >= verifiedAt && now - verifiedAt < 60_000
            ? new Lease(epoch, account) : null;
    }
    public synchronized boolean accepts(Lease lease) {
        return lease != null && foreground && lease.epoch == epoch && lease.account.equals(account);
    }
    public synchronized boolean isForeground(long generation) { return foreground && generation == epoch; }
    public synchronized void commit(Lease lease, Runnable write) {
        if (!accepts(lease)) throw new IllegalStateException("session_changed");
        // Only the prepared file rename is done under this lock, never encryption or network I/O.
        write.run();
    }
}
