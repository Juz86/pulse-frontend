package com.pulsemessenger.chat.call.v2

data class PulseAnnouncementPush(
    val announcementId: String,
    val title: String,
    val body: String,
)

object PulseAnnouncementPushParser {
    private const val TYPE = "pulse_announcement"

    fun parse(data: Map<String, String>): PulseAnnouncementPush? {
        if (data["type"] != TYPE || data["open"] != "pulse_system_chat") return null
        val announcementId = data["announcementId"]?.trim()?.takeIf(::isSafeIdentifier)
            ?: return null
        val title = normalizeText(data["title"], 120) ?: return null
        val body = normalizeText(data["body"], 500) ?: return null
        return PulseAnnouncementPush(announcementId, title, body)
    }

    private fun normalizeText(value: String?, maxLength: Int): String? = value
        ?.replace(Regex("[\\p{Cc}\\p{Cf}]+"), " ")
        ?.trim()
        ?.take(maxLength)
        ?.takeIf(String::isNotEmpty)

    private fun isSafeIdentifier(value: String): Boolean =
        value.length in 1..256 && value.all { it.isLetterOrDigit() || it == '-' || it == '_' }
}
