import type { APIRoute } from 'astro';
import { adminConfigured, setAdminCookie, verifyPassword } from '../../../lib/server/auth';
import { getClientIp, json, rateLimit, readJson, resetRateLimit } from '../../../lib/server/http';

export const POST: APIRoute = async ({ request, cookies, clientAddress }) => {
  const ip = getClientIp(request, clientAddress);
  const key = `login:${ip}`;
  const limit = rateLimit(key, 8, 10 * 60 * 1000);
  if (!limit.ok) {
    const mins = Math.max(1, Math.ceil(limit.retryAfter / 60));
    return json({ ok: false, error: `Too many attempts. Try again in about ${mins} minute${mins === 1 ? '' : 's'}.` }, 429, {
      'Retry-After': String(limit.retryAfter),
    });
  }

  if (!adminConfigured()) {
    return json({ ok: false, error: 'Admin sign-in is not configured yet. Set ADMIN_PASSWORD (8+ characters) in .env and restart.' }, 503);
  }

  const body = await readJson<{ password?: unknown }>(request, 4096);
  const password = body && typeof body.password === 'string' ? body.password : '';
  if (!password || !verifyPassword(password)) {
    return json({ ok: false, error: 'Wrong password. Try again.' }, 401);
  }

  resetRateLimit(key);
  setAdminCookie(cookies, request);
  return json({ ok: true });
};
