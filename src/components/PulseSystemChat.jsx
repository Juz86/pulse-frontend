import { useEffect, useState } from 'react';
import { BACKEND_URL } from '../services/socket';
import { ArrowLeft, Check, Message, Shield } from './Icons';

const typeLabel = { tip: 'Tip', storing: 'Storing', veiligheid: 'Veiligheid', update: 'Update' };
function formatDate(value) {
  const date = value?.toDate?.() || (value?._seconds ? new Date(value._seconds * 1000) : new Date(value));
  return Number.isNaN(date?.getTime?.()) ? '' : new Intl.DateTimeFormat('nl-NL', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

export default function PulseSystemChat({ user, onClose }) {
  const [items, setItems] = useState([]);
  useEffect(() => {
    user.getIdToken().then(token => fetch(`${BACKEND_URL}/api/announcements`, { headers: { Authorization: `Bearer ${token}` } }))
      .then(res => res.ok ? res.json() : { announcements: [] })
      .then(value => setItems(Array.isArray(value.announcements) ? value.announcements : []))
      .catch(() => setItems([]));
  }, [user]);
  return <section className="chat-main pulse-system-chat" aria-label="Officiële Pulse-chat">
    <header className="chat-header pulse-system-header">
      <button type="button" className="chat-header-back-btn" onClick={onClose} aria-label="Terug naar chats"><ArrowLeft size={25} /></button>
      <span className="pulse-system-header-avatar" aria-hidden="true"><Message size={23} /></span>
      <div className="pulse-system-header-copy"><strong>Pulse <span className="pulse-system-verified" aria-label="Geverifieerd"><Check size={12} /></span></strong><div>Alleen lezen · Officiële aankondigingen</div></div>
    </header>
    <div className="message-list pulse-system-list" role="log">
      {items.length ? items.map(item => <article key={item.id} className="message-bubble message-bubble--received pulse-system-message"><div className="pulse-system-message-meta"><span className={`pulse-system-type pulse-system-type--${item.type}`}><Shield size={13} aria-hidden="true" />{typeLabel[item.type] || 'Aankondiging'}</span><time>{formatDate(item.publishedAt || item.createdAt)}</time></div><strong>{item.title}</strong><p>{item.body}</p></article>) : <div className="empty-state">Nog geen aankondigingen van Pulse.</div>}
    </div>
  </section>;
}
