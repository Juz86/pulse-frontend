const PREFIX = 'pulse_forwarded_announcement:v1:';
const VALID_TYPES = new Set(['tip', 'storing', 'veiligheid', 'update', 'feature', 'nieuws', 'aankondiging']);

function safeText(value, maxLength) {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
}

export function serializeForwardedAnnouncement(item = {}) {
  const title = safeText(item.title, 240);
  const body = safeText(item.body, 8000);
  if (!title || !body) return '';
  const imageUrl = typeof item.imageUrl === 'string' && /^https:\/\//i.test(item.imageUrl)
    ? item.imageUrl.slice(0, 2048)
    : '';
  return `${PREFIX}${JSON.stringify({
    type: VALID_TYPES.has(item.type) ? item.type : 'aankondiging',
    title,
    body,
    imageUrl,
  })}`;
}

export function parseForwardedAnnouncement(value) {
  if (typeof value !== 'string' || !value.startsWith(PREFIX)) return null;
  try {
    const parsed = JSON.parse(value.slice(PREFIX.length));
    const title = safeText(parsed?.title, 240);
    const body = safeText(parsed?.body, 8000);
    if (!title || !body) return null;
    return {
      type: VALID_TYPES.has(parsed.type) ? parsed.type : 'aankondiging',
      title,
      body,
      imageUrl: typeof parsed.imageUrl === 'string' && /^https:\/\//i.test(parsed.imageUrl)
        ? parsed.imageUrl.slice(0, 2048)
        : '',
    };
  } catch {
    return null;
  }
}

export function getForwardedAnnouncementDisplayText(value) {
  const item = parseForwardedAnnouncement(value);
  return item ? `Doorgestuurd van Pulse: ${item.title}` : '';
}
