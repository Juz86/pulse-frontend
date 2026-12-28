import React from 'react';
import PulseConfirmSheet from './PulseConfirmSheet';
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
  return (
    <PulseConfirmSheet
      title={mediaType === 'video' ? 'Videobel een groepslid' : 'Bel een groepslid'}
      description="Kies één persoon uit de groep."
      className="group-call-picker-backdrop"
      onClose={onClose}
    >
      <div className="group-call-picker" role="list" aria-label="Groepsleden">
        {members.length ? members.map((member) => (
          <button key={member.uid} type="button" className="group-call-picker__member" onClick={() => onSelect(member)}>
            <UserAvatar photoURL={member.photoURL} displayName={member.displayName} className="sm" decorative />
            <span className="group-call-picker__name">{member.displayName}</span>
          </button>
        )) : <p className="group-call-picker__empty">Geen andere groepsleden beschikbaar.</p>}
      </div>
    </PulseConfirmSheet>
  );
}
