import { useEffect, useMemo, useState } from 'react';
import usePageCloseAnimation from '../hooks/usePageCloseAnimation';
import { BACKEND_URL } from '../services/socket';
import { PulseBackArrow, Campaign, Check, ErrorIcon, InfoIcon, Lightbulb, Pin, Search, Share, Shield, Sparkles, ThumbUp } from './Icons';

const typeLabel = { tip: 'Tip', storing: 'Storing', veiligheid: 'Veiligheid', update: 'Update' };
const typeIcon = { tip: Lightbulb, storing: ErrorIcon, veiligheid: Shield, update: Sparkles };

function toMilliseconds(value) {
  if (typeof value?.toMillis === 'function') return value.toMillis();
  if (Number.isFinite(value?.seconds)) return value.seconds * 1000;
  if (Number.isFinite(value?._seconds)) return value._seconds * 1000;
  const parsed = new Date(value).getTime();
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatDate(value) {
  const milliseconds = toMilliseconds(value);
  return milliseconds ? new Intl.DateTimeFormat('nl-NL', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(milliseconds)) : '';
}

function dateGroup(value) {
  const milliseconds = toMilliseconds(value);
  if (!milliseconds) return 'Eerder';
  const now = new Date();
  const date = new Date(milliseconds);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const day = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  if (day === today) return 'Vandaag';
  if (day === today - 24 * 60 * 60 * 1000) return 'Gisteren';
  return new Intl.DateTimeFormat('nl-NL', { dateStyle: 'long' }).format(date);
}

function AnnouncementCard({ item, unread = false, pinned = false, liking = false, onToggleLike, onShare }) {
  const Icon = typeIcon[item.type] || Campaign;
  const publishedAt = item.publishedAt || item.createdAt;
  return <article className={`message-bubble message-bubble--received pulse-system-message${pinned ? ' pulse-system-message--pinned' : ''}`}>
    <div className="pulse-system-message-meta"><span className={`pulse-system-type pulse-system-type--${item.type}`}><Icon size={14} aria-hidden="true" />{typeLabel[item.type] || 'Aankondiging'}</span><span className="pulse-system-message-flags">{pinned && <span className="pulse-system-pinned-label"><Pin size={12} />Belangrijk</span>}{unread && <span className="pulse-system-new-label">Nieuw</span>}<time>{formatDate(publishedAt)}</time></span></div>
    {item.imageUrl && <img className="pulse-system-message-image" src={item.imageUrl} alt="Illustratie bij deze officiële aankondiging" />}
    <strong>{item.title}</strong><p>{item.body}</p>
    <footer className="pulse-system-message-actions" aria-label={`Acties voor ${item.title}`}>
      {item.correctedAt && <span className="pulse-system-message-edited">Gewijzigd op {formatDate(item.correctedAt)}</span>}
      <span className="pulse-system-message-action-buttons">
        <button
          type="button"
          className={`pulse-system-message-action${item.likedByCurrentUser ? ' is-liked' : ''}`}
          onClick={() => onToggleLike(item)}
          disabled={liking}
          aria-pressed={item.likedByCurrentUser === true}
          aria-label={item.likedByCurrentUser ? 'Like verwijderen' : 'Like geven'}
          title={item.likedByCurrentUser ? 'Like verwijderen' : 'Like geven'}
        ><ThumbUp size={19} aria-hidden="true" />{Number(item.likeCount || 0) > 0 && <span>{item.likeCount}</span>}</button>
        <button
          type="button"
          className="pulse-system-message-action"
          onClick={() => onShare(item)}
          aria-label="Aankondiging delen"
          title="Delen"
        ><Share size={20} aria-hidden="true" /></button>
      </span>
    </footer>
  </article>;
}

export default function PulseSystemChat({ user, onClose, onOpenProfile, onForwardAnnouncement }) {
  const [items, setItems] = useState([]);
  const [query, setQuery] = useState('');
  const [likingIds, setLikingIds] = useState(() => new Set());
  const storageKey = `pulse_system_announcements_read_at_${user.uid}`;
  const [lastReadAt, setLastReadAt] = useState(() => Number(localStorage.getItem(storageKey) || 0));

  useEffect(() => {
    let active = true;
    user.getIdToken().then(token => fetch(`${BACKEND_URL}/api/announcements`, { headers: { Authorization: `Bearer ${token}` } }))
      .then(res => res.ok ? res.json() : { announcements: [] })
      .then(value => { if (active) setItems(Array.isArray(value.announcements) ? value.announcements : []); })
      .catch(() => { if (active) setItems([]); });
    return () => { active = false; };
  }, [user]);

  const { pinnedItem, groups } = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase('nl-NL');
    const matching = items.filter((item) => !normalized || `${item.title} ${item.body} ${typeLabel[item.type] || ''}`.toLocaleLowerCase('nl-NL').includes(normalized));
    const pinned = matching.find((item) => item.pinned === true) || null;
    const chronological = matching.filter((item) => item.id !== pinned?.id).sort((a, b) => toMilliseconds(a.publishedAt || a.createdAt) - toMilliseconds(b.publishedAt || b.createdAt));
    const grouped = chronological.reduce((result, item) => {
      const key = dateGroup(item.publishedAt || item.createdAt);
      (result[key] ||= []).push(item);
      return result;
    }, {});
    return { pinnedItem: pinned, groups: Object.entries(grouped) };
  }, [items, query]);

  const closeAndMarkRead = () => {
    const newest = Math.max(0, ...items.map((item) => toMilliseconds(item.publishedAt || item.createdAt)));
    if (newest > lastReadAt) {
      localStorage.setItem(storageKey, String(newest));
      setLastReadAt(newest);
    }
    onClose();
  };
  const { isClosing, closePage } = usePageCloseAnimation(closeAndMarkRead);

  const toggleLike = async (item) => {
    if (likingIds.has(item.id)) return;
    setLikingIds((current) => new Set(current).add(item.id));
    const previous = { likedByCurrentUser: item.likedByCurrentUser === true, likeCount: Number(item.likeCount || 0) };
    const optimisticLiked = !previous.likedByCurrentUser;
    setItems((current) => current.map((entry) => entry.id === item.id ? {
      ...entry,
      likedByCurrentUser: optimisticLiked,
      likeCount: Math.max(0, previous.likeCount + (optimisticLiked ? 1 : -1)),
    } : entry));
    try {
      const token = await user.getIdToken();
      const response = await fetch(`${BACKEND_URL}/api/announcements/${encodeURIComponent(item.id)}/like`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('announcement_like_failed');
      const value = await response.json();
      setItems((current) => current.map((entry) => entry.id === item.id ? {
        ...entry,
        likedByCurrentUser: value.liked === true,
        likeCount: Math.max(0, Number(value.likeCount || 0)),
      } : entry));
    } catch {
      setItems((current) => current.map((entry) => entry.id === item.id ? { ...entry, ...previous } : entry));
    } finally {
      setLikingIds((current) => {
        const next = new Set(current);
        next.delete(item.id);
        return next;
      });
    }
  };

  const shareAnnouncement = (item) => onForwardAnnouncement?.(item);

  return <section className={`chat-main pulse-system-chat pulse-navigation pulse-navigation--page${isClosing ? ' is-closing' : ''}`} aria-label="Officiële Pulse-chat">
    <header className="pulse-system-hero">
      <button type="button" className="pulse-hero-back" onClick={closePage} aria-label="Terug naar chats"><PulseBackArrow size={24} /></button>
      <button type="button" className="pulse-system-hero-profile" onClick={onOpenProfile} aria-label="Open chatgegevens van Pulse">
        <img className="pulse-system-header-avatar pulse-system-header-avatar--hero pulse-system-brand-logo" src="/logo192.png" alt="" aria-hidden="true" />
        <span className="pulse-system-header-copy pulse-system-header-copy--hero"><strong>Pulse <span className="pulse-system-verified pulse-system-verified--blue" aria-label="Geverifieerd"><Check size={12} /></span></strong><span>Officieel account van Pulse</span></span>
      </button>
      <button type="button" className="pulse-system-hero-info" onClick={onOpenProfile} aria-label="Open chatgegevens van Pulse"><InfoIcon size={25} /></button>
    </header>
    <div className="pulse-system-search"><Search size={21} aria-hidden="true" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Zoeken in aankondigingen" aria-label="Zoeken in officiële aankondigingen" /></div>
    <div className="message-list pulse-system-list" role="log">
      {pinnedItem && <section className="pulse-system-pinned-section" aria-label="Belangrijke aankondiging"><div className="pulse-system-date-chip"><Pin size={13} />Vastgepind</div><AnnouncementCard item={pinnedItem} pinned unread={toMilliseconds(pinnedItem.publishedAt || pinnedItem.createdAt) > lastReadAt} liking={likingIds.has(pinnedItem.id)} onToggleLike={toggleLike} onShare={shareAnnouncement} /></section>}
      {groups.length ? groups.map(([day, announcements]) => <section className="pulse-system-day-group" key={day}><div className="pulse-system-date-chip">{day}</div>{announcements.map((item) => <AnnouncementCard key={item.id} item={item} unread={toMilliseconds(item.publishedAt || item.createdAt) > lastReadAt} liking={likingIds.has(item.id)} onToggleLike={toggleLike} onShare={shareAnnouncement} />)}</section>) : !pinnedItem && <div className="empty-state">{items.length ? 'Geen aankondigingen gevonden.' : 'Nog geen aankondigingen van Pulse.'}</div>}
    </div>
  </section>;
}
