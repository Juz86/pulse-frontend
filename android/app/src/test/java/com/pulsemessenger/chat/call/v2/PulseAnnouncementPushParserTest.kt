package com.pulsemessenger.chat.call.v2

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class PulseAnnouncementPushParserTest {
    @Test
    fun `accepts a complete official announcement push`() {
        assertEquals(
            PulseAnnouncementPush("announcement-123", "Nieuwe functie", "Bekijk de nieuwe functie in Pulse."),
            PulseAnnouncementPushParser.parse(mapOf(
                "type" to "pulse_announcement",
                "open" to "pulse_system_chat",
                "announcementId" to "announcement-123",
                "title" to " Nieuwe functie ",
                "body" to " Bekijk de nieuwe functie in Pulse. ",
            )),
        )
    }

    @Test
    fun `rejects incomplete or unsafe announcement pushes`() {
        assertNull(PulseAnnouncementPushParser.parse(mapOf("type" to "pulse_announcement")))
        assertNull(PulseAnnouncementPushParser.parse(mapOf(
            "type" to "pulse_announcement", "open" to "pulse_system_chat",
            "announcementId" to "not/safe", "title" to "Titel", "body" to "Tekst",
        )))
    }
}
