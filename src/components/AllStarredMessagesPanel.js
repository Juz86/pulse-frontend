import React, { useMemo, useState } from 'react';
import { ArrowLeft, Search, StarOutline, XIcon } from './Icons';
import { formatTime } from '../utils';
import { getMessageDisplayText } from '../lib/e2ee/messageModel';

export default function AllStarredMessagesPanel({ items = [], onClose, onOpenMessage }) {
  const [query, setQuery] = useState('');
  const matches = useMemo(() => {
    const term = query.trim().toLocaleLowerCase();
    if (!term) return items;
    return items.filter((item) => [item.conversationName, item.senderName, getMessageDisplayText(item.message)]
      .some((value) => String(value || '').toLocaleLowerCase().includes(term)));
  }, [items, query]);

  return (
    <aside className="all-starred-panel" aria-label="Berichten met ster">
      <header className="all-starred-panel__header">
        <button type="button" className="all-starred-panel__icon" aria-label="Berichten met ster sluiten" onClick={onClose}>
          <ArrowLeft size={22} aria-hidden="true" />
        </button>
        <span className="all-starred-panel__badge" aria-hidden="true"><StarOutline size={19} /></span>
        <div className="all-starred-panel__heading"><strong>Berichten met ster</strong><span>Alle gesprekken</span></div>
        <button type="button" className="all-starred-panel__icon" aria-label="Sluiten" onClick={onClose}><XIcon size={21} aria-hidden="true" /></button>
      </header>
      <div className="all-starred-panel__search">
        <Search size={19} aria-hidden="true" />
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Zoeken in berichten met ster" aria-label="Zoeken in berichten met ster" />
      </div>
      <div className="all-starred-panel__list">
        {!matches.length ? <p className="all-starred-panel__empty">Nog geen berichten met ster.</p> : matches.map((item) => (
          <button key={`${item.conversation.id}:${item.message.id}`} type="button" className="all-starred-panel__item" onClick={() => onOpenMessage(item)}>
            <span className="all-starred-panel__meta"><strong>{item.conversationName}</strong><time>{formatTime(item.message.createdAt)}</time></span>
            <span className="all-starred-panel__text">{getMessageDisplayText(item.message)}</span>
          </button>
        ))}
      </div>
    </aside>
  );
}
