import type { APIRoute } from 'astro';
import { json, readJson } from '../../../../lib/server/http';
import { deleteFeedItem, getFeedItem, updateFeedItem, validateFeedInput } from '../../../../lib/server/feed';

function parseId(value: string | undefined): number | null {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export const PUT: APIRoute = async ({ params, request }) => {
  const id = parseId(params.id);
  if (!id) return json({ ok: false, error: 'Invalid item id.' }, 400);
  if (!getFeedItem(id)) return json({ ok: false, error: 'Signal item not found.' }, 404);

  const raw = await readJson(request, 32_000);
  if (!raw) return json({ ok: false, error: 'Invalid request body.' }, 400);
  const parsed = validateFeedInput(raw);
  if (!parsed.ok) return json({ ok: false, error: parsed.error }, 400);

  const item = updateFeedItem(id, parsed.value);
  if (!item) return json({ ok: false, error: 'Signal item not found.' }, 404);
  return json({ ok: true, item });
};

export const DELETE: APIRoute = async ({ params }) => {
  const id = parseId(params.id);
  if (!id) return json({ ok: false, error: 'Invalid item id.' }, 400);
  const removed = deleteFeedItem(id);
  if (!removed) return json({ ok: false, error: 'Signal item not found.' }, 404);
  return json({ ok: true });
};
