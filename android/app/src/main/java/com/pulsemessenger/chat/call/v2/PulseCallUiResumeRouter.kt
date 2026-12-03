package com.pulsemessenger.chat.call.v2

import android.os.Build
import com.pulsemessenger.chat.MainActivity

/** Restores the native call surface when the launcher reopens Pulse during a call. */
object PulseCallUiResumeRouter {
    private var minimizedSessionId: String? = null
    private var minimizedRestoreConsumed = false

    /**
     * A minimized full-screen call returns to MainActivity. Suppress only that
     * immediate resume so the user can continue in Pulse without reopening it.
     */
    @JvmStatic
    @Synchronized
    fun suppressNextRestore(sessionId: String) {
        minimizedSessionId = sessionId.takeIf(String::isNotBlank)
        minimizedRestoreConsumed = false
    }

    @JvmStatic
    fun restoreActiveCall(activity: MainActivity): Boolean {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return false
        val snapshot = PulseCallCoordinator.instance.state.value
        if (consumeMinimizedRestore(snapshot.sessionId)) return false
        if (!shouldRestore(snapshot, activity.resources.configuration)) return false
        activity.startActivity(
            PulseCallActivity.intent(
                context = activity,
                callId = snapshot.sessionId.orEmpty(),
                peerUid = snapshot.peerUid.orEmpty(),
                displayName = snapshot.displayName.orEmpty(),
                photoUrl = snapshot.photoUrl,
                direction = snapshot.direction ?: PulseCallDirection.OUTGOING,
                mediaType = snapshot.mediaType ?: PulseCallMediaType.AUDIO,
            ),
        )
        return true
    }

    @Synchronized
    internal fun consumeMinimizedRestore(sessionId: String?): Boolean {
        if (sessionId.isNullOrBlank() || minimizedSessionId != sessionId || minimizedRestoreConsumed) {
            return false
        }
        minimizedRestoreConsumed = true
        return true
    }

    @JvmStatic
    @Synchronized
    fun isMinimized(sessionId: String?): Boolean =
        !sessionId.isNullOrBlank() && minimizedSessionId == sessionId

    @JvmStatic
    @Synchronized
    fun clearMinimized(sessionId: String?) {
        if (sessionId != null && minimizedSessionId == sessionId) {
            minimizedSessionId = null
            minimizedRestoreConsumed = false
        }
    }

    internal fun shouldRestore(
        snapshot: PulseCallSnapshot,
        configuration: android.content.res.Configuration,
    ): Boolean = shouldRestore(
        sessionId = snapshot.sessionId,
        state = snapshot.state,
        tabletPanel = PulseTabletCallPanelPolicy.shouldUsePanel(configuration),
    )

    internal fun shouldRestore(
        sessionId: String?,
        state: PulseCallState,
        tabletPanel: Boolean,
    ): Boolean = !tabletPanel &&
        !sessionId.isNullOrBlank() &&
        state in setOf(PulseCallState.CONNECTING, PulseCallState.ACTIVE)
}
