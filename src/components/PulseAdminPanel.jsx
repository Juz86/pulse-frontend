import { useCallback, useEffect, useRef, useState } from 'react';
import { BACKEND_URL } from '../services/socket';
import { PulseBackArrow, Calendar, Campaign, Check, ChevronDown, ChevronRight, ErrorIcon, History, Home, Lightbulb, MagicEdit, Message, Pin, Search, Send, Shield, Sparkles, Trash2, XIcon } from './Icons';
import PulseConfirmSheet from './PulseConfirmSheet';

const ANNOUNCEMENT_TYPES = [
  { value: 'tip', label: 'Tip' },
  { value: 'veiligheid', label: 'Veiligheidstip' },
  { value: 'storing', label: 'Storing' },
  { value: 'update', label: 'Update van Pulse' },
  { value: 'feature', label: 'Nieuwe feature' },
  { value: 'nieuws', label: 'Nieuws' },
];
const ANNOUNCEMENT_CHOICES = [
  { value: 'feature', label: 'Nieuwe feature' },
  { value: 'veiligheid', label: 'Veiligheidstip' },
  { value: 'update', label: 'Update van Pulse' },
  { value: 'nieuws', label: 'Nieuws' },
];

const ANNOUNCEMENT_AUDIENCES = [
  { value: 'all', label: 'Alle accounts' },
  { value: 'parent', label: 'Alleen ouderaccounts' },
  { value: 'child', label: 'Alleen kindaccounts' },
];

function AudiencePicker({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const selected = ANNOUNCEMENT_AUDIENCES.find((option) => option.value === value) || ANNOUNCEMENT_AUDIENCES[0];

  useEffect(() => {
    if (!open) return undefined;
    rootRef.current?.querySelector('[aria-checked="true"]')?.focus();
    const dismiss = (event) => { if (!rootRef.current?.contains(event.target)) setOpen(false); };
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, [open]);

  const handleKeyDown = (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
    } else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
      event.preventDefault();
      const options = Array.from(rootRef.current?.querySelectorAll('[role="menuitemradio"]') || []);
      const current = options.indexOf(document.activeElement);
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1 : (current + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length;
      options[next]?.focus();
    }
  };

  return (
    <div className="pulse-admin-audience-picker" ref={rootRef} onKeyDown={handleKeyDown}>
      <button id="pulse-announcement-audience" ref={triggerRef} type="button" className="pulse-admin-audience-trigger" aria-labelledby="pulse-announcement-audience-label pulse-announcement-audience-value" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((current) => !current)}>
        <span id="pulse-announcement-audience-value">{selected.label}</span><ChevronDown size={20} aria-hidden="true" />
      </button>
      {open && <div className="pulse-admin-audience-menu" role="menu" aria-label="Doelgroep">
        {ANNOUNCEMENT_AUDIENCES.map((option) => <button key={option.value} type="button" role="menuitemradio" aria-checked={option.value === selected.value} onClick={() => { onChange(option.value); setOpen(false); triggerRef.current?.focus(); }}><span>{option.label}</span>{option.value === selected.value && <Check size={18} aria-hidden="true" />}</button>)}
      </div>}
    </div>
  );
}

const ANNOUNCEMENT_TYPE_ICONS = {
  tip: Lightbulb,
  veiligheid: Shield,
  storing: ErrorIcon,
  update: Sparkles,
  feature: Campaign,
  nieuws: Message,
};

function AnnouncementTypePicker({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const Icon = ANNOUNCEMENT_TYPE_ICONS[value] || Campaign;
  const legacy = ANNOUNCEMENT_TYPES.find((option) => option.value === value);
  const options = legacy && !ANNOUNCEMENT_CHOICES.some((option) => option.value === value)
    ? [legacy, ...ANNOUNCEMENT_CHOICES] : ANNOUNCEMENT_CHOICES;
  useEffect(() => {
    if (!open) return undefined;
    rootRef.current?.querySelector('[aria-checked="true"]')?.focus();
    const dismiss = (event) => { if (!rootRef.current?.contains(event.target)) setOpen(false); };
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, [open]);
  const handleKeyDown = (event) => {
    if (event.key === 'Escape') {
      event.preventDefault(); setOpen(false); triggerRef.current?.focus();
    } else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
      event.preventDefault();
      const buttons = Array.from(rootRef.current?.querySelectorAll('[role="menuitemradio"]') || []);
      if (!buttons.length) return;
      const current = buttons.indexOf(document.activeElement);
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : (current + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length;
      buttons[next]?.focus();
    }
  };
  return <div className="pulse-admin-audience-picker pulse-admin-type-picker" ref={rootRef} onKeyDown={handleKeyDown}>
    <button id="pulse-announcement-type" ref={triggerRef} type="button" className="pulse-admin-audience-trigger" aria-labelledby="pulse-announcement-type-label pulse-announcement-type-value" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((current) => !current)}>
      <span className="pulse-admin-type-picker-choice"><span className={`pulse-system-type pulse-system-type--${value} pulse-admin-type-picker-icon`}><Icon size={20} aria-hidden="true" /></span><span id="pulse-announcement-type-value">{legacy?.label || 'Aankondiging'}</span></span><ChevronDown size={20} aria-hidden="true" />
    </button>
    {open && <div className="pulse-admin-audience-menu" role="menu" aria-label="Type aankondiging">{options.map((option) => {
      const OptionIcon = ANNOUNCEMENT_TYPE_ICONS[option.value] || Campaign;
      return <button key={option.value} type="button" role="menuitemradio" aria-checked={option.value === value} onClick={() => { onChange(option.value); setOpen(false); triggerRef.current?.focus(); }}><span className="pulse-admin-type-picker-choice"><span className={`pulse-system-type pulse-system-type--${option.value} pulse-admin-type-picker-icon`}><OptionIcon size={20} aria-hidden="true" /></span>{option.label}</span>{option.value === value && <Check size={18} aria-hidden="true" />}</button>;
    })}</div>}
  </div>;
}

function AnnouncementTypeBadge({ value }) {
  const Icon = ANNOUNCEMENT_TYPE_ICONS[value] || Campaign;
  const label = ANNOUNCEMENT_TYPES.find((option) => option.value === value)?.label || 'Aankondiging';
  return <span className={`pulse-system-type pulse-system-type--${value}`}><Icon size={14} aria-hidden="true" />{label}</span>;
}

function inferredAnnouncementType(instruction) {
  const value = String(instruction || '').toLocaleLowerCase('nl-NL');
  if (/storing|onderhoud|niet beschikbaar|probleem/.test(value)) return 'storing';
  if (/veilig|beveilig|privacy|scam|fraude/.test(value)) return 'veiligheid';
  if (/update|versie|functie|verbetering/.test(value)) return 'update';
  return 'tip';
}

function localDateTimeValue(date) {
  const offset = date.getTimezoneOffset() * 60 * 1000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function splitIllustrationInstruction(body) {
  const value = String(body || '');
  const match = value.match(/(?:\n|^)\s*Illustratie\s*:\s*([\s\S]*)$/i);
  if (!match) return { body: value.trim(), imagePrompt: '' };
  return {
    body: value.slice(0, match.index).trim(),
    imagePrompt: match[1].trim(),
  };
}

export default function PulseAdminPanel({ user, onClose, onPublished }) {
  const [access, setAccess] = useState(null);
  const [type, setType] = useState('tip');
  const [prompt, setPrompt] = useState('');
  const [draft, setDraft] = useState(null);
  const [scheduleAt, setScheduleAt] = useState('');
  const [generating, setGenerating] = useState(false);
  const [generationError, setGenerationError] = useState(null);
  const [publishing, setPublishing] = useState(false);
  const [publishResult, setPublishResult] = useState(null);
  const [showPublishPreview, setShowPublishPreview] = useState(false);
  const [showPublishConfirmation, setShowPublishConfirmation] = useState(false);
  const [publishIntent, setPublishIntent] = useState('publish');
  const [section, setSection] = useState('announcements');
  const [announcementSearch, setAnnouncementSearch] = useState('');
  const [announcementStatusFilter, setAnnouncementStatusFilter] = useState('all');
  const [openAnnouncementMenu, setOpenAnnouncementMenu] = useState(null);
  const [announcements, setAnnouncements] = useState([]);
  const [auditEntries, setAuditEntries] = useState([]);
  const [loadingAdminData, setLoadingAdminData] = useState(false);
  const [generatingImage, setGeneratingImage] = useState(false);
  const [imageGenerationError, setImageGenerationError] = useState(null);
  const [retractCandidate, setRetractCandidate] = useState(null);
  const [pinCandidate, setPinCandidate] = useState(null);
  const [confirmDeleteDraft, setConfirmDeleteDraft] = useState(false);

  const requestHeaders = useCallback(async () => ({
    Authorization: `Bearer ${await user.getIdToken()}`,
    'Content-Type': 'application/json',
  }), [user]);

  const loadAdminData = useCallback(async () => {
    setLoadingAdminData(true);
    try {
      const headers = await requestHeaders();
      const [announcementResponse, auditResponse] = await Promise.all([
        fetch(`${BACKEND_URL}/api/admin/announcements`, { headers }),
        fetch(`${BACKEND_URL}/api/admin/announcements/audit`, { headers }),
      ]);
      const [announcementValue, auditValue] = await Promise.all([
        announcementResponse.ok ? announcementResponse.json() : { announcements: [] },
        auditResponse.ok ? auditResponse.json() : { entries: [] },
      ]);
      setAnnouncements(Array.isArray(announcementValue.announcements) ? announcementValue.announcements : []);
      setAuditEntries(Array.isArray(auditValue.entries) ? auditValue.entries : []);
    } catch {
      setAnnouncements([]);
      setAuditEntries([]);
    } finally {
      setLoadingAdminData(false);
    }
  }, [requestHeaders]);

  const saveDraft = async (draftToSave = draft) => {
    if (!draftToSave || !draftToSave.title.trim() || !draftToSave.body.trim()) throw new Error('invalid_announcement');
    // Een gepubliceerd bericht wordt nooit via de algemene conceptroute
    // opgeslagen: die route maakt/actualiseert uitsluitend echte concepten.
    if (draftToSave.editingAnnouncementId) throw new Error('announcement_correction_requires_publish');
    const cleanedBody = splitIllustrationInstruction(draftToSave.body).body;
    if (!cleanedBody) throw new Error('invalid_announcement');
    const headers = await requestHeaders();
    const url = draftToSave.id
      ? `${BACKEND_URL}/api/admin/announcements/${encodeURIComponent(draftToSave.id)}`
      : `${BACKEND_URL}/api/admin/announcements`;
    const response = await fetch(url, {
      method: draftToSave.id ? 'PUT' : 'POST',
      headers,
      body: JSON.stringify({ type: draftToSave.type || type, title: draftToSave.title, body: cleanedBody, audience: draftToSave.audience || 'all', imageUrl: draftToSave.imageUrl || '', imagePath: draftToSave.imagePath || '' }),
    });
    const value = await response.json().catch(() => ({}));
    if (!response.ok || !value.id) throw new Error(value.error || 'announcement_save_failed');
    const saved = { ...draftToSave, id: value.id, type: draftToSave.type || type, audience: draftToSave.audience || 'all', body: cleanedBody };
    setDraft(saved);
    await loadAdminData();
    return saved;
  };

  const scheduleDraft = async () => {
    if (!draft || draft.editingAnnouncementId || publishing || !scheduleAt) return;
    const scheduledDate = new Date(scheduleAt);
    if (Number.isNaN(scheduledDate.getTime()) || scheduledDate.getTime() < Date.now() + 60 * 1000) {
      setPublishResult({ ok: false, message: 'Kies een tijd die minstens één minuut in de toekomst ligt.' });
      return;
    }
    setPublishing(true);
    setPublishResult(null);
    try {
      const saved = await saveDraft();
      const response = await fetch(`${BACKEND_URL}/api/admin/announcements/${encodeURIComponent(saved.id)}/schedule`, {
        method: 'POST',
        headers: await requestHeaders(),
        body: JSON.stringify({ scheduledAt: scheduledDate.toISOString() }),
      });
      const value = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(value.error || 'announcement_schedule_failed');
      setDraft(null);
      setScheduleAt('');
      setShowPublishConfirmation(false);
      setShowPublishPreview(false);
      setPublishResult({ ok: true, scheduled: true });
      await loadAdminData();
    } catch (error) {
      setPublishResult({ ok: false, message: error?.message || 'Inplannen mislukt.' });
    } finally {
      setPublishing(false);
    }
  };

  const cancelSchedule = async (item, openForEditing = false) => {
    if (publishing || !item?.id) return;
    if (!window.confirm(openForEditing ? 'De planning wordt verwijderd zodat je het concept kunt wijzigen. Doorgaan?' : 'De planning wordt verwijderd. Het bericht blijft als concept bewaard. Doorgaan?')) return;
    setPublishing(true);
    setPublishResult(null);
    try {
      const response = await fetch(`${BACKEND_URL}/api/admin/announcements/${encodeURIComponent(item.id)}/cancel-schedule`, {
        method: 'POST', headers: await requestHeaders(),
      });
      const value = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(value.error || 'announcement_cancel_schedule_failed');
      if (openForEditing) {
        const savedContent = splitIllustrationInstruction(item.body);
        setDraft({ id: item.id, type: item.type, title: item.title, body: savedContent.body, audience: item.audience || 'all', imagePrompt: savedContent.imagePrompt, imageUrl: item.imageUrl || '', imagePath: item.imagePath || '' });
        setType(item.type);
        setSection('announcements');
      }
      setPublishResult({ ok: true, cancelled: true });
      await loadAdminData();
    } catch (error) {
      setPublishResult({ ok: false, message: error?.message || 'Planning annuleren mislukt.' });
    } finally {
      setPublishing(false);
    }
  };

  const deleteDraft = async () => {
    if (!draft || publishing) return;
    if (!draft.id) {
      setDraft(null);
      setScheduleAt('');
      setImageGenerationError(null);
      setConfirmDeleteDraft(false);
      return;
    }
    setPublishing(true);
    setPublishResult(null);
    try {
      const response = await fetch(`${BACKEND_URL}/api/admin/announcements/${encodeURIComponent(draft.id)}`, {
        method: 'DELETE', headers: await requestHeaders(),
      });
      const value = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(value.error || 'announcement_delete_failed');
      setDraft(null);
      setScheduleAt('');
      setImageGenerationError(null);
      await loadAdminData();
    } catch (error) {
      setPublishResult({ ok: false, message: error?.message || 'Concept verwijderen mislukt.' });
    } finally {
      setPublishing(false);
      setConfirmDeleteDraft(false);
    }
  };

  const createCorrection = (item) => {
    if (publishing || !item?.id) return;
    setPublishResult(null);
    const sourceContent = splitIllustrationInstruction(item.body);
    setDraft({ editingAnnouncementId: item.id, type: item.type, title: item.title, body: sourceContent.body, audience: item.audience || 'all', imagePrompt: sourceContent.imagePrompt, imageUrl: item.imageUrl || '', imagePath: item.imagePath || '' });
    setType(item.type);
    setSection('announcements');
  };

  const retractAnnouncement = async (item) => {
    if (publishing || !item?.id) return;
    setPublishing(true);
    setPublishResult(null);
    try {
      const response = await fetch(`${BACKEND_URL}/api/admin/announcements/${encodeURIComponent(item.id)}/retract`, {
        method: 'POST', headers: await requestHeaders(), body: JSON.stringify({ reason: '' }),
      });
      const value = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(value.error || 'announcement_retract_failed');
      setPublishResult({ ok: true, retracted: true });
      await loadAdminData();
      onPublished?.();
    } catch (error) {
      setPublishResult({ ok: false, message: error?.message || 'Aankondiging intrekken mislukt.' });
    } finally {
      setPublishing(false);
      setRetractCandidate(null);
    }
  };

  const setAnnouncementPinned = async (item, pinned) => {
    if (publishing || !item?.id) return;
    setPublishing(true);
    setPublishResult(null);
    try {
      const response = await fetch(`${BACKEND_URL}/api/admin/announcements/${encodeURIComponent(item.id)}/${pinned ? 'pin' : 'unpin'}`, {
        method: 'POST', headers: await requestHeaders(),
      });
      const value = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(value.error || 'announcement_pin_failed');
      setPublishResult({ ok: true, pinChanged: true, pinned });
      await loadAdminData();
      onPublished?.();
    } catch (error) {
      setPublishResult({ ok: false, message: error?.message || 'Vastpinnen mislukt.' });
    } finally {
      setPublishing(false);
      setPinCandidate(null);
    }
  };

  const publishDraft = async () => {
    if (!draft || publishing || !draft.title.trim() || !draft.body.trim()) return;
    setPublishing(true);
    setPublishResult(null);
    try {
      if (draft.editingAnnouncementId) {
        const cleanedBody = splitIllustrationInstruction(draft.body).body;
        if (!cleanedBody) throw new Error('invalid_announcement');
        const corrected = await fetch(`${BACKEND_URL}/api/admin/announcements/${encodeURIComponent(draft.editingAnnouncementId)}/correct`, {
          method: 'POST',
          headers: await requestHeaders(),
          body: JSON.stringify({ type: draft.type || type, title: draft.title, body: cleanedBody, audience: draft.audience || 'all', imageUrl: draft.imageUrl || '', imagePath: draft.imagePath || '' }),
        });
        const correctedValue = await corrected.json().catch(() => ({}));
        if (!corrected.ok) throw new Error(correctedValue.error || 'announcement_correction_failed');
        setPublishResult({ ok: true, corrected: true, recipientCount: correctedValue.recipientCount || 0, sentCount: correctedValue.sentCount || 0 });
        setDraft(null);
        setShowPublishConfirmation(false);
        setShowPublishPreview(false);
        await loadAdminData();
        onPublished?.();
        return;
      }
      const saved = await saveDraft();
      const headers = await requestHeaders();
      const published = await fetch(`${BACKEND_URL}/api/admin/announcements/${encodeURIComponent(saved.id)}/publish`, {
        method: 'POST', headers, body: JSON.stringify({ confirmed: true }),
      });
      const publishedValue = await published.json().catch(() => ({}));
      if (!published.ok) throw new Error(publishedValue.error || 'announcement_publish_failed');
      setPublishResult({ ok: true, recipientCount: publishedValue.recipientCount || 0, sentCount: publishedValue.sentCount || 0 });
      setDraft(null);
      setShowPublishConfirmation(false);
      setShowPublishPreview(false);
      await loadAdminData();
      onPublished?.();
    } catch (error) {
      setPublishResult({ ok: false, message: error?.message || 'Aankondiging publiceren mislukt.' });
    } finally {
      setPublishing(false);
    }
  };

  const generateDraft = async () => {
    if (generating || prompt.trim().length < 3) return;
    const generatedType = inferredAnnouncementType(prompt);
    setGenerating(true);
    setGenerationError(null);
    setPublishResult(null);
    try {
      const token = await user.getIdToken();
      const response = await fetch(`${BACKEND_URL}/api/admin/announcements/generate`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: generatedType, prompt: prompt.trim() }),
      });
      const value = await response.json().catch(() => ({}));
      if (!response.ok || !value?.draft?.title || !value?.draft?.body) throw new Error(value?.error || 'ai_generation_failed');
      setType(generatedType);
      const generatedContent = splitIllustrationInstruction(value.draft.body);
      const generatedDraft = { type: generatedType, title: value.draft.title, body: generatedContent.body, audience: 'all', imagePrompt: generatedContent.imagePrompt };
      setDraft(generatedDraft);
      try {
        await saveDraft(generatedDraft);
      } catch {
        setGenerationError('Concept gemaakt, maar automatisch opslaan lukte niet. Controleer je verbinding en probeer het opnieuw.');
      }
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

  const generateImage = async () => {
    if (!draft || generatingImage || !draft.title.trim() || !draft.body.trim()) return;
    setGeneratingImage(true);
    setImageGenerationError(null);
    try {
      const token = await user.getIdToken();
      const response = await fetch(`${BACKEND_URL}/api/admin/announcements/generate-image`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: draft.type || type,
          prompt: draft.imagePrompt || prompt.trim() || `${draft.title}. ${draft.body}`,
          title: draft.title,
          body: draft.body,
        }),
      });
      const value = await response.json().catch(() => ({}));
      if (!response.ok || !value?.image?.imageUrl || !value?.image?.imagePath) {
        throw new Error(value?.error || 'ai_image_generation_failed');
      }
      setDraft((current) => ({ ...current, imageUrl: value.image.imageUrl, imagePath: value.image.imagePath }));
    } catch (error) {
      const code = error?.message;
      setImageGenerationError(code === 'ai_not_configured'
        ? 'ChatGPT-afbeeldingen zijn nog niet geconfigureerd voor de Pulse-backend.'
        : 'ChatGPT kon nu geen afbeelding maken. Probeer het straks opnieuw.');
    } finally {
      setGeneratingImage(false);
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
    if (access) loadAdminData();
  }, [access, loadAdminData]);

  useEffect(() => {
    if (!openAnnouncementMenu) return undefined;
    const closeAnnouncementMenu = (event) => {
      if (!(event.target instanceof Element) || !event.target.closest('.pulse-admin-item-menu, .pulse-admin-item-actions')) {
        setOpenAnnouncementMenu(null);
      }
    };
    document.addEventListener('pointerdown', closeAnnouncementMenu);
    return () => document.removeEventListener('pointerdown', closeAnnouncementMenu);
  }, [openAnnouncementMenu]);

  const drafts = announcements.filter((item) => item.status === 'draft');
  const planned = announcements.filter((item) => item.status === 'scheduled');
  const publishedItems = announcements.filter((item) => item.status === 'published');
  const auditDescription = (entry) => ({
    draft_created: 'Concept opgeslagen', draft_updated: 'Concept bijgewerkt', draft_deleted: 'Concept verwijderd', published: 'Aankondiging gepubliceerd',
    scheduled: 'Aankondiging ingepland', schedule_cancelled: 'Planning geannuleerd', scheduled_published: 'Ingeplande aankondiging gepubliceerd',
    corrected: 'Aankondiging gewijzigd', retracted: 'Aankondiging ingetrokken',
    pinned: 'Aankondiging vastgepind', unpinned: 'Vastgepinde aankondiging losgemaakt',
  }[entry.action] || 'Aankondiging gewijzigd');
  const dateText = (value) => {
    if (!value?.seconds) return 'Zojuist';
    return new Intl.DateTimeFormat('nl-NL', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value.seconds * 1000));
  };
  const sortedAnnouncements = [...announcements].sort((a, b) => {
    const pinnedDifference = Number(b.pinned === true) - Number(a.pinned === true);
    if (pinnedDifference) return pinnedDifference;
    return (b.publishedAt?.seconds || b.scheduledAt?.seconds || 0) - (a.publishedAt?.seconds || a.scheduledAt?.seconds || 0);
  });
  const recentAnnouncements = sortedAnnouncements.filter((item) => item.status !== 'retracted');
  const searchValue = announcementSearch.trim().toLocaleLowerCase('nl-NL');
  const searchedAnnouncements = sortedAnnouncements.filter((item) => {
    if (announcementStatusFilter !== 'all' && item.status !== announcementStatusFilter) return false;
    if (!searchValue) return true;
    const typeLabel = ANNOUNCEMENT_TYPES.find((typeItem) => typeItem.value === item.type)?.label || 'Aankondiging';
    return [item.title, item.body, typeLabel].filter(Boolean).join(' ').toLocaleLowerCase('nl-NL').includes(searchValue);
  });
  const openAnnouncement = (item) => {
    if (item.status === 'draft') {
      setOpenAnnouncementMenu(null);
      const savedContent = splitIllustrationInstruction(item.body);
      setDraft({ ...item, audience: item.audience || 'all', body: savedContent.body, imagePrompt: savedContent.imagePrompt });
      setType(item.type);
      setSection('announcements');
      return;
    }
    setOpenAnnouncementMenu((current) => current === item.id ? null : item.id);
  };
  const announcementRow = (item) => {
    const typeInfo = ANNOUNCEMENT_TYPES.find((typeItem) => typeItem.value === item.type) || ANNOUNCEMENT_TYPES[3];
    const TypeIcon = ANNOUNCEMENT_TYPE_ICONS[item.type] || Campaign;
    return <li key={item.id} className={`pulse-admin-announcement-row${openAnnouncementMenu === item.id && item.status === 'published' ? ' is-expanded' : ''}`} role="button" tabIndex={0} onClick={(event) => {
    if (event.target.closest('button')) return;
    openAnnouncement(item);
  }} onKeyDown={(event) => {
    if (event.target !== event.currentTarget || (event.key !== 'Enter' && event.key !== ' ')) return;
    event.preventDefault();
    openAnnouncement(item);
  }}>
    <span className={`pulse-system-type pulse-system-type--${item.type} pulse-admin-announcement-type-icon`} role="img" aria-label={typeInfo.label} title={typeInfo.label}><TypeIcon size={21} aria-hidden="true" /></span>
    <div><strong>{item.pinned && '📌 '}{item.title}</strong><small>{item.status === 'draft' ? 'Concept' : item.status === 'scheduled' ? `Gepland: ${dateText(item.scheduledAt)}` : item.status === 'retracted' ? 'Ingetrokken' : `Verzonden: ${dateText(item.publishedAt)}`}</small></div>
    {!(item.status === 'published' && openAnnouncementMenu === item.id) && <button type="button" className="pulse-admin-item-menu" aria-label={item.status === 'draft' ? `Concept ${item.title} openen` : `Acties voor ${item.title}`} aria-expanded={item.status === 'draft' ? undefined : false} onClick={() => openAnnouncement(item)}><ChevronRight size={23} /></button>}
    {openAnnouncementMenu === item.id && item.status === 'published' && <div className="pulse-admin-item-actions"><button type="button" aria-label={item.pinned ? 'Vastpinnen verwijderen' : 'Vastpinnen'} title={item.pinned ? 'Vastpinnen verwijderen' : 'Vastpinnen'} onClick={() => { setOpenAnnouncementMenu(null); setPinCandidate({ item, pinned: !item.pinned }); }}><Pin size={17} aria-hidden="true" /></button><button type="button" aria-label="Corrigeren" title="Corrigeren" onClick={() => { setOpenAnnouncementMenu(null); createCorrection(item); setSection('announcements'); }}><MagicEdit size={17} aria-hidden="true" /></button><button type="button" aria-label="Intrekken" title="Intrekken" onClick={() => { setOpenAnnouncementMenu(null); setRetractCandidate(item); }}><Trash2 size={18} aria-hidden="true" /></button></div>}
  </li>;
  };
  const returnToAdminHome = () => {
    setSection('announcements');
    setAnnouncementSearch('');
    setAnnouncementStatusFilter('all');
    setOpenAnnouncementMenu(null);
    setDraft(null);
  };
  const handleHeroBack = () => {
    if (section !== 'announcements' || draft) {
      returnToAdminHome();
      return;
    }
    onClose();
  };

  if (access === null) return <main className="chat-main"><div className="empty-state">Pulse Beheer laden…</div></main>;
  if (!access) return <main className="chat-main"><div className="empty-state">Geen toegang tot Pulse Beheer.</div></main>;
  return <section className="chat-main pulse-admin-panel" aria-label="Pulse Beheer">
    <header className="pulse-admin-hero">
      <button type="button" className="pulse-hero-back" onClick={handleHeroBack} aria-label={section !== 'announcements' || draft ? 'Terug naar Pulse Beheer' : 'Terug naar chats'}><PulseBackArrow size={24} /></button>
      <img className="pulse-system-header-avatar pulse-system-header-avatar--hero pulse-system-brand-logo" src="/logo192.png" alt="" aria-hidden="true" />
      <div className="pulse-system-header-copy pulse-system-header-copy--hero"><strong>Pulse Beheer <span className="pulse-system-verified" aria-label="Geverifieerd"><Check size={12} /></span></strong><div>{user.displayName || user.email?.split('@')[0] || 'Beheerder'} · Beheerder</div></div>
    </header>
    {section === 'all-announcements' && <label className="pulse-system-search" htmlFor="pulse-announcement-search"><Search size={20} aria-hidden="true" /><input id="pulse-announcement-search" type="search" value={announcementSearch} onChange={(event) => setAnnouncementSearch(event.target.value)} placeholder="Zoek in aankondigingen" /></label>}
    <div className="pulse-admin-content">
      {section === 'overview' && <section className="pulse-admin-card pulse-admin-overview" aria-labelledby="pulse-admin-overview-title">
        <div className="pulse-admin-card-heading"><Home size={20} aria-hidden="true" /><div><h2 id="pulse-admin-overview-title">Overzicht</h2><p>De actuele stand van officiële Pulse-aankondigingen.</p></div></div>
        <div className="pulse-admin-stat-grid"><div><span>Concepten</span><strong>{drafts.length}</strong></div><div><span>Gepland</span><strong>{planned.length}</strong></div><div><span>Verzonden</span><strong>{publishedItems.length}</strong></div></div>
      </section>}
      {section === 'planning' && <section className="pulse-admin-card pulse-admin-placeholder"><Calendar size={30} aria-hidden="true" /><h2>Planning</h2>{planned.length ? <ul className="pulse-admin-data-list">{planned.map((item) => <li key={item.id}><div><strong>{item.title}</strong><small>Ingepland voor {dateText(item.scheduledAt)}</small></div><div className="pulse-admin-plan-actions"><button type="button" onClick={() => cancelSchedule(item, true)}>Wijzigen</button><button type="button" onClick={() => cancelSchedule(item)}>Annuleren</button></div></li>)}</ul> : <p>Er zijn nog geen ingeplande aankondigingen.</p>}</section>}
      {section === 'audit' && <section className="pulse-admin-card pulse-admin-placeholder"><History size={30} aria-hidden="true" /><h2>Auditlog</h2>{loadingAdminData ? <p>Auditlog laden…</p> : auditEntries.length ? <ul className="pulse-admin-data-list">{auditEntries.map((entry) => <li key={entry.id}><div><strong>{auditDescription(entry)}</strong><small>{entry.title} · {dateText(entry.createdAt)}</small></div></li>)}</ul> : <p>Nog geen beheerdersacties.</p>}</section>}
      {section === 'announcements' && <><section className="pulse-admin-stat-grid pulse-admin-dashboard-stats" aria-label="Aankondigingsstatistieken">
        <button type="button" className="pulse-admin-stat-card" onClick={() => { setAnnouncementSearch(''); setAnnouncementStatusFilter('draft'); setSection('all-announcements'); }} aria-label={`Bekijk ${drafts.length} concepten`}><span className="pulse-admin-stat-icon"><Message size={23} /></span><span>Concepten</span><strong>{drafts.length}</strong></button>
        <button type="button" className="pulse-admin-stat-card pulse-admin-stat-card--planned" onClick={() => { setAnnouncementSearch(''); setAnnouncementStatusFilter('scheduled'); setSection('all-announcements'); }} aria-label={`Bekijk ${planned.length} geplande aankondigingen`}><span className="pulse-admin-stat-icon pulse-admin-stat-icon--planned"><Calendar size={23} /></span><span>Gepland</span><strong>{planned.length}</strong></button>
        <button type="button" className="pulse-admin-stat-card" onClick={() => { setAnnouncementSearch(''); setAnnouncementStatusFilter('published'); setSection('all-announcements'); }} aria-label={`Bekijk ${publishedItems.length} verzonden aankondigingen`}><span className="pulse-admin-stat-icon"><Send size={23} /></span><span>Verzonden</span><strong>{publishedItems.length}</strong></button>
      </section>
      <section className="pulse-admin-card pulse-admin-compose-card" aria-labelledby="pulse-admin-new-title">
        <div className="pulse-admin-compose-heading"><Sparkles size={25} aria-hidden="true" /><h2 id="pulse-admin-new-title">Nieuwe aankondiging</h2></div>
        <div className="pulse-admin-ai-prompt">
          <span aria-hidden="true">AI</span>
          <textarea id="pulse-announcement-prompt" aria-label="Onderwerp of instructie voor ChatGPT" value={prompt} onChange={(event) => setPrompt(event.target.value)} placeholder="Maak een veiligheidstip voor ouders" />
        </div>
        <button type="button" className="btn-primary" disabled={generating || prompt.trim().length < 3} onClick={generateDraft}><Sparkles size={18} aria-hidden="true" />{generating ? 'ChatGPT schrijft…' : 'Concept maken'}</button>
        <p className="pulse-admin-assistant-note">Controleer en bewerk elk concept voordat je publiceert.</p>
        {generationError && <div className="pulse-admin-preview-status pulse-admin-preview-status--error" role="alert">{generationError}</div>}
      </section>
      {draft && <section className="pulse-admin-card pulse-admin-preview" aria-labelledby="pulse-admin-preview-title">
        <div className="pulse-admin-card-heading"><Shield size={20} aria-hidden="true" /><div><h2 id="pulse-admin-preview-title">{draft.editingAnnouncementId ? 'Aankondiging wijzigen' : 'Concept controleren'}</h2><p>{draft.editingAnnouncementId ? 'Wijzigingen worden pas na publicatie doorgevoerd.' : 'Nog niet gepubliceerd.'}</p></div><button type="button" className="pulse-admin-preview-close" aria-label="Concept sluiten" onClick={() => { setDraft(null); setScheduleAt(''); setPublishResult(null); setImageGenerationError(null); }}><XIcon size={21} /></button></div>
        <label htmlFor="pulse-announcement-title">Titel</label>
        <input id="pulse-announcement-title" value={draft.title} onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))} />
        <label htmlFor="pulse-announcement-body">Bericht</label>
        <textarea id="pulse-announcement-body" value={draft.body} onChange={(event) => setDraft((current) => ({ ...current, body: event.target.value }))} />
        <label id="pulse-announcement-type-label" htmlFor="pulse-announcement-type">Type aankondiging</label>
        <AnnouncementTypePicker value={draft.type || type} onChange={(nextType) => { setType(nextType); setDraft((current) => ({ ...current, type: nextType })); }} />
        <label id="pulse-announcement-audience-label" htmlFor="pulse-announcement-audience">Doelgroep</label>
        <AudiencePicker value={draft.audience || 'all'} onChange={(audience) => setDraft((current) => ({ ...current, audience }))} />
        <p className="pulse-admin-assistant-note">Alleen accounts in deze doelgroep zien de officiële aankondiging en ontvangen, volgens hun meldingsvoorkeur, een pushmelding.</p>
        <div className="pulse-admin-image-actions">
          <button type="button" className="btn-secondary" disabled={generatingImage} onClick={generateImage}><Sparkles size={16} aria-hidden="true" />{generatingImage ? 'ChatGPT tekent…' : 'Afbeelding maken met ChatGPT'}</button>
          {draft.imageUrl && <button type="button" className="btn-secondary" onClick={() => setDraft((current) => ({ ...current, imageUrl: '', imagePath: '' }))}>Afbeelding verwijderen</button>}
        </div>
        {draft.imageUrl && <img className="pulse-admin-image-preview" src={draft.imageUrl} alt="Door ChatGPT gemaakte illustratie voor deze aankondiging" />}
        <p className="pulse-admin-assistant-note">ChatGPT maakt één passende illustratie op lage kwaliteit. Controleer hem voordat je publiceert.</p>
        {imageGenerationError && <p className="pulse-admin-image-error" role="alert">{imageGenerationError}</p>}
        {!draft.editingAnnouncementId && <><label htmlFor="pulse-announcement-schedule">Inplannen</label><input id="pulse-announcement-schedule" type="datetime-local" min={localDateTimeValue(new Date(Date.now() + 60 * 1000))} value={scheduleAt} onChange={(event) => setScheduleAt(event.target.value)} /></>}
        <div className="pulse-admin-preview-actions"><button type="button" className="btn-secondary pulse-admin-delete-draft" disabled={publishing} onClick={() => setConfirmDeleteDraft(true)}>{draft.editingAnnouncementId ? 'Annuleren' : 'Verwijderen'}</button>{!draft.editingAnnouncementId && <button type="button" className="btn-secondary" disabled={publishing || !scheduleAt || !draft.title.trim() || !draft.body.trim()} onClick={() => { setPublishIntent('schedule'); setShowPublishPreview(true); }}>Inplannen</button>}<button type="button" className="btn-secondary" disabled={publishing || !draft.title.trim() || !draft.body.trim()} onClick={() => { setPublishIntent('publish'); setShowPublishPreview(true); }}>Voorvertoning</button><button type="button" className="btn-primary" disabled={publishing || !draft.title.trim() || !draft.body.trim()} onClick={() => { setPublishIntent('publish'); setShowPublishConfirmation(true); }}>Publiceren</button></div>
        {draft.editingAnnouncementId && <p className="pulse-admin-correction-note">Je wijzigt een bestaand officieel bericht. Bij publicatie blijft de oorspronkelijke datum staan en zien gebruikers “Gewijzigd op”.</p>}
        {publishResult?.ok && <div className="pulse-admin-preview-status" role="status">{publishResult.saved ? 'Concept veilig opgeslagen.' : publishResult.scheduled ? 'Aankondiging ingepland.' : publishResult.cancelled ? 'Planning geannuleerd; het concept is bewaard.' : publishResult.corrected ? `Aankondiging gewijzigd. Push verstuurd naar ${publishResult.sentCount} van ${publishResult.recipientCount} gebruikers met aankondigingsmeldingen.` : publishResult.retracted ? 'Aankondiging ingetrokken.' : `Gepubliceerd. Push verstuurd naar ${publishResult.sentCount} van ${publishResult.recipientCount} gebruikers met aankondigingsmeldingen.`}</div>}
        {publishResult && !publishResult.ok && <div className="pulse-admin-preview-status pulse-admin-preview-status--error" role="alert">Publiceren mislukt: {publishResult.message}</div>}
      </section>}
      <section className="pulse-admin-card pulse-admin-recent" aria-labelledby="pulse-admin-recent-title"><div className="pulse-admin-compose-heading"><Campaign size={25} aria-hidden="true" /><h2 id="pulse-admin-recent-title">Recente aankondigingen</h2></div>{recentAnnouncements.length ? <ul>{recentAnnouncements.slice(0, 4).map(announcementRow)}</ul> : <p className="pulse-admin-empty">Nog geen recente aankondigingen.</p>}<button type="button" className="pulse-admin-view-all" onClick={() => { setAnnouncementSearch(''); setAnnouncementStatusFilter('all'); setSection('all-announcements'); }}>Bekijk alle aankondigingen <ChevronRight size={19} aria-hidden="true" /></button></section>
      </>}
      {section === 'all-announcements' && <section className="pulse-admin-all-announcements" aria-labelledby="pulse-admin-all-title">
        <div className="pulse-admin-all-heading"><div><h2 id="pulse-admin-all-title">{announcementStatusFilter === 'draft' ? 'Concepten' : announcementStatusFilter === 'scheduled' ? 'Geplande aankondigingen' : announcementStatusFilter === 'published' ? 'Verzonden aankondigingen' : 'Aankondigingen'}</h2><p>{announcementStatusFilter === 'draft' ? 'Alle opgeslagen concepten.' : announcementStatusFilter === 'scheduled' ? 'Alle ingeplande aankondigingen.' : announcementStatusFilter === 'published' ? 'Alle verzonden aankondigingen.' : 'Alle officiële Pulse-aankondigingen.'}</p></div></div>
        <section className="pulse-admin-card pulse-admin-recent" aria-label="Alle aankondigingen">{searchedAnnouncements.length ? <ul>{searchedAnnouncements.map(announcementRow)}</ul> : <p className="pulse-admin-empty">Geen aankondigingen gevonden.</p>}</section>
      </section>}
    </div>
    {confirmDeleteDraft && <PulseConfirmSheet
      title="Concept verwijderen"
      description="Weet je zeker dat je dit concept wilt verwijderen? Dit kan niet ongedaan worden gemaakt."
      onClose={() => setConfirmDeleteDraft(false)}
      actions={[{ label: 'Concept verwijderen', pendingLabel: 'Verwijderen…', icon: Trash2, tone: 'danger', onSelect: deleteDraft }]}
    />}
    {retractCandidate && <PulseConfirmSheet
      title="Aankondiging intrekken"
      description="Weet je zeker dat je deze aankondiging wilt intrekken?"
      onClose={() => setRetractCandidate(null)}
      actions={[{ label: 'Aankondiging intrekken', pendingLabel: 'Intrekken…', icon: Trash2, tone: 'danger', onSelect: () => retractAnnouncement(retractCandidate) }]}
    />}
    {pinCandidate && <PulseConfirmSheet
      title={pinCandidate.pinned ? 'Aankondiging vastzetten' : 'Aankondiging losmaken'}
      description={pinCandidate.pinned ? 'Deze aankondiging komt bovenaan de Pulse-chat. Een eerder vastgezette aankondiging wordt losgemaakt.' : 'Deze aankondiging staat niet langer bovenaan de Pulse-chat.'}
      onClose={() => setPinCandidate(null)}
      actions={[{ label: pinCandidate.pinned ? 'Vastzetten' : 'Losmaken', pendingLabel: 'Bezig…', icon: Pin, tone: 'primary', onSelect: () => setAnnouncementPinned(pinCandidate.item, pinCandidate.pinned) }]}
    />}
    {(showPublishPreview || showPublishConfirmation) && draft && <div className="pulse-admin-dialog-backdrop" role="presentation">
      <section className="pulse-admin-publish-dialog" role="dialog" aria-modal="true" aria-labelledby="pulse-admin-publish-dialog-title">
        <div className="pulse-admin-dialog-heading"><div><h2 id="pulse-admin-publish-dialog-title">{showPublishConfirmation ? (publishIntent === 'schedule' ? 'Planning bevestigen' : draft.editingAnnouncementId ? 'Wijziging bevestigen' : 'Publicatie bevestigen') : 'Voorvertoning'}</h2><p>Zo ziet deze aankondiging eruit voor gebruikers.</p></div><button type="button" className="pulse-admin-dialog-close" aria-label="Sluiten" onClick={() => { setShowPublishPreview(false); setShowPublishConfirmation(false); }}>×</button></div>
        <div className="pulse-admin-output-preview">
          <div className="pulse-admin-output-label">Officiële Pulse-chat</div>
          <article className="pulse-system-message pulse-admin-chat-preview"><div className="pulse-system-message-meta"><AnnouncementTypeBadge value={draft.type || type} /><span>Nu</span></div>{draft.imageUrl && <img className="pulse-system-message-image" src={draft.imageUrl} alt="Voorbeeld van aankondigingsafbeelding" />}<strong>{draft.title}</strong><p>{draft.body}</p></article>
          <div className="pulse-admin-output-label">Pushmelding</div>
          <article className="pulse-admin-notification-preview"><img src="/logo192.png" alt="" /><div><strong>Pulse</strong><span>{draft.title}</span><small>Alleen voor gebruikers die aankondigingsmeldingen hebben toegestaan.</small></div></article>
        </div>
        {showPublishConfirmation && <div className="pulse-admin-confirmation-copy"><Shield size={18} aria-hidden="true" /><p>{publishIntent === 'schedule' ? `Dit bericht wordt ingepland voor ${new Intl.DateTimeFormat('nl-NL', { dateStyle: 'full', timeStyle: 'short' }).format(new Date(scheduleAt))}. Op dat moment verschijnt het in de officiële Pulse-chat en volgt de pushmelding.` : draft.editingAnnouncementId ? 'Met publiceren wordt dit bestaande bericht bijgewerkt. De oorspronkelijke publicatiedatum en likes blijven behouden; gebruikers zien “Gewijzigd op”.' : 'Met publiceren verschijnt het bericht in de officiële Pulse-chat en wordt een pushmelding verstuurd volgens de meldingsvoorkeuren.'} <strong>Doelgroep: {ANNOUNCEMENT_AUDIENCES.find((audience) => audience.value === (draft.audience || 'all'))?.label || 'Alle accounts'}.</strong></p></div>}
        <div className="pulse-admin-dialog-actions"><button type="button" className="btn-secondary" disabled={publishing} onClick={() => { setShowPublishPreview(false); setShowPublishConfirmation(false); }}>Terug</button>{showPublishConfirmation ? <button type="button" className="btn-primary" disabled={publishing} onClick={publishIntent === 'schedule' ? scheduleDraft : publishDraft}>{publishing ? 'Bevestigen…' : publishIntent === 'schedule' ? 'Ja, plan in' : 'Ja, publiceer nu'}</button> : <button type="button" className="btn-primary" onClick={() => { setShowPublishPreview(false); setShowPublishConfirmation(true); }}>Doorgaan naar bevestigen</button>}</div>
      </section>
    </div>}
  </section>;
}
