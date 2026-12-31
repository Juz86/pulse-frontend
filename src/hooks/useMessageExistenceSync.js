import { useEffect, useRef } from 'react';
import { BACKEND_URL } from '../services/socket';

export function persistedMessageIds(messages = []) {
  return [...new Set(messages.map((message) => message?.id).filter((id) => (
    typeof id === 'string' && id.length > 0 && id.length <= 500 && !id.includes('/')
    && !id.startsWith('temp-') && !id.startsWith('transient_')
  )))];
}

// Feeds can be partial or device-specific, so their absence is not evidence of
// deletion. Only an authenticated explicit existence check can prune history.
export default function useMessageExistenceSync({ user, socket, conversationId, messages, removeMessages }) {
  const stateRef = useRef({ user, conversationId, messages, removeMessages });
  stateRef.current = { user, conversationId, messages, removeMessages };
  const idsKey = JSON.stringify(persistedMessageIds(messages));

  useEffect(() => {
    if (!user?.uid || !conversationId) return undefined;
    let active = true;
    let timer;
    const check = async () => {
      const current = stateRef.current;
      if (!active || current.conversationId !== conversationId || document.visibilityState === 'hidden') return;
      const ids = persistedMessageIds(current.messages);
      if (!ids.length) return;
      try {
        const token = await current.user.getIdToken();
        const missing = [];
        for (let offset = 0; offset < ids.length; offset += 100) {
          const batch = ids.slice(offset, offset + 100);
          const response = await fetch(`${BACKEND_URL}/api/messages/${encodeURIComponent(conversationId)}/existence`, {
            method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: JSON.stringify({ messageIds: batch }),
          });
          if (!response.ok) return;
          const data = await response.json();
          if (!Array.isArray(data?.missingMessageIds)) return;
          const requested = new Set(batch);
          missing.push(...data.missingMessageIds.filter((id) => requested.has(id)));
        }
        if (active && stateRef.current.conversationId === conversationId && missing.length) {
          await stateRef.current.removeMessages(conversationId, missing);
        }
      } catch (error) {
        // Offline or unauthorized: preserve local messages and retry later.
        console.warn('[Pulse] Controle op verlopen berichten mislukt:', error?.message || error);
      }
    };
    const schedule = () => { clearTimeout(timer); timer = setTimeout(check, 250); };
    const onDeleted = ({ convId, msgId } = {}) => {
      if (convId && msgId) void stateRef.current.removeMessages(convId, [msgId]);
    };
    schedule();
    socket?.on('connect', schedule);
    socket?.on('message:deleted', onDeleted);
    window.addEventListener('online', schedule);
    window.addEventListener('focus', schedule);
    document.addEventListener('visibilitychange', schedule);
    const interval = setInterval(schedule, 60000);
    return () => {
      active = false;
      clearTimeout(timer);
      clearInterval(interval);
      socket?.off('connect', schedule);
      socket?.off('message:deleted', onDeleted);
      window.removeEventListener('online', schedule);
      window.removeEventListener('focus', schedule);
      document.removeEventListener('visibilitychange', schedule);
    };
  }, [user, socket, conversationId, idsKey]);
}
