import React, { useEffect, useRef, useState } from 'react';
import { Check, XIcon } from './Icons';

export default function AccountDisplayNameEditor({ currentName, busy, onSave }) {
  const [draft, setDraft] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const inputRef = useRef(null);
  const sectionRef = useRef(null);
  const focusTimerRef = useRef(null);
  const restoreFocusScrollRef = useRef(null);
  const focusScrollPositionRef = useRef(null);
  const normalized = draft.trim();
  const hasChanges = Boolean(normalized) && normalized !== currentName.trim();
  const canSave = hasChanges && !busy && !saving;

  useEffect(() => () => {
    window.clearTimeout(focusTimerRef.current);
    window.visualViewport?.removeEventListener('resize', restoreFocusScrollRef.current);
  }, []);

  const rememberFocusScroll = () => {
    const scrollArea = sectionRef.current?.closest('.profile-page-scroll-content');
    focusScrollPositionRef.current = scrollArea ? scrollArea.scrollTop : null;
  };

  const handleFocus = () => {
    window.clearTimeout(focusTimerRef.current);
    window.visualViewport?.removeEventListener('resize', restoreFocusScrollRef.current);
    const scrollArea = sectionRef.current?.closest('.profile-page-scroll-content');
    if (!scrollArea) return;
    const initialScroll = focusScrollPositionRef.current ?? scrollArea.scrollTop;
    focusScrollPositionRef.current = null;
    const restoreScroll = () => {
      if (document.activeElement === inputRef.current) scrollArea.scrollTop = initialScroll;
    };
    restoreFocusScrollRef.current = restoreScroll;
    window.visualViewport?.addEventListener('resize', restoreScroll);
    restoreScroll();
    // Keep the existing position while Android animates the keyboard, then
    // release it so the page remains normally scrollable.
    focusTimerRef.current = window.setTimeout(() => {
      restoreScroll();
      window.visualViewport?.removeEventListener('resize', restoreScroll);
      restoreFocusScrollRef.current = null;
    }, 700);
  };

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
    <section ref={sectionRef} className="account-page-section account-display-name-section">
      <label className="profile-settings-field-label" htmlFor="account-display-name">Weergavenaam wijzigen</label>
      <form className="account-display-name-form" onSubmit={submit}>
        <input
          id="account-display-name"
          ref={inputRef}
          className="form-input"
          type="text"
          placeholder={currentName}
          value={draft}
          onPointerDown={rememberFocusScroll}
          onFocus={handleFocus}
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
