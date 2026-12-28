import type { APIRoute } from 'astro';
import { json, readJson } from '../../../../lib/server/http';
import { deletePost, getPostById, updatePost, validatePostInput } from '../../../../lib/server/posts';

function parseId(value: string | undefined): number | null {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export const GET: APIRoute = async ({ params }) => {
  const id = parseId(params.id);
  if (!id) return json({ ok: false, error: 'Invalid post id.' }, 400);
  const post = getPostById(id);
  if (!post) return json({ ok: false, error: 'Post not found.' }, 404);
  return json({ ok: true, post });
};

export const PUT: APIRoute = async ({ params, request }) => {
  const id = parseId(params.id);
  if (!id) return json({ ok: false, error: 'Invalid post id.' }, 400);
  const existing = getPostById(id);
  if (!existing) return json({ ok: false, error: 'Post not found.' }, 404);

  const raw = await readJson(request, 160_000);
  if (!raw) return json({ ok: false, error: 'Invalid request body.' }, 400);
  const parsed = validatePostInput(raw);
  if (!parsed.ok) return json({ ok: false, error: parsed.error }, 400);

  const post = updatePost(id, parsed.value);
  if (!post) return json({ ok: false, error: 'Post not found.' }, 404);
  return json({ ok: true, post });
};

export const DELETE: APIRoute = async ({ params }) => {
  const id = parseId(params.id);
  if (!id) return json({ ok: false, error: 'Invalid post id.' }, 400);
  const removed = deletePost(id);
  if (!removed) return json({ ok: false, error: 'Post not found.' }, 404);
  return json({ ok: true });
};
