import type { APIRoute } from 'astro';
import { json, readJson } from '../../../lib/server/http';
import { getNow, saveNow, validateNowInput } from '../../../lib/server/settings';

export const GET: APIRoute = async () => {
  return json({ ok: true, now: getNow() });
};

export const PUT: APIRoute = async ({ request }) => {
  const raw = await readJson(request, 16_000);
  if (!raw) return json({ ok: false, error: 'Invalid request body.' }, 400);
  const parsed = validateNowInput(raw);
  if (!parsed.ok) return json({ ok: false, error: parsed.error }, 400);
  saveNow(parsed.value);
  return json({ ok: true, now: getNow() });
};
