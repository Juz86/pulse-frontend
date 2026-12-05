package com.pulsemessenger.chat.call.v2

data class PulseAppUpdatePush(
    val latestVersionCode: Int,
    val versionName: String,
)

object PulseAppUpdatePushParser {
    private const val TYPE = "pulse_app_update"

    fun parse(data: Map<String, String>): PulseAppUpdatePush? {
        if (data["type"] != TYPE) return null
        val latestVersionCode = data["latestVersionCode"]?.toIntOrNull()
            ?.takeIf { it > 0 }
            ?: return null
        val versionName = data["versionName"]
            ?.replace(Regex("[\\p{Cc}\\p{Cf}]+"), " ")
            ?.trim()
            ?.takeIf { it.isNotEmpty() && it.length <= 64 }
            ?: return null
        return PulseAppUpdatePush(latestVersionCode, versionName)
    }
}
