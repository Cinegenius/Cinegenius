package co.cinegenius.app.preview.work;

import org.junit.Test;
import static org.junit.Assert.*;

public class WorkGateTest {
    @Test public void initialAndRestoredStateCannotAuthorize() {
        WorkGate gate = new WorkGate(); assertNull(gate.current(0));
        assertNull(gate.authorize(0, "user_test", 0));
        long generation = gate.resume(); assertNull(gate.current(0));
        assertNull(gate.authorize(generation, "../user_test", 0));
    }
    @Test public void resumeRejectsEveryPreviousCallbackIncludingSameAccount() {
        WorkGate gate = new WorkGate(); long first = gate.resume();
        WorkGate.Lease old = gate.authorize(first, "user_test", 100);
        assertTrue(gate.accepts(old)); gate.pause(); assertFalse(gate.accepts(old));
        long second = gate.resume(); assertNull(gate.authorize(first, "user_test", 200));
        WorkGate.Lease current = gate.authorize(second, "user_test", 200);
        assertFalse(gate.accepts(old)); assertTrue(gate.accepts(current));
    }
    @Test public void switchedAccountCannotUseOldLease() {
        WorkGate gate = new WorkGate(); long first = gate.resume();
        WorkGate.Lease a = gate.authorize(first, "user_a", 100);
        WorkGate.Lease b = gate.authorize(first, "user_b", 200);
        assertFalse(gate.accepts(a)); assertTrue(gate.accepts(b));
        assertNull(gate.authorize(first, "user_a", 300));
        gate.authorize(gate.generation(), "user_a", 400);
        assertFalse(gate.accepts(a)); assertFalse(gate.accepts(b));
    }
    @Test public void cachedAuthorizationExpiresAndClockCannotGoBack() {
        WorkGate gate = new WorkGate(); gate.authorize(gate.resume(), "user_a", 100);
        assertNotNull(gate.current(60_099)); assertNull(gate.current(60_100)); assertNull(gate.current(99));
    }
    @Test public void interruptedCommitCannotPublishPreparedData() {
        WorkGate gate = new WorkGate(); WorkGate.Lease lease = gate.authorize(gate.resume(), "user_a", 0);
        gate.pause(); boolean[] written = {false};
        assertThrows(IllegalStateException.class, () -> gate.commit(lease, () -> written[0] = true)); assertFalse(written[0]);
    }
}
