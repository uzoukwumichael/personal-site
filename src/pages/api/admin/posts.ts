import type { APIRoute } from 'astro';
import { json, readJson } from '../../../lib/server/http';
import { createPost, listPosts, validatePostInput } from '../../../lib/server/posts';

export const GET: APIRoute = async () => {
  return json({ ok: true, posts: listPosts({ status: 'all' }) });
};

export const POST: APIRoute = async ({ request }) => {
  const raw = await readJson(request, 160_000);
  if (!raw) return json({ ok: false, error: 'Invalid request body.' }, 400);
  const parsed = validatePostInput(raw);
  if (!parsed.ok) return json({ ok: false, error: parsed.error }, 400);
  const post = createPost(parsed.value);
  return json({ ok: true, post }, 201);
};
