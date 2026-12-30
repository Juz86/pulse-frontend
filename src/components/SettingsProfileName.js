import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, MagicEdit, PulseCloseIcon } from './Icons';

export default function SettingsProfileName({ name, editable, busy, onSave }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const triggerRef = useRef(null);
  const changed = Boolean(draft.trim()) && draft.trim() !== name.trim();

  useEffect(() => {
    if (!editing) return undefined;
    const handleClose = (event) => {
      if (event.type === 'keydown' && event.key !== 'Escape') return;
      if (event.type === 'pulse:sidebar-back' && event.detail) event.detail.handled = true;
      event.stopPropagation();
      if (saving || busy) return;
      setEditing(false);
      setError('');
    };
    document.addEventListener('keydown', handleClose, true);
    window.addEventListener('pulse:sidebar-back', handleClose, true);
    return () => {
      document.removeEventListener('keydown', handleClose, true);
      window.removeEventListener('pulse:sidebar-back', handleClose, true);
    };
  }, [editing, saving, busy]);

  const closeEditor = () => {
    if (busy || saving) return;
    setEditing(false);
    setError('');
    triggerRef.current?.focus();
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!changed || busy || saving) return;
    setSaving(true);
    setError('');
    try {
      if (await onSave(draft.trim())) setEditing(false);
      else setError('Opslaan is niet gelukt. Probeer het opnieuw.');
    } catch {
      setError('Opslaan is niet gelukt. Probeer het opnieuw.');
    } finally {
      setSaving(false);
    }
  };

  if (!editable) return <div className="contact-profile-name">{name}</div>;

  return (
    <div className="settings-child-name">
      <div className="contact-profile-name-row">
        <div className="contact-profile-name">{name}</div>
        <button ref={triggerRef} type="button" className="contact-profile-name-edit-trigger" aria-label="Weergavenaam wijzigen" title="Weergavenaam wijzigen" onClick={() => { setDraft(''); setError(''); setEditing(true); }}>
          <MagicEdit size={17} aria-hidden="true" />
        </button>
      </div>
      {editing && createPortal(
        <div className="settings-name-dialog-backdrop" data-sidebar-actions-menu onClick={(event) => { event.stopPropagation(); if (event.target === event.currentTarget) closeEditor(); }}>
          <section className="settings-name-dialog" role="dialog" aria-modal="true" aria-labelledby="settings-name-dialog-title" onClick={(event) => event.stopPropagation()} onKeyDown={(event) => {
            if (event.key !== 'Tab') return;
            const focusable = Array.from(event.currentTarget.querySelectorAll('button:not([disabled]), input:not([disabled])'));
            if (!focusable.length) return;
            const first = focusable[0];
            const last = focusable[focusable.length - 1];
            if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
            else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
          }}>
            <div className="settings-name-dialog__handle" aria-hidden="true" />
            <button type="button" className="settings-name-dialog__close" aria-label="Sluiten" title="Sluiten" disabled={busy || saving} onClick={closeEditor}><PulseCloseIcon size={22} aria-hidden="true" /></button>
            <h2 id="settings-name-dialog-title">Weergavenaam wijzigen</h2>
            <form className="settings-name-dialog__form" onSubmit={submit}>
              <input autoFocus className="form-input settings-name-dialog__input" aria-label="Weergavenaam" placeholder={name} value={draft} disabled={busy || saving} onChange={(event) => { setDraft(event.target.value); setError(''); }} />
              <button type="submit" className="settings-name-dialog__save" aria-label="Weergavenaam opslaan" title="Opslaan" disabled={!changed || busy || saving} aria-busy={saving}><Check size={23} aria-hidden="true" /></button>
            </form>
            {error && <p className="settings-child-name__error" role="alert">{error}</p>}
          </section>
        </div>, document.body,
      )}
    </div>
  );
}
