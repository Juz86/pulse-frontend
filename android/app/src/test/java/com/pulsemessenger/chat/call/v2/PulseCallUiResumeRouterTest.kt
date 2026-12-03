package com.pulsemessenger.chat.call.v2

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class PulseCallUiResumeRouterTest {

    @Test
    fun `minimized call suppresses the immediate restore once`() {
        PulseCallUiResumeRouter.suppressNextRestore("call-1")

        assertTrue(PulseCallUiResumeRouter.consumeMinimizedRestore("call-1"))
        assertFalse(PulseCallUiResumeRouter.consumeMinimizedRestore("call-1"))
        assertTrue(PulseCallUiResumeRouter.isMinimized("call-1"))
        PulseCallUiResumeRouter.clearMinimized("call-1")
        assertFalse(PulseCallUiResumeRouter.isMinimized("call-1"))
    }
    @Test
    fun `restores an active phone call`() {
        assertTrue(PulseCallUiResumeRouter.shouldRestore("call-1", PulseCallState.ACTIVE, false))
    }

    @Test
    fun `restores a reconnecting phone call`() {
        assertTrue(
            PulseCallUiResumeRouter.shouldRestore("call-1", PulseCallState.CONNECTING, false),
        )
    }

    @Test
    fun `does not restore terminal or missing calls`() {
        assertFalse(PulseCallUiResumeRouter.shouldRestore("call-1", PulseCallState.ENDED, false))
        assertFalse(PulseCallUiResumeRouter.shouldRestore(null, PulseCallState.ACTIVE, false))
    }

    @Test
    fun `leaves active tablet calls in the embedded panel`() {
        assertFalse(PulseCallUiResumeRouter.shouldRestore("call-1", PulseCallState.ACTIVE, true))
    }
}
