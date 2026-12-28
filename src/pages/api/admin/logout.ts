import type { APIRoute } from 'astro';
import { clearAdminCookie } from '../../../lib/server/auth';
import { json } from '../../../lib/server/http';

export const POST: APIRoute = async ({ cookies, request }) => {
  clearAdminCookie(cookies, request);
  return json({ ok: true });
};
