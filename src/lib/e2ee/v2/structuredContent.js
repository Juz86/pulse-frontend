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
