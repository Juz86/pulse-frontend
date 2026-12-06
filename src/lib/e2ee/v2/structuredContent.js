const MARKER = 'pulse_e2ee_content';
export const STRUCTURED_CONTENT_VERSION = 1;

function validId(value) {
  return typeof value === 'string' && /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(value);
}

export function encodeStructuredTextContent({ text, replyTo = null, mentions = [] } = {}) {
  if (typeof text !== 'string' || !text.trim()) throw new Error('v2_structured_text_required');
  const replyToMessageId = replyTo?.messageId || replyTo?.id || null;
  if (replyToMessageId !== null && !validId(replyToMessageId)) throw new Error('v2_structured_reply_invalid');
  const normalizedMentions = [...new Set(mentions.filter(validId))];
  return JSON.stringify({
    marker: MARKER,
    version: STRUCTURED_CONTENT_VERSION,
    type: 'text',
    text: text.trim(),
    replyToMessageId,
    mentions: normalizedMentions,
  });
}

export function decodeStructuredTextContent(plaintext) {
  try {
    const parsed = JSON.parse(plaintext);
    if (parsed?.marker !== MARKER || parsed?.version !== STRUCTURED_CONTENT_VERSION || parsed?.type !== 'text') return null;
    if (typeof parsed.text !== 'string' || !parsed.text.trim()) return null;
    if (parsed.replyToMessageId !== null && parsed.replyToMessageId !== undefined && !validId(parsed.replyToMessageId)) return null;
    if (!Array.isArray(parsed.mentions) || parsed.mentions.some((value) => !validId(value))) return null;
    return {
      text: parsed.text,
      replyTo: parsed.replyToMessageId ? { messageId: parsed.replyToMessageId } : null,
      mentions: [...new Set(parsed.mentions)],
    };
  } catch {
    return null;
  }
}

export function encodeStructuredContactContent(contact = {}) {
  const name = typeof contact.name === 'string' ? contact.name.trim() : '';
  if (!name) throw new Error('v2_structured_contact_invalid');
  return JSON.stringify({
    marker: MARKER,
    version: STRUCTURED_CONTENT_VERSION,
    type: 'contact',
    contact: { uid: validId(contact.uid) ? contact.uid : null, name, email: typeof contact.email === 'string' ? contact.email : '' },
  });
}

export function decodeStructuredContent(plaintext) {
  const text = decodeStructuredTextContent(plaintext);
  if (text) return { type: 'text', ...text };
  const reaction = decodeStructuredReactionContent(plaintext);
  if (reaction) return { type: 'reaction', ...reaction };
  const edit = decodeStructuredEditContent(plaintext);
  if (edit) return { type: 'edit', ...edit };
  try {
    const parsed = JSON.parse(plaintext);
    if (parsed?.marker !== MARKER || parsed?.version !== STRUCTURED_CONTENT_VERSION || parsed?.type !== 'contact') return null;
    if (!parsed.contact || typeof parsed.contact.name !== 'string' || !parsed.contact.name.trim()) return null;
    return { type: 'contact', text: `Contactpersoon: ${parsed.contact.name.trim()}`, sharedContact: { uid: validId(parsed.contact.uid) ? parsed.contact.uid : null, name: parsed.contact.name.trim(), email: typeof parsed.contact.email === 'string' ? parsed.contact.email : '' }, replyTo: null, mentions: [] };
  } catch { return null; }
}

export function encodeStructuredReactionContent({ messageId, emoji } = {}) {
  if (!validId(messageId) || typeof emoji !== 'string' || !emoji.trim() || emoji.length > 16) {
    throw new Error('v2_structured_reaction_invalid');
  }
  return JSON.stringify({ marker: MARKER, version: STRUCTURED_CONTENT_VERSION, type: 'reaction', messageId, emoji: emoji.trim() });
}

export function decodeStructuredReactionContent(plaintext) {
  try {
    const parsed = JSON.parse(plaintext);
    if (parsed?.marker !== MARKER || parsed?.version !== STRUCTURED_CONTENT_VERSION || parsed?.type !== 'reaction') return null;
    if (!validId(parsed.messageId) || typeof parsed.emoji !== 'string' || !parsed.emoji.trim() || parsed.emoji.length > 16) return null;
    return { messageId: parsed.messageId, emoji: parsed.emoji.trim() };
  } catch { return null; }
}

export function encodeStructuredEditContent({ messageId, text } = {}) {
  if (!validId(messageId) || typeof text !== 'string' || !text.trim()) throw new Error('v2_structured_edit_invalid');
  return JSON.stringify({ marker: MARKER, version: STRUCTURED_CONTENT_VERSION, type: 'edit', messageId, text: text.trim() });
}

export function decodeStructuredEditContent(plaintext) {
  try {
    const parsed = JSON.parse(plaintext);
    if (parsed?.marker !== MARKER || parsed?.version !== STRUCTURED_CONTENT_VERSION || parsed?.type !== 'edit') return null;
    if (!validId(parsed.messageId) || typeof parsed.text !== 'string' || !parsed.text.trim()) return null;
    return { messageId: parsed.messageId, text: parsed.text.trim() };
  } catch { return null; }
}
