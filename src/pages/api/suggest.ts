import type { APIRoute } from 'astro';
import { getClientIp, json, rateLimit } from '../../lib/server/http';
import { suggestSite } from '../../lib/server/search';

/** GET /api/suggest?q=... — smart autocomplete suggestions for the search box. */
export const GET: APIRoute = async ({ request, url, clientAddress }) => {
  const ip = getClientIp(request, clientAddress);
  const limit = rateLimit(`suggest:${ip}`, 150, 60 * 1000);
  if (!limit.ok) {
    return json({ ok: false, error: 'Too many requests just now.' }, 429, { 'Retry-After': String(limit.retryAfter) });
  }

  const q = (url.searchParams.get('q') || '').slice(0, 80);
  const limitParam = Number(url.searchParams.get('limit') || '8');
  const cap = Number.isFinite(limitParam) ? Math.max(1, Math.min(10, Math.trunc(limitParam))) : 8;
  const suggestions = suggestSite(q, cap);
  return json({ ok: true, query: q.trim(), suggestions });
};
