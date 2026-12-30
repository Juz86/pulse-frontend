import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { ChevronDown, Search, XIcon } from './Icons';

export default function InlineConversationSearch({ query, setQuery, index, setIndex, count, hasMore, inputRef, onClose }) {
  const headerRef = useRef(null);
  const fieldRef = useRef(null);
  const navigationRef = useRef(null);
  const current = count ? Math.min(Math.max(index, 0), count - 1) : 0;

  useLayoutEffect(() => {
    const header = headerRef.current;
    const navigation = navigationRef.current;
    const container = header?.closest('.chat-main');
    if (!container || !header || !navigation) return undefined;
    const measure = () => {
      container.style.setProperty('--chat-inline-search-header-height', `${header.getBoundingClientRect().height}px`);
      container.style.setProperty('--chat-inline-search-nav-height', `${navigation.getBoundingClientRect().height}px`);
    };
    measure();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    observer?.observe(header);
    observer?.observe(navigation);
    window.addEventListener('resize', measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measure);
      container.style.removeProperty('--chat-inline-search-header-height');
      container.style.removeProperty('--chat-inline-search-nav-height');
    };
  }, []);

  useEffect(() => {
    inputRef.current?.focus();
    let outsidePress = null;
    const onPointerDown = (event) => {
      outsidePress = null;
      if (fieldRef.current?.contains(event.target) || navigationRef.current?.contains(event.target) || event.isPrimary === false) return;
      outsidePress = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
    };
    const onPointerMove = (event) => {
      if (!outsidePress || outsidePress.id !== event.pointerId) return;
      if (Math.hypot(event.clientX - outsidePress.x, event.clientY - outsidePress.y) > 10) outsidePress.moved = true;
    };
    const onPointerUp = (event) => {
      if (!outsidePress || outsidePress.id !== event.pointerId) return;
      const { x, y, moved } = outsidePress;
      outsidePress = null;
      if (!moved && Math.hypot(event.clientX - x, event.clientY - y) <= 10) onClose();
    };
    const onPointerCancel = () => { outsidePress = null; };
    const onKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      onClose();
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('pointermove', onPointerMove);
    document.addEventListener('pointerup', onPointerUp);
    document.addEventListener('pointercancel', onPointerCancel);
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerup', onPointerUp);
      document.removeEventListener('pointercancel', onPointerCancel);
      document.removeEventListener('keydown', onKeyDown, true);
    };
  }, [inputRef, onClose]);

  return <>
    <div className="conversation-inline-search__header" ref={headerRef} role="search" aria-label="Zoeken in gesprek">
      <div className="conversation-inline-search__field" ref={fieldRef}>
        <Search size={22} aria-hidden="true" />
        <input ref={inputRef} type="text" value={query} aria-label="Zoeken in gesprek" aria-controls="chat-messages-log" placeholder="Zoeken" onChange={(event) => { setQuery(event.target.value); setIndex(0); }} onKeyDown={(event) => {
          if (event.key === 'Enter' && count) { event.preventDefault(); setIndex(event.shiftKey ? Math.max(0, current - 1) : Math.min(count - 1, current + 1)); }
        }} />
        {query && <button type="button" className="conversation-inline-search__clear" aria-label="Zoekterm wissen" onClick={() => { setQuery(''); setIndex(0); inputRef.current?.focus(); }}><XIcon size={18} aria-hidden="true" /></button>}
      </div>
    </div>
    <div className="conversation-inline-search__navigation" ref={navigationRef}>
      <div className="conversation-inline-search__buttons">
        <button type="button" aria-label="Ouder resultaat" disabled={!count || current >= count - 1} onClick={() => setIndex(current + 1)}><ChevronDown className="conversation-inline-search__up" size={24} aria-hidden="true" /></button>
        <button type="button" aria-label="Nieuwer resultaat" disabled={!count || current <= 0} onClick={() => setIndex(current - 1)}><ChevronDown size={24} aria-hidden="true" /></button>
      </div>
      <span className="conversation-inline-search__count" role="status" aria-live="polite">{query.trim() ? (count ? `${current + 1} van ${count} ${hasMore ? 'geladen resultaten' : 'resultaten'}` : (hasMore ? 'Geen resultaten in geladen berichten' : 'Geen resultaten')) : 'Zoek in dit gesprek'}</span>
    </div>
  </>;
}
