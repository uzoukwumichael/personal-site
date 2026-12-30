import type { APIRoute } from 'astro';
import { getClientIp, json, rateLimit } from '../../lib/server/http';
import { searchSite } from '../../lib/server/search';

/** GET /api/search?q=...&limit=20 — JSON search across the whole site. */
export const GET: APIRoute = async ({ request, url, clientAddress }) => {
  const ip = getClientIp(request, clientAddress);
  const limit = rateLimit(`search:${ip}`, 90, 60 * 1000);
  if (!limit.ok) {
    return json({ ok: false, error: 'Too many searches just now. Give it a moment and try again.' }, 429, {
      'Retry-After': String(limit.retryAfter),
    });
  }

  const q = (url.searchParams.get('q') || '').slice(0, 120);
  const limitParam = Number(url.searchParams.get('limit') || '20');
  const cap = Number.isFinite(limitParam) ? Math.max(1, Math.min(50, Math.trunc(limitParam))) : 20;
  const result = searchSite(q, cap);
  return json({ ok: true, ...result });
};
