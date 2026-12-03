import React from 'react';
import { Phone, Video } from './Icons';

export default function NativeCallMiniBar({ call, onOpen }) {
  if (!call?.callId) return null;
  const isVideo = String(call.mediaType).toUpperCase() === 'VIDEO';
  const CallIcon = isVideo ? Video : Phone;

  return (
    <button
      type="button"
      className="native-call-mini-bar"
      onClick={onOpen}
      aria-label={`Terug naar gesprek met ${call.displayName || 'contactpersoon'}`}
    >
      <span className="native-call-mini-icon"><CallIcon size={20} aria-hidden="true" /></span>
      <span className="native-call-mini-copy">
        <strong>{call.displayName || 'Contactpersoon'}</strong>
        <small>{isVideo ? 'Videogesprek loopt' : 'Gesprek loopt'}</small>
      </span>
      <span className="native-call-mini-action">Openen</span>
    </button>
  );
}
