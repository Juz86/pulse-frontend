import { useLayoutEffect, useRef } from 'react';

/** Follow locally sent messages after React has placed them in the scroll area. */
export default function useScrollNewSentMessage({ conversationId, messages, currentUserId, areaRef }) {
  const previous = useRef({ conversationId: null, key: null });

  useLayoutEffect(() => {
    const last = messages[messages.length - 1];
    const key = last?._key || last?.id || null;
    const sameConversation = previous.current.conversationId === conversationId;
    const isNew = key && key !== previous.current.key;
    previous.current = { conversationId, key };

    if (!sameConversation || !isNew || last?.senderId !== currentUserId || !last?.id?.startsWith('temp-')) return;
    const area = areaRef.current;
    if (!area) return;
    const container = area.closest?.('.chat-main');
    const composer = container?.querySelector('.chat-input-area');
    if (composer) container.style.setProperty('--chat-floating-composer-height', `${composer.getBoundingClientRect().height}px`);
    area.scrollTo({ top: area.scrollHeight, behavior: 'instant' });
  }, [areaRef, conversationId, currentUserId, messages]);
}
