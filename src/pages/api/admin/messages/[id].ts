import type { APIRoute } from 'astro';
import { json, readJson } from '../../../../lib/server/http';
import { deleteMessage, getMessage, markMessage } from '../../../../lib/server/messages';

function parseId(value: string | undefined): number | null {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export const PATCH: APIRoute = async ({ params, request }) => {
  const id = parseId(params.id);
  if (!id) return json({ ok: false, error: 'Invalid message id.' }, 400);
  if (!getMessage(id)) return json({ ok: false, error: 'Message not found.' }, 404);

  const raw = await readJson<{ read?: unknown }>(request, 2048);
  if (!raw) return json({ ok: false, error: 'Invalid request body.' }, 400);
  const message = markMessage(id, raw.read === true || raw.read === 1 || raw.read === 'true');
  return json({ ok: true, message });
};

export const DELETE: APIRoute = async ({ params }) => {
  const id = parseId(params.id);
  if (!id) return json({ ok: false, error: 'Invalid message id.' }, 400);
  const removed = deleteMessage(id);
  if (!removed) return json({ ok: false, error: 'Message not found.' }, 404);
  return json({ ok: true });
};
