const PROXY_HOSTS = [
  'static.wikia.nocookie.net',
  'storage.googleapis.com',
  'images.pricecharting.com',
  'upload.wikimedia.org',
];

export function proxyCoverUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (PROXY_HOSTS.some(h => parsed.hostname === h || parsed.hostname.endsWith('.' + h))) {
      return `/api/cover-proxy?url=${encodeURIComponent(url)}`;
    }
  } catch {
    return null;
  }
  return url;
}

export function proxyHeroCoverUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const bumped = url.replace('/120.jpg', '/240.jpg');
  return proxyCoverUrl(bumped);
}
