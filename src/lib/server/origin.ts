import { env } from './env';

/** Production origin when SITE_URL is configured, otherwise the origin of the current request. */
export function getOrigin(url: URL): string {
  const configured = env('SITE_URL').trim().replace(/\/+$/, '');
  if (configured) return configured;
  return url.origin;
}

/** Absolute URL for a site-relative path (pass through absolute URLs and anchors). */
export function absoluteUrl(pathOrUrl: string, origin: string): string {
  if (/^[a-z][a-z0-9+.-]*:/i.test(pathOrUrl)) return pathOrUrl;
  try {
    return new URL(pathOrUrl, origin.endsWith('/') ? origin : `${origin}/`).href;
  } catch {
    return origin;
  }
}
