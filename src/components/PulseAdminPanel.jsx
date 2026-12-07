import { useEffect, useState } from 'react';
import { BACKEND_URL } from '../services/socket';
import { ArrowLeft, Calendar, Campaign, Check, History, Home, Message, Shield, Sparkles } from './Icons';

const ANNOUNCEMENT_TYPES = [
  { value: 'tip', label: 'Tip' },
  { value: 'veiligheid', label: 'Veiligheidsbericht' },
  { value: 'storing', label: 'Storing' },
  { value: 'update', label: 'Aankondiging' },
];

export default function PulseAdminPanel({ user, onClose, onPublished }) {
  const [access, setAccess] = useState(null);
  const [type, setType] = useState('tip');
  const [prompt, setPrompt] = useState('');
  const [draft, setDraft] = useState(null);
  const [generating, setGenerating] = useState(false);
  const [generationError, setGenerationError] = useState(null);
  const [publishing, setPublishing] = useState(false);
  const [publishResult, setPublishResult] = useState(null);
  const [section, setSection] = useState('announcements');
  const [publishedItems, setPublishedItems] = useState([]);

  const publishDraft = async () => {
    if (!draft || publishing || !draft.title.trim() || !draft.body.trim()) return;
    if (!window.confirm('Deze aankondiging wordt gepubliceerd in de officiële Pulse-chat en als pushmelding verstuurd naar gebruikers die aankondigingen hebben toegestaan. Doorgaan?')) return;
    setPublishing(true);
    setPublishResult(null);
    try {
      const token = await user.getIdToken();
      const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
      const created = await fetch(`${BACKEND_URL}/api/admin/announcements`, {
        method: 'POST', headers, body: JSON.stringify({ type, title: draft.title, body: draft.body }),
      });
      const createdValue = await created.json().catch(() => ({}));
      if (!created.ok || !createdValue.id) throw new Error(createdValue.error || 'announcement_create_failed');
      const published = await fetch(`${BACKEND_URL}/api/admin/announcements/${encodeURIComponent(createdValue.id)}/publish`, {
        method: 'POST', headers,
      });
      const publishedValue = await published.json().catch(() => ({}));
      if (!published.ok) throw new Error(publishedValue.error || 'announcement_publish_failed');
      setPublishResult({ ok: true, recipientCount: publishedValue.recipientCount || 0, sentCount: publishedValue.sentCount || 0 });
      onPublished?.();
    } catch (error) {
      setPublishResult({ ok: false, message: error?.message || 'Aankondiging publiceren mislukt.' });
    } finally {
      setPublishing(false);
    }
  };

  const generateDraft = async () => {
    if (generating || prompt.trim().length < 3) return;
    setGenerating(true);
    setGenerationError(null);
    setPublishResult(null);
    try {
      const token = await user.getIdToken();
      const response = await fetch(`${BACKEND_URL}/api/admin/announcements/generate`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ type, prompt: prompt.trim() }),
      });
      const value = await response.json().catch(() => ({}));
      if (!response.ok || !value?.draft?.title || !value?.draft?.body) throw new Error(value?.error || 'ai_generation_failed');
      setDraft({ title: value.draft.title, body: value.draft.body });
    } catch (error) {
      const code = error?.message;
      const message = code === 'ai_not_configured'
        ? 'ChatGPT is nog niet geconfigureerd voor de Pulse-backend.'
        : 'ChatGPT kon nu geen concept maken. Probeer het straks opnieuw.';
      setGenerationError(message);
    } finally {
      setGenerating(false);
    }
  };

  useEffect(() => {
    let active = true;
    user.getIdToken().then(token => fetch(`${BACKEND_URL}/api/admin/announcements/access`, {
      headers: { Authorization: `Bearer ${token}` },
    })).then(res => res.ok ? res.json() : { isPulseAdmin: false }).then(value => {
      if (active) setAccess(value.isPulseAdmin === true);
    }).catch(() => active && setAccess(false));
    return () => { active = false; };
  }, [user]);

  useEffect(() => {
    let active = true;
    user.getIdToken().then(token => fetch(`${BACKEND_URL}/api/announcements`, {
      headers: { Authorization: `Bearer ${token}` },
    })).then(res => res.ok ? res.json() : { announcements: [] }).then(value => {
      if (active) setPublishedItems(Array.isArray(value.announcements) ? value.announcements : []);
    }).catch(() => active && setPublishedItems([]));
    return () => { active = false; };
  }, [user, publishResult?.ok]);

  if (access === null) return <main className="chat-main"><div className="empty-state">Pulse Beheer laden…</div></main>;
  if (!access) return <main className="chat-main"><div className="empty-state">Geen toegang tot Pulse Beheer.</div></main>;
  return <section className="chat-main pulse-admin-panel" aria-label="Pulse Beheer">
    <header className="pulse-admin-hero">
      <button type="button" className="pulse-hero-back" onClick={onClose} aria-label="Terug naar chats"><ArrowLeft size={25} /></button>
      <img className="pulse-system-header-avatar pulse-system-header-avatar--hero pulse-system-brand-logo" src="/logo192.png" alt="" aria-hidden="true" />
      <div className="pulse-system-header-copy pulse-system-header-copy--hero"><strong>Pulse Beheer <span className="pulse-system-verified" aria-label="Geverifieerd"><Check size={12} /></span></strong><div>{user.displayName || user.email?.split('@')[0] || 'Beheerder'} · Beheerder</div></div>
    </header>
    <div className="pulse-admin-content">
      {section === 'overview' && <section className="pulse-admin-card pulse-admin-overview" aria-labelledby="pulse-admin-overview-title">
        <div className="pulse-admin-card-heading"><Home size={20} aria-hidden="true" /><div><h2 id="pulse-admin-overview-title">Overzicht</h2><p>De actuele stand van officiële Pulse-aankondigingen.</p></div></div>
        <div className="pulse-admin-stat-grid"><div><span>Concepten</span><strong>0</strong></div><div><span>Gepland</span><strong>0</strong></div><div><span>Verzonden</span><strong>{publishedItems.length}</strong></div></div>
      </section>}
      {section === 'planning' && <section className="pulse-admin-card pulse-admin-placeholder"><Calendar size={30} aria-hidden="true" /><h2>Planning</h2><p>Er zijn nog geen ingeplande aankondigingen.</p></section>}
      {section === 'audit' && <section className="pulse-admin-card pulse-admin-placeholder"><History size={30} aria-hidden="true" /><h2>Auditlog</h2><p>Nieuwe publicaties worden hier inzichtelijk gemaakt.</p></section>}
      {section === 'announcements' && <><section className="pulse-admin-card" aria-labelledby="pulse-admin-new-title">
        <div className="pulse-admin-card-heading"><Message size={20} aria-hidden="true" /><div><h2 id="pulse-admin-new-title">Nieuwe aankondiging</h2><p>Maak eerst een concept en controleer het voordat het wordt gepubliceerd.</p></div></div>
        <label htmlFor="pulse-announcement-type">Type</label>
        <select id="pulse-announcement-type" value={type} onChange={(event) => setType(event.target.value)}>
          {ANNOUNCEMENT_TYPES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
        </select>
        <label htmlFor="pulse-announcement-prompt">Onderwerp of instructie</label>
        <textarea id="pulse-announcement-prompt" value={prompt} onChange={(event) => setPrompt(event.target.value)} placeholder="Bijvoorbeeld: vertel ouders dat een nieuwe versie klaarstaat" />
        <button type="button" className="btn-primary" disabled={generating || prompt.trim().length < 3} onClick={generateDraft}><Sparkles size={18} aria-hidden="true" />{generating ? 'ChatGPT schrijft…' : 'Concept maken met ChatGPT'}</button>
        <p className="pulse-admin-assistant-note">Alleen jouw aankondigingsinstructie en gekozen type worden naar ChatGPT gestuurd. Controleer en bewerk elk concept voordat je publiceert.</p>
        {generationError && <div className="pulse-admin-preview-status pulse-admin-preview-status--error" role="alert">{generationError}</div>}
      </section>
      {draft && <section className="pulse-admin-card pulse-admin-preview" aria-labelledby="pulse-admin-preview-title">
        <div className="pulse-admin-card-heading"><Shield size={20} aria-hidden="true" /><div><h2 id="pulse-admin-preview-title">Concept controleren</h2><p>Nog niet gepubliceerd.</p></div></div>
        <label htmlFor="pulse-announcement-title">Titel</label>
        <input id="pulse-announcement-title" value={draft.title} onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))} />
        <label htmlFor="pulse-announcement-body">Bericht</label>
        <textarea id="pulse-announcement-body" value={draft.body} onChange={(event) => setDraft((current) => ({ ...current, body: event.target.value }))} />
        <button type="button" className="btn-primary" disabled={publishing || !draft.title.trim() || !draft.body.trim()} onClick={publishDraft}>{publishing ? 'Publiceren…' : 'Publiceren'}</button>
        {publishResult?.ok && <div className="pulse-admin-preview-status" role="status">Gepubliceerd. Push verstuurd naar {publishResult.sentCount} van {publishResult.recipientCount} gebruikers met aankondigingsmeldingen.</div>}
        {publishResult && !publishResult.ok && <div className="pulse-admin-preview-status pulse-admin-preview-status--error" role="alert">Publiceren mislukt: {publishResult.message}</div>}
      </section>}
      <section className="pulse-admin-card pulse-admin-recent" aria-labelledby="pulse-admin-recent-title"><div className="pulse-admin-card-heading"><Campaign size={20} aria-hidden="true" /><div><h2 id="pulse-admin-recent-title">Recente aankondigingen</h2><p>De laatst gepubliceerde officiële berichten.</p></div></div>{publishedItems.length ? <ul>{publishedItems.slice(0, 4).map(item => <li key={item.id}><span className={`pulse-system-type pulse-system-type--${item.type}`}>{ANNOUNCEMENT_TYPES.find(typeItem => typeItem.value === item.type)?.label || 'Aankondiging'}</span><div><strong>{item.title}</strong><small>{item.body}</small></div></li>)}</ul> : <p className="pulse-admin-empty">Nog geen gepubliceerde aankondigingen.</p>}</section>
      </>}
    </div>
    <nav className="pulse-admin-nav" aria-label="Pulse Beheer-secties">
      <button type="button" className={section === 'overview' ? 'is-active' : ''} onClick={() => setSection('overview')}><Home size={23} /><span>Overzicht</span></button>
      <button type="button" className={section === 'announcements' ? 'is-active' : ''} onClick={() => setSection('announcements')}><Campaign size={23} /><span>Aankondigingen</span></button>
      <button type="button" className={section === 'planning' ? 'is-active' : ''} onClick={() => setSection('planning')}><Calendar size={23} /><span>Planning</span></button>
      <button type="button" className={section === 'audit' ? 'is-active' : ''} onClick={() => setSection('audit')}><Shield size={23} /><span>Auditlog</span></button>
    </nav>
  </section>;
}
