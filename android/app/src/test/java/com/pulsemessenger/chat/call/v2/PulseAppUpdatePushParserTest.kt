package com.pulsemessenger.chat.call.v2

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class PulseAppUpdatePushParserTest {
    @Test
    fun `accepts a complete app update push`() {
        assertEquals(
            PulseAppUpdatePush(latestVersionCode = 114, versionName = "1.0.58"),
            PulseAppUpdatePushParser.parse(
                mapOf(
                    "type" to "pulse_app_update",
                    "latestVersionCode" to "114",
                    "versionName" to " 1.0.58 ",
                ),
            ),
        )
    }

    @Test
    fun `rejects malformed update pushes`() {
        assertNull(PulseAppUpdatePushParser.parse(mapOf("type" to "pulse_app_update")))
        assertNull(PulseAppUpdatePushParser.parse(mapOf(
            "type" to "pulse_app_update",
            "latestVersionCode" to "0",
            "versionName" to "1.0.58",
        )))
        assertNull(PulseAppUpdatePushParser.parse(mapOf(
            "type" to "other",
            "latestVersionCode" to "114",
            "versionName" to "1.0.58",
        )))
    }
}
