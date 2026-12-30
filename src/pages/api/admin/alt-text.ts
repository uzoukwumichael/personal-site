import type { APIRoute } from 'astro';
import { json, readJson, str } from '../../../lib/server/http';
import { suggestAltText } from '../../../lib/server/alt';
import { getMedia } from '../../../lib/server/media';

/**
 * POST /api/admin/alt-text
 * Body: { filename?, context?, kind?, mediaId? }
 * Returns a deterministic, editable alt-text suggestion (no external API).
 */
export const POST: APIRoute = async ({ request }) => {
  const raw = await readJson<Record<string, unknown>>(request, 8_000);
  if (!raw) return json({ ok: false, error: 'Invalid request.' }, 400);

  const mediaId = Number(raw.mediaId);
  const media = Number.isInteger(mediaId) && mediaId > 0 ? getMedia(mediaId) : null;

  const filename = media ? media.originalName || media.filename : str(raw.filename, 240);
  const kind = media ? media.kind : str(raw.kind, 20);
  const context = str(raw.context, 240);

  const suggestion = suggestAltText({ filename, context, kind });
  return json({ ok: true, suggestion });
};
