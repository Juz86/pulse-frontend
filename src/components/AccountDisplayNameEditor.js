import React, { useRef, useState } from 'react';
import { Check, XIcon } from './Icons';

export default function AccountDisplayNameEditor({ currentName, busy, onSave }) {
  const [draft, setDraft] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const inputRef = useRef(null);
  const normalized = draft.trim();
  const hasChanges = Boolean(normalized) && normalized !== currentName.trim();
  const canSave = hasChanges && !busy && !saving;

  const submit = async (event) => {
    event.preventDefault();
    if (!canSave) return;
    setMessage('');
    setSaving(true);
    try {
      const saved = await onSave(normalized);
      if (saved) {
        setDraft('');
        setMessage('Weergavenaam is gewijzigd.');
        inputRef.current?.blur();
      } else {
        setMessage('Weergavenaam wijzigen is niet gelukt. Probeer het opnieuw.');
      }
    } catch {
      setMessage('Weergavenaam wijzigen is niet gelukt. Probeer het opnieuw.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="account-page-section account-display-name-section">
      <label className="profile-settings-field-label" htmlFor="account-display-name">Weergavenaam wijzigen</label>
      <form className="account-display-name-form" onSubmit={submit}>
        <input
          id="account-display-name"
          ref={inputRef}
          className="form-input"
          type="text"
          placeholder={currentName}
          value={draft}
          onChange={(event) => { setDraft(event.target.value); setMessage(''); }}
          disabled={busy || saving}
          autoComplete="name"
        />
        {hasChanges && <>
          <button type="submit" className="account-display-name-action account-display-name-action--save" aria-label="Weergavenaam opslaan" title="Opslaan" disabled={!canSave}><Check size={22} aria-hidden="true" /></button>
          <button type="button" className="account-display-name-action account-display-name-action--cancel" aria-label="Naam wijzigen annuleren" title="Annuleren" disabled={busy || saving} onClick={() => { setDraft(''); setMessage(''); inputRef.current?.blur(); }}><XIcon size={22} aria-hidden="true" /></button>
        </>}
      </form>
      {message && <p className="account-display-name-message" role="status">{message}</p>}
    </section>
  );
}
