const encoder = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null;

export const formatStorageBytes = (bytes = 0) => {
  const safeBytes = Number.isFinite(bytes) && bytes > 0 ? bytes : 0;
  if (safeBytes < 1024) return `${safeBytes} B`;
  if (safeBytes < 1024 * 1024) return `${Math.round(safeBytes / 1024)} KB`;
  return `${(safeBytes / (1024 * 1024)).toFixed(safeBytes >= 100 * 1024 * 1024 ? 0 : 1)} MB`;
};

export const stringStorageBytes = (value = '') => {
  const text = String(value);
  return encoder ? encoder.encode(text).length : text.length * 2;
};

const isMediaResponse = (response, url = '') => {
  const contentType = response?.headers?.get?.('content-type') || '';
  return /^(image|audio|video)\//i.test(contentType)
    || /\.(avif|gif|jpe?g|png|webp|heic|mp3|m4a|ogg|wav|mp4|mov|webm)(?:$|[?#])/i.test(url);
};

const readLocalStorageBytes = () => {
  if (typeof window === 'undefined' || !window.localStorage) return 0;
  let total = 0;
  try {
    for (let index = 0; index < window.localStorage.length; index += 1) {
      const key = window.localStorage.key(index);
      if (!key) continue;
      total += stringStorageBytes(key) + stringStorageBytes(window.localStorage.getItem(key) || '');
    }
  } catch (_) {
    // Storage may be disabled by a browser privacy setting. The page still
    // remains usable; it simply cannot report this small local portion.
  }
  return total;
};

const readCacheStorageBytes = async () => {
  if (typeof caches === 'undefined') return { totalBytes: 0, mediaBytes: 0 };
  let totalBytes = 0;
  let mediaBytes = 0;
  try {
    const cacheNames = await caches.keys();
    await Promise.all(cacheNames.map(async (cacheName) => {
      const cache = await caches.open(cacheName);
      const requests = await cache.keys();
      await Promise.all(requests.map(async (request) => {
        try {
          const response = await cache.match(request);
          if (!response) return;
          const size = (await response.clone().blob()).size || 0;
          totalBytes += size;
          if (isMediaResponse(response, request.url)) mediaBytes += size;
        } catch (_) {
          // An opaque or already-evicted response cannot be measured. It is
          // safe to leave it out of the estimate.
        }
      }));
    }));
  } catch (_) {
    // Cache Storage is optional in WebViews and browsers.
  }
  return { totalBytes, mediaBytes };
};

/**
 * Measures browser/WebView storage without reading message contents or keys.
 * The browser provides one aggregate figure for IndexedDB, local storage and
 * cache; the cache/media figures are measured separately for a useful split.
 */
export const getPulseStorageReport = async () => {
  const localBytes = readLocalStorageBytes();
  const { totalBytes: cacheTotalBytes, mediaBytes } = await readCacheStorageBytes();
  let totalBytes = localBytes + cacheTotalBytes;

  try {
    const estimate = typeof navigator !== 'undefined'
      ? await navigator.storage?.estimate?.()
      : null;
    if (Number.isFinite(estimate?.usage)) totalBytes = Math.max(totalBytes, estimate.usage);
  } catch (_) {
    // The detailed fallback above remains available.
  }

  const cacheBytes = Math.max(0, cacheTotalBytes - mediaBytes);
  const chatDataBytes = Math.max(0, totalBytes - cacheTotalBytes);
  return {
    totalBytes,
    mediaBytes,
    cacheBytes,
    chatDataBytes,
    localBytes,
  };
};

/**
 * Clears only disposable browser/WebView Cache Storage. IndexedDB, local
 * storage, messages, drafts and all E2EE identity/session keys are untouched.
 */
export const clearPulseSafeCache = async () => {
  const before = await readCacheStorageBytes();
  if (typeof caches !== 'undefined') {
    const cacheNames = await caches.keys();
    await Promise.all(cacheNames.map((cacheName) => caches.delete(cacheName)));
  }
  return before.totalBytes;
};
