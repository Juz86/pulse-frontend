import UserAvatar from './UserAvatar';
import React from 'react';
import { CheckDouble, Delete, Pin, Trash2 } from './Icons';

export default function ConversationActionFooter({ footerRef, name, photoURL, onDismiss, unread, pinned, canRead, canPin, onRead, onPin, onClear, onDelete, onProfile }) {

  React.useEffect(() => {
    // The opening long press started before this toolbar mounted.
    let outside = false;
    const start = event => {
      outside = event.isPrimary && event.button === 0 && !footerRef.current?.contains(event.target);
    };
    const cancel = () => { outside = false; };
    const dismiss = event => {
      if (!outside || footerRef.current?.contains(event.target)) return;
      outside = false;
      event.preventDefault();
      event.stopPropagation();
      onDismiss();
    };
    document.addEventListener('pointerdown', start, true);
    document.addEventListener('pointercancel', cancel, true);
    document.addEventListener('click', dismiss, true);
    return () => {
      document.removeEventListener('pointerdown', start, true);
      document.removeEventListener('pointercancel', cancel, true);
      document.removeEventListener('click', dismiss, true);
    };
  }, [footerRef, onDismiss]);
  const actions = [
    { label: unread ? 'Gelezen' : 'Ongelezen', Icon: CheckDouble, disabled: unread && !canRead, onClick: onRead },
    { label: pinned ? 'Maak los' : 'Maak vast', Icon: Pin, disabled: !canPin, onClick: onPin },
    { label: 'Chat wissen', Icon: Delete, danger: true, onClick: onClear },
    { label: 'Chat verwijderen', Icon: Trash2, danger: true, onClick: onDelete },
    { label: 'Profiel', Icon: null, onClick: onProfile },
  ];
  return (
    <div ref={footerRef} className="sidebar-footer-tabbar conversation-action-footer" role="toolbar" aria-label={`Acties voor ${name}`}>
      {actions.map(({ label, Icon, disabled, onClick, danger }) => (
        <button key={label} type="button" className={`sidebar-footer-tab conversation-action-footer__button${danger ? ' conversation-action-footer__button--danger' : ''}`} aria-label={label} title={label} disabled={disabled} onClick={onClick}>
          <span className="sidebar-footer-tab-icon" aria-hidden="true"><>{Icon ? <Icon size={23} /> : <UserAvatar key={photoURL || name} photoURL={photoURL} displayName={name} decorative className="action-profile-avatar" />}</></span>
          <span className="sidebar-footer-tab-label">{label}</span>
        </button>
      ))}
    </div>
  );
}
