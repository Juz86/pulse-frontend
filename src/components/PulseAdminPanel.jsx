import { useEffect, useState } from 'react';
import { BACKEND_URL } from '../services/socket';
import { ArrowLeft, Check, Message, Shield } from './Icons';

const ANNOUNCEMENT_TYPES = [
  { value: 'tip', label: 'Tip' },
  { value: 'veiligheid', label: 'Veiligheidsbericht' },
  { value: 'storing', label: 'Storing' },
  { value: 'update', label: 'Aankondiging' },
];

function createDraft(type, prompt) {
  const subject = prompt.trim() || 'een belangrijke mededeling';
  const templates = {
    tip: { title: 'Tip van Pulse', body: `Tip: ${subject}\n\nNeem even de tijd om deze tip toe te passen. Je houdt zelf de controle over je instellingen in Pulse.` },
    veiligheid: { title: 'Belangrijk veiligheidsbericht', body: `Let op: ${subject}\n\nDeel nooit je toegangscode of verificatiegegevens. Controleer bij twijfel altijd eerst de afzender.` },
    storing: { title: 'Storing bij Pulse', body: `We onderzoeken momenteel ${subject}.\n\nOnze excuses voor het ongemak. We delen hier een update zodra er meer bekend is.` },
    update: { title: 'Nieuw in Pulse', body: `${subject}\n\nWerk Pulse bij voor de nieuwste functies en verbeteringen.` },
  };
  return templates[type] || templates.update;
}

export default function PulseAdminPanel({ user, onClose, onPublished }) {
  const [access, setAccess] = useState(null);
  const [type, setType] = useState('tip');
  const [prompt, setPrompt] = useState('');
  const [draft, setDraft] = useState(null);
  const [publishing, setPublishing] = useState(false);
  const [publishResult, setPublishResult] = useState(null);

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

  useEffect(() => {
    let active = true;
    user.getIdToken().then(token => fetch(`${BACKEND_URL}/api/admin/announcements/access`, {
      headers: { Authorization: `Bearer ${token}` },
    })).then(res => res.ok ? res.json() : { isPulseAdmin: false }).then(value => {
      if (active) setAccess(value.isPulseAdmin === true);
    }).catch(() => active && setAccess(false));
    return () => { active = false; };
  }, [user]);

  if (access === null) return <main className="chat-main"><div className="empty-state">Pulse Beheer laden…</div></main>;
  if (!access) return <main className="chat-main"><div className="empty-state">Geen toegang tot Pulse Beheer.</div></main>;
  return <section className="chat-main pulse-admin-panel" aria-label="Pulse Beheer">
    <header className="pulse-admin-hero">
      <button type="button" className="pulse-hero-back" onClick={onClose} aria-label="Terug naar chats"><ArrowLeft size={25} /></button>
      <img className="pulse-system-header-avatar pulse-system-header-avatar--hero pulse-system-brand-logo" src="/logo192.png" alt="" aria-hidden="true" />
      <div className="pulse-system-header-copy pulse-system-header-copy--hero"><strong>Pulse Beheer <span className="pulse-system-verified" aria-label="Geverifieerd"><Check size={12} /></span></strong><div>{user.displayName || user.email?.split('@')[0] || 'Beheerder'} · Beheerder</div></div>
    </header>
    <div className="pulse-admin-content">
      <section className="pulse-admin-card" aria-labelledby="pulse-admin-new-title">
        <div className="pulse-admin-card-heading"><Message size={20} aria-hidden="true" /><div><h2 id="pulse-admin-new-title">Nieuwe aankondiging</h2><p>Maak eerst een concept en controleer het voordat het wordt gepubliceerd.</p></div></div>
        <label htmlFor="pulse-announcement-type">Type</label>
        <select id="pulse-announcement-type" value={type} onChange={(event) => setType(event.target.value)}>
          {ANNOUNCEMENT_TYPES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
        </select>
        <label htmlFor="pulse-announcement-prompt">Onderwerp of instructie</label>
        <textarea id="pulse-announcement-prompt" value={prompt} onChange={(event) => setPrompt(event.target.value)} placeholder="Bijvoorbeeld: vertel ouders dat een nieuwe versie klaarstaat" />
        <button type="button" className="btn-primary" onClick={() => setDraft(createDraft(type, prompt))}>Concept maken</button>
        <p className="pulse-admin-assistant-note">Deze conceptassistent werkt lokaal in Pulse. Er worden geen prompts naar een betaalde AI-dienst gestuurd.</p>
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
    </div>
  </section>;
}
