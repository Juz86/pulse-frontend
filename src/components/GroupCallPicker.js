import React, { useEffect, useRef } from 'react';
import UserAvatar from './UserAvatar';

export function getGroupCallMembers(conversation, userId, contacts, getContactDisplayName) {
  if (!Array.isArray(conversation?.members)) return [];
  return [...new Set(conversation.members)].filter((uid) => uid && uid !== userId).map((uid) => {
    const contact = contacts.find((item) => item.uid === uid);
    const fallbackName = conversation.memberNames?.[uid] || conversation.memberEmails?.[uid] || 'Groepslid';
    return {
      ...(contact || {}),
      uid,
      displayName: (contact && getContactDisplayName(contact)) || fallbackName,
      photoURL: contact?.photoURL || null,
    };
  });
}

export default function GroupCallPicker({ mediaType, members, onSelect, onClose }) {
  const pickerRef = useRef(null);
  useEffect(() => {
    const onPointerDown = (event) => {
      // The parent also contains the call buttons, which can toggle or switch the menu.
      if (!pickerRef.current?.parentElement?.contains(event.target)) onClose();
    };
    const onKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      onClose();
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown, true);
    };
  }, [onClose]);
  return (
    <div ref={pickerRef} className="group-call-picker-menu" role="dialog" aria-label={mediaType === 'video' ? 'Videobel een groepslid' : 'Bel een groepslid'}>
      <h2 className="group-call-picker__title">{mediaType === 'video' ? 'Videobel een groepslid' : 'Bel een groepslid'}</h2>
      <div className="group-call-picker" aria-label="Groepsleden">
        {members.length ? members.map((member) => (
          <button key={member.uid} type="button" className="group-call-picker__member" onClick={() => onSelect(member)}>
            <UserAvatar photoURL={member.photoURL} displayName={member.displayName} className="sm" decorative />
            <span className="group-call-picker__name">{member.displayName}</span>
          </button>
        )) : <p className="group-call-picker__empty">Geen andere groepsleden beschikbaar.</p>}
      </div>
    </div>
  );
}
