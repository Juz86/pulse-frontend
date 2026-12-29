import React from 'react';
import { CheckDouble, Delete, Pin, Trash2, XIcon } from './Icons';

export default function ConversationActionFooter({ footerRef, name, unread, pinned, canRead, canPin, onRead, onPin, onClear, onDelete, onClose }) {
  const actions = [
    { label: unread ? 'Gelezen' : 'Ongelezen', Icon: CheckDouble, disabled: unread && !canRead, onClick: onRead },
    { label: pinned ? 'Maak los' : 'Maak vast', Icon: Pin, disabled: !canPin, onClick: onPin },
    { label: 'Chat wissen', Icon: Delete, danger: true, onClick: onClear },
    { label: 'Chat verwijderen', Icon: Trash2, danger: true, onClick: onDelete },
    { label: 'Sluiten', Icon: XIcon, onClick: onClose },
  ];
  return (
    <div ref={footerRef} className="sidebar-footer-tabbar conversation-action-footer" role="toolbar" aria-label={`Acties voor ${name}`}>
      {actions.map(({ label, Icon, disabled, onClick, danger }) => (
        <button key={label} type="button" className={`sidebar-footer-tab conversation-action-footer__button${danger ? ' conversation-action-footer__button--danger' : ''}`} aria-label={label} title={label} disabled={disabled} onClick={onClick}>
          <span className="sidebar-footer-tab-icon" aria-hidden="true"><Icon size={23} /></span>
          <span className="sidebar-footer-tab-label">{label}</span>
        </button>
      ))}
    </div>
  );
}
