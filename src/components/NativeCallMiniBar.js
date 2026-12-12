import React, { useEffect, useState } from 'react';
import { Mic, MicOff, PhoneEnd, Video } from './Icons';

function formatDuration(durationMs) {
  const totalSeconds = Math.max(0, Math.floor(Number(durationMs || 0) / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = String(totalSeconds % 60).padStart(2, '0');
  return `${minutes}:${seconds}`;
}

export default function NativeCallMiniBar({ call, onOpen, onToggleMute, onHangUp }) {
  const callId = call?.callId;
  const [elapsedMs, setElapsedMs] = useState(() => Number(call?.activeDurationMs || 0));

  useEffect(() => {
    if (!callId) return undefined;
    if (!call?.isConnected) {
      setElapsedMs(0);
      return undefined;
    }
    const initialDuration = Number(call?.activeDurationMs || 0);
    const startedAt = Date.now() - initialDuration;
    const updateDuration = () => setElapsedMs(Math.max(0, Date.now() - startedAt));
    updateDuration();
    const timer = window.setInterval(updateDuration, 1_000);
    return () => window.clearInterval(timer);
  }, [callId, call?.activeDurationMs, call?.isConnected]);

  if (!callId) return null;
  const isVideo = String(call.mediaType).toUpperCase() === 'VIDEO';

  const durationLabel = call.isConnected ? formatDuration(elapsedMs) : 'Verbinden...';
  const MuteIcon = call.isMuted ? MicOff : Mic;

  return (
    <section className="native-call-mini-bar" aria-label={`Actief gesprek met ${call.displayName || 'contactpersoon'}`}>
      <button
        type="button"
        className={`native-call-mini-control${call.isMuted ? ' is-active' : ''}`}
        onClick={onToggleMute}
        aria-label={call.isMuted ? 'Dempen opheffen' : 'Dempen'}
      >
        <MuteIcon size={21} aria-hidden="true" />
      </button>
      <button
        type="button"
        className="native-call-mini-copy"
        onClick={onOpen}
        aria-label={`Terug naar gesprek met ${call.displayName || 'contactpersoon'}`}
      >
        {isVideo && <Video className="native-call-mini-video-icon" size={15} aria-hidden="true" />}
        <strong>{call.displayName || 'Contactpersoon'}</strong>
        <small>· {durationLabel}</small>
      </button>
      <button
        type="button"
        className="native-call-mini-control native-call-mini-control--end"
        onClick={onHangUp}
        aria-label="Oproep beëindigen"
      >
        <PhoneEnd size={22} aria-hidden="true" />
      </button>
    </section>
  );
}
