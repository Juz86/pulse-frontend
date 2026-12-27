import { getMessageDisplayText } from './e2ee/messageModel';

/** Newest matches first, matching the in-conversation search navigator. */
export function getConversationSearchMatches(messages, query) {
  const term = String(query || '').trim().toLocaleLowerCase();
  if (!term) return [];
  return messages.filter((message) => getMessageDisplayText(message).toLocaleLowerCase().includes(term)).slice().reverse();
}
