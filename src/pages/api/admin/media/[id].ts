import type { APIRoute } from 'astro';
import { json, readJson } from '../../../../lib/server/http';
import { deleteMedia, getMedia, updateMediaAlt } from '../../../../lib/server/media';

function parseId(value: string | undefined): number | null {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export const PATCH: APIRoute = async ({ params, request }) => {
  const id = parseId(params.id);
  if (!id) return json({ ok: false, error: 'Invalid file id.' }, 400);
  if (!getMedia(id)) return json({ ok: false, error: 'File not found.' }, 404);

  const raw = await readJson<{ alt?: unknown }>(request, 4096);
  if (!raw) return json({ ok: false, error: 'Invalid request body.' }, 400);
  const alt = typeof raw.alt === 'string' ? raw.alt : '';
  const media = updateMediaAlt(id, alt);
  return json({ ok: true, media });
};

export const DELETE: APIRoute = async ({ params }) => {
  const id = parseId(params.id);
  if (!id) return json({ ok: false, error: 'Invalid file id.' }, 400);
  const result = deleteMedia(id);
  if (!result.ok) return json({ ok: false, error: result.error }, result.status);
  return json({ ok: true });
};
