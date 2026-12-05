package com.pulsemessenger.chat;

import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

public class PulseWebUpdateManagerTest {
    @Test
    public void disablesUpdatesForE2eeQaEvenWithConfiguredKey() {
        assertFalse(PulseWebUpdateManager.isUpdateAllowed(true, false, false, "public-key"));
    }

    @Test
    public void disablesUpdatesForInternalPlayTests() {
        assertFalse(PulseWebUpdateManager.isUpdateAllowed(false, true, false, "public-key"));
    }

    @Test
    public void disablesUpdatesForE2eeGeneralRelease() {
        assertFalse(PulseWebUpdateManager.isUpdateAllowed(false, false, true, "public-key"));
    }

    @Test
    public void enablesUpdatesOnlyForNormalBuildsWithConfiguredKey() {
        assertFalse(PulseWebUpdateManager.isUpdateAllowed(false, false, false, null));
        assertFalse(PulseWebUpdateManager.isUpdateAllowed(false, false, false, "  "));
        assertTrue(PulseWebUpdateManager.isUpdateAllowed(false, false, false, "public-key"));
    }
}
