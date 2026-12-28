import type { APIRoute } from 'astro';
import { json, readJson } from '../../../lib/server/http';
import { renderMarkdown } from '../../../lib/server/markdown';

export const POST: APIRoute = async ({ request }) => {
  const raw = await readJson<{ body?: unknown }>(request, 160_000);
  if (!raw) return json({ ok: false, error: 'Invalid request body.' }, 400);
  const body = typeof raw.body === 'string' ? raw.body : '';
  return json({ ok: true, html: renderMarkdown(body) });
};
