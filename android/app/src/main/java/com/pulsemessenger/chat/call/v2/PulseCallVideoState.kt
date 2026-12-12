package com.pulsemessenger.chat.call.v2

import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import org.webrtc.EglBase
import org.webrtc.VideoTrack

data class PulseVideoTrackSnapshot(
    val sessionId: String? = null,
    val localTrack: VideoTrack? = null,
    val remoteTrack: VideoTrack? = null,
    /** The user's choice. This survives a temporary capture pause. */
    val cameraEnabledByUser: Boolean = false,
    /** Whether CameraVideoCapturer currently owns the physical camera. */
    val cameraCaptureActive: Boolean = false,
    val usingFrontCamera: Boolean = true,
) {
    /** Backwards-compatible UI alias: the camera control reflects user intent. */
    val cameraEnabled: Boolean get() = cameraEnabledByUser
}

object PulseCallVideoState {
    private val eglBase = EglBase.create()
    private val mutableState = MutableStateFlow(PulseVideoTrackSnapshot())

    val state: StateFlow<PulseVideoTrackSnapshot> = mutableState.asStateFlow()
    val eglContext: EglBase.Context get() = eglBase.eglBaseContext

    fun begin(
        sessionId: String,
        localTrack: VideoTrack,
        usingFrontCamera: Boolean,
        cameraEnabledByUser: Boolean = localTrack.enabled(),
        cameraCaptureActive: Boolean = false,
    ) {
        mutableState.value = PulseVideoTrackSnapshot(
            sessionId = sessionId,
            localTrack = localTrack,
            cameraEnabledByUser = cameraEnabledByUser,
            cameraCaptureActive = cameraCaptureActive,
            usingFrontCamera = usingFrontCamera,
        )
    }

    fun setRemoteTrack(sessionId: String, remoteTrack: VideoTrack) {
        val current = mutableState.value
        if (current.sessionId != sessionId) return
        mutableState.value = current.copy(remoteTrack = remoteTrack)
    }

    fun setCameraEnabled(sessionId: String, enabled: Boolean) {
        val current = mutableState.value
        if (current.sessionId != sessionId) return
        mutableState.value = current.copy(
            cameraEnabledByUser = enabled,
            cameraCaptureActive = if (enabled) current.cameraCaptureActive else false,
        )
    }

    fun setCameraCaptureActive(sessionId: String, active: Boolean) {
        val current = mutableState.value
        if (current.sessionId != sessionId) return
        mutableState.value = current.copy(cameraCaptureActive = active)
    }

    fun setUsingFrontCamera(sessionId: String, usingFrontCamera: Boolean) {
        val current = mutableState.value
        if (current.sessionId != sessionId) return
        mutableState.value = current.copy(usingFrontCamera = usingFrontCamera)
    }

    fun clear(sessionId: String? = null) {
        if (sessionId != null && mutableState.value.sessionId != sessionId) return
        mutableState.value = PulseVideoTrackSnapshot()
    }
}
