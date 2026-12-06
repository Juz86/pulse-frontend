import { useEffect, useState } from 'react';
import { BACKEND_URL } from '../services/socket';
import { ArrowLeft, Check, InfoIcon, Shield } from './Icons';

const typeLabel = { tip: 'Tip', storing: 'Storing', veiligheid: 'Veiligheid', update: 'Update' };
function formatDate(value) {
  const date = value?.toDate?.() || (value?._seconds ? new Date(value._seconds * 1000) : new Date(value));
  return Number.isNaN(date?.getTime?.()) ? '' : new Intl.DateTimeFormat('nl-NL', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

export default function PulseSystemChat({ user, onClose, onOpenProfile }) {
  const [items, setItems] = useState([]);
  useEffect(() => {
    user.getIdToken().then(token => fetch(`${BACKEND_URL}/api/announcements`, { headers: { Authorization: `Bearer ${token}` } }))
      .then(res => res.ok ? res.json() : { announcements: [] })
      .then(value => setItems(Array.isArray(value.announcements) ? value.announcements : []))
      .catch(() => setItems([]));
  }, [user]);
  return <section className="chat-main pulse-system-chat" aria-label="Officiële Pulse-chat">
    <header className="pulse-system-hero">
      <button type="button" className="pulse-hero-back" onClick={onClose} aria-label="Terug naar chats"><ArrowLeft size={25} /></button>
      <button type="button" className="pulse-system-hero-profile" onClick={onOpenProfile} aria-label="Open chatgegevens van Pulse">
        <img className="pulse-system-header-avatar pulse-system-header-avatar--hero pulse-system-brand-logo" src="/logo192.png" alt="" aria-hidden="true" />
        <span className="pulse-system-header-copy pulse-system-header-copy--hero"><strong>Pulse <span className="pulse-system-verified pulse-system-verified--blue" aria-label="Geverifieerd"><Check size={12} /></span></strong><span>Officieel account van Pulse</span></span>
      </button>
      <button type="button" className="pulse-system-hero-info" onClick={onOpenProfile} aria-label="Open chatgegevens van Pulse"><InfoIcon size={25} /></button>
    </header>
    <div className="message-list pulse-system-list" role="log">
      {items.length ? items.map(item => <article key={item.id} className="message-bubble message-bubble--received pulse-system-message"><div className="pulse-system-message-meta"><span className={`pulse-system-type pulse-system-type--${item.type}`}><Shield size={13} aria-hidden="true" />{typeLabel[item.type] || 'Aankondiging'}</span><time>{formatDate(item.publishedAt || item.createdAt)}</time></div><strong>{item.title}</strong><p>{item.body}</p></article>) : <div className="empty-state">Nog geen aankondigingen van Pulse.</div>}
    </div>
  </section>;
}
