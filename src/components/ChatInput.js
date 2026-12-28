// src/components/ChatInput.js
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { getSocket } from '../services/socket';
import { Send, PauseCircle, Smile } from '../components/Icons';
import { getMessageDisplayText } from '../lib/e2ee/messageModel';

const ChatInput = React.memo(function ChatInput({
  text,
  setText,
  editingMsg,
  setEditingMsg,
  editSubmitting = false,
  replyTo,
  setReplyTo,
  mentionSuggestions,
  setMentionSuggestions,
  mentionSelIdx,
  setMentionSelIdx,
  setPendingMentions,
  pausedFeatures,
  activeConv,
  user,
  contacts,
  textareaRef,
  activeConvRef,
  typingTimerRef,
  stopTyping,
  onSend,
  onFocus,
}) {
  const composingRef = useRef(false);
  const composerRef = useRef(null);
  const emojiButtonRef = useRef(null);
  const emojiPickerRef = useRef(null);
  useLayoutEffect(() => {
    const composer = composerRef.current;
    const container = composer?.closest('.chat-main');
    if (!composer || !container) return undefined;
    const updateHeight = () => container.style.setProperty('--chat-floating-composer-height', `${composer.getBoundingClientRect().height}px`);
    updateHeight();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateHeight) : null;
    observer?.observe(composer);
    window.addEventListener('resize', updateHeight);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', updateHeight);
      container.style.removeProperty('--chat-floating-composer-height');
    };
  }, []);
  const [emojiPickerOpen, setEmojiPickerOpen] = useState(false);
  useEffect(() => {
    if (!emojiPickerOpen) return undefined;
    const dismissOutside = (event) => {
      if (emojiButtonRef.current?.contains(event.target) || emojiPickerRef.current?.contains(event.target)) return;
      setEmojiPickerOpen(false);
    };
    const dismissOnEscape = (event) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      setEmojiPickerOpen(false);
      emojiButtonRef.current?.focus();
    };
    document.addEventListener('pointerdown', dismissOutside);
    document.addEventListener('keydown', dismissOnEscape, true);
    return () => {
      document.removeEventListener('pointerdown', dismissOutside);
      document.removeEventListener('keydown', dismissOnEscape, true);
    };
  }, [emojiPickerOpen]);
  const canSend = text.trim().length > 0;
  const typingDisplayName = user.displayName || user.email?.split('@')[0] || 'Iemand';

  const insertMention = useCallback((member) => {
    const cursorPos = textareaRef.current?.selectionStart ?? text.length;
    const textBefore = text.slice(0, cursorPos);
    const atMatch = textBefore.match(/@([^\s@]*)$/);
    if (!atMatch) return;
    const start = cursorPos - atMatch[0].length;
    const insertedMention = `@${member.displayName} `;
    const newText = text.slice(0, start) + insertedMention + text.slice(cursorPos);
    const nextCursorPos = start + insertedMention.length;
    setText(newText);
    setPendingMentions(prev =>
      prev.find(m => m.uid === member.uid) ? prev : [...prev, { uid: member.uid, displayName: member.displayName }]
    );
    setMentionSuggestions([]);
    const conv = activeConvRef.current;
    if (conv && newText.trim()) {
      const typingPayload = {
        convId: conv.id,
        conversationId: conv.id,
        name: typingDisplayName,
        displayName: typingDisplayName,
        typing: true,
      };
      getSocket()?.emit('typing:start', typingPayload);
      getSocket()?.emit('typing', typingPayload);
      clearTimeout(typingTimerRef.current);
      typingTimerRef.current = setTimeout(stopTyping, 2000);
    }
    setTimeout(() => {
      if (!textareaRef.current) return;
      textareaRef.current.focus();
      textareaRef.current.setSelectionRange(nextCursorPos, nextCursorPos);
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = Math.min(textareaRef.current.scrollHeight, 120) + 'px';
    }, 0);
  }, [text, typingDisplayName, setText, setPendingMentions, setMentionSuggestions, textareaRef, activeConvRef, typingTimerRef, stopTyping]);

  const insertEmoji = useCallback((emoji) => {
    const cursorPos = textareaRef.current?.selectionStart ?? text.length;
    const nextText = `${text.slice(0, cursorPos)}${emoji}${text.slice(cursorPos)}`;
    const nextCursorPos = cursorPos + emoji.length;
    setText(nextText);
    setEmojiPickerOpen(false);
    requestAnimationFrame(() => {
      textareaRef.current?.focus();
      textareaRef.current?.setSelectionRange(nextCursorPos, nextCursorPos);
    });
  }, [text, setText, textareaRef]);

  const handleKeyDown = useCallback((e) => {
    if (composingRef.current || e.nativeEvent?.isComposing) return;
    if (mentionSuggestions.length > 0) {
      if (e.key === 'ArrowDown') { e.preventDefault(); setMentionSelIdx(i => Math.min(i + 1, mentionSuggestions.length - 1)); return; }
      if (e.key === 'ArrowUp')   { e.preventDefault(); setMentionSelIdx(i => Math.max(i - 1, 0)); return; }
      if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); insertMention(mentionSuggestions[mentionSelIdx]); return; }
      if (e.key === 'Escape')    { setMentionSuggestions([]); return; }
    }
    if (e.key === 'Escape' && editingMsg && !editSubmitting) { setEditingMsg(null); setText(''); return; }
    if (e.key === 'Escape' && replyTo) { setReplyTo(null); return; }
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); onSend(); }
  }, [mentionSuggestions, mentionSelIdx, editingMsg, editSubmitting, replyTo, insertMention, setMentionSelIdx, setMentionSuggestions, setEditingMsg, setReplyTo, setText, onSend]);

  const handleTyping = useCallback((val) => {
    setText(val);
    if (activeConv?.isGroup) {
      const cursorPos = textareaRef.current?.selectionStart ?? val.length;
      const textBefore = val.slice(0, cursorPos);
      const atMatch = textBefore.match(/@([^\s@]*)$/);
      if (atMatch) {
        const query = atMatch[1].toLowerCase();
        const suggestions = (activeConv.members || [])
          .filter(uid => uid !== user.uid)
          .map(uid => {
            const displayName = activeConv.memberNames?.[uid] || uid;
            const contact = contacts.find(c => c.uid === uid);
            return { uid, displayName, photoURL: contact?.photoURL || null };
          })
          .filter(m => m.displayName.toLowerCase().includes(query));
        setMentionSuggestions(suggestions);
        setMentionSelIdx(0);
      } else {
        setMentionSuggestions([]);
      }
    }
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = Math.min(textareaRef.current.scrollHeight, 120) + 'px';
    }
    const conv = activeConvRef.current;
    if (!conv) return;
    if (!val.trim()) {
      setPendingMentions([]);
      clearTimeout(typingTimerRef.current);
      stopTyping();
      return;
    }
    const typingPayload = {
      convId: conv.id,
      conversationId: conv.id,
      name: typingDisplayName,
      displayName: typingDisplayName,
      typing: true,
    };
    getSocket()?.emit('typing:start', typingPayload);
    getSocket()?.emit('typing', typingPayload);
    clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(stopTyping, 2000);
  }, [activeConv, typingDisplayName, user.uid, contacts, setText, setPendingMentions, setMentionSuggestions, setMentionSelIdx, textareaRef, activeConvRef, typingTimerRef, stopTyping]);

  const textareaDescribedBy = [
    editingMsg ? 'chat-compose-editing' : null,
    replyTo ? 'chat-compose-reply' : null,
  ].filter(Boolean).join(' ') || undefined;

  return (
    <div className="chat-input-area" ref={composerRef}>
      {editingMsg && (
        <div className="reply-preview" id="chat-compose-editing" role="status" aria-live="polite">
          <div className="reply-preview-inner">
            <span className="reply-preview-name"><span aria-hidden="true">✏️ </span>Bewerken</span>
            <span className="reply-preview-text">{getMessageDisplayText(editingMsg)}</span>
          </div>
          <button type="button" className="reply-preview-close" aria-label="Bewerken annuleren" disabled={editSubmitting} onClick={() => { setEditingMsg(null); setText(''); }}><span aria-hidden="true">✕</span></button>
        </div>
      )}
      {replyTo && (
        <div className="reply-preview" id="chat-compose-reply" role="status" aria-live="polite">
          <div className="reply-preview-inner">
            <span className="reply-preview-name">{replyTo.senderName}</span>
            <span className="reply-preview-text">{getMessageDisplayText(replyTo)}</span>
          </div>
          <button type="button" className="reply-preview-close" aria-label="Antwoord annuleren" onClick={() => setReplyTo(null)}><span aria-hidden="true">✕</span></button>
        </div>
      )}
      {mentionSuggestions.length > 0 && (
        <div className="mention-popup" role="listbox" aria-label="Mention suggesties">
          {mentionSuggestions.map((m, i) => (
            <button
              key={m.uid}
              type="button"
              role="option"
              aria-selected={i === mentionSelIdx}
              className={`mention-item${i === mentionSelIdx ? ' selected' : ''}`}
              onMouseDown={e => { e.preventDefault(); insertMention(m); }}
            >
              <div className="mention-avatar">
                {m.photoURL
                  ? <img src={m.photoURL} alt="" aria-hidden="true" style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }} loading="lazy" />
                  : <span aria-hidden="true">{m.displayName?.[0]?.toUpperCase() || '?'}</span>
                }
              </div>
              <span className="mention-name">{m.displayName}</span>
            </button>
          ))}
        </div>
      )}
      {pausedFeatures.chat ? (
        <div className="chat-paused-notice" role="status" aria-live="polite">
          <PauseCircle size={16} style={{ flexShrink: 0 }} aria-hidden="true" />
          {' '}Chatten is gepauzeerd door je ouder.
        </div>
      ) : (
        <div className="input-row">
          <button
            type="button"
            className="composer-emoji-btn"
            ref={emojiButtonRef}
            aria-label="Emoji kiezen"
            aria-haspopup="dialog"
            aria-expanded={emojiPickerOpen}
            onClick={() => setEmojiPickerOpen((open) => !open)}
          >
            <Smile size={25} aria-hidden="true" />
          </button>
          {emojiPickerOpen && (
            <div className="composer-emoji-picker" ref={emojiPickerRef} role="dialog" aria-label="Emoji kiezen">
              {['😀', '😂', '❤️', '👍', '🎉', '😢', '😡', '🙏'].map((emoji) => (
                <button key={emoji} type="button" aria-label={`Voeg ${emoji} toe`} onClick={() => insertEmoji(emoji)}>{emoji}</button>
              ))}
            </div>
          )}
          <div className="chat-composer-field">
          <textarea
            ref={textareaRef}
            className="chat-textarea"
            rows={1}
            aria-label="Bericht invoeren"
            aria-describedby={textareaDescribedBy}
            placeholder="Typ een bericht"
            value={text}
            readOnly={editSubmitting}
            aria-busy={editSubmitting}
            onChange={e => handleTyping(e.target.value)}
            onFocus={onFocus}
            onKeyDown={handleKeyDown}
            onCompositionStart={() => { composingRef.current = true; }}
            onCompositionEnd={() => { composingRef.current = false; }}
          />
          </div>
          <button
            type="button"
            className="send-btn"
            aria-label={editSubmitting ? 'Bewerking opslaan' : 'Bericht versturen'}
            onPointerDown={(event) => {
              if (document.activeElement === textareaRef.current) event.preventDefault();
            }}
            onMouseDown={(event) => {
              if (document.activeElement === textareaRef.current) event.preventDefault();
            }}
            onClick={onSend}
            disabled={!canSend || editSubmitting}
          ><Send size={18} aria-hidden="true" /></button>
        </div>
      )}
    </div>
  );
});

export default ChatInput;
