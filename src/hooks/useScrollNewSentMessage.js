import { useEffect, useLayoutEffect, useRef } from 'react';

/** Follow locally sent messages after React has placed them in the scroll area. */
export default function useScrollNewSentMessage({ conversationId, messages, currentUserId, areaRef }) {
  const previous = useRef({ conversationId: null, key: null });
  const stopFollowing = useRef(() => {});

  useEffect(() => () => stopFollowing.current(), [conversationId]);

  useLayoutEffect(() => {
    const last = messages[messages.length - 1];
    const key = last?._key || last?.id || null;
    const sameConversation = previous.current.conversationId === conversationId;
    const isNew = key && key !== previous.current.key;
    previous.current = { conversationId, key };

    if (!sameConversation || !isNew || last?.senderId !== currentUserId || !last?.id?.startsWith('temp-')) return;
    const area = areaRef.current;
    if (!area) return;
    stopFollowing.current();
    const container = area.closest?.('.chat-main');
    const composer = container?.querySelector('.chat-input-area');
    const align = () => {
      if (composer) container.style.setProperty('--chat-floating-composer-height', `${composer.getBoundingClientRect().height}px`);
      area.scrollTo({ top: area.scrollHeight, behavior: 'instant' });
    };
    align();

    // The Android keyboard and floating composer can resize after sending.
    // Follow those changes briefly, unless the user starts scrolling instead.
    let resizeTimer;
    const scheduleAlign = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(align, 80);
    };
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(scheduleAlign) : null;
    observer?.observe(area);
    if (composer) observer?.observe(composer);
    window.addEventListener('resize', scheduleAlign);
    window.visualViewport?.addEventListener('resize', scheduleAlign);
    const stop = () => {
      window.clearTimeout(resizeTimer);
      window.clearTimeout(expiry);
      observer?.disconnect();
      window.removeEventListener('resize', scheduleAlign);
      window.visualViewport?.removeEventListener('resize', scheduleAlign);
      area.removeEventListener?.('pointerdown', stop);
      area.removeEventListener?.('wheel', stop);
    };
    area.addEventListener?.('pointerdown', stop, { passive: true });
    area.addEventListener?.('wheel', stop, { passive: true });
    const expiry = window.setTimeout(stop, 2000);
    stopFollowing.current = stop;
  }, [areaRef, conversationId, currentUserId, messages]);
}
