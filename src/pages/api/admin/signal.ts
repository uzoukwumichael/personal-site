import type { APIRoute } from 'astro';
import { json, readJson } from '../../../lib/server/http';
import { createFeedItem, listFeed, validateFeedInput } from '../../../lib/server/feed';

export const GET: APIRoute = async () => {
  return json({ ok: true, items: listFeed({ includeHidden: true }) });
};

export const POST: APIRoute = async ({ request }) => {
  const raw = await readJson(request, 32_000);
  if (!raw) return json({ ok: false, error: 'Invalid request body.' }, 400);
  const parsed = validateFeedInput(raw);
  if (!parsed.ok) return json({ ok: false, error: parsed.error }, 400);
  const item = createFeedItem(parsed.value);
  return json({ ok: true, item }, 201);
};
