import type { APIRoute } from 'astro';
import { runAiAssist, type AiAssistAction } from '../../../lib/server/ai-assist';
import { getClientIp, json, rateLimit, readJson, str } from '../../../lib/server/http';
import { stripMarkdown } from '../../../lib/server/markdown';

const ACTIONS = new Set<AiAssistAction>(['standfirst', 'seo', 'tags']);

/**
 * POST /api/admin/ai  (admin cookie required; guarded by middleware)
 * Body: { action: 'standfirst' | 'seo' | 'tags', title, standfirst, kicker, body, tags }
 * Drafts copy for the post editor with the configured AI provider, or with
 * built-in heuristics when no key is set or the provider fails.
 */
export const POST: APIRoute = async ({ request, clientAddress }) => {
  const ip = getClientIp(request, clientAddress);
  const limit = rateLimit(`admin-ai:${ip}`, 40, 10 * 60 * 1000);
  if (!limit.ok) {
    return json(
      { ok: false, error: 'That is a lot of AI drafts for now. Wait a few minutes and try again.' },
      429,
      { 'Retry-After': String(limit.retryAfter) },
    );
  }

  const body = await readJson<Record<string, unknown>>(request, 120_000);
  if (!body) return json({ ok: false, error: 'Invalid request.' }, 400);

  const action = str(body.action, 20) as AiAssistAction;
  if (!ACTIONS.has(action)) return json({ ok: false, error: 'Unknown AI action.' }, 400);

  const title = str(body.title, 200);
  const standfirst = str(body.standfirst, 500);
  const kicker = str(body.kicker, 120);
  const bodyText = str(body.body, 60_000);
  const rawTags = Array.isArray(body.tags) ? body.tags : typeof body.tags === 'string' ? body.tags.split(',') : [];
  const tags = rawTags
    .map((tag) => str(tag, 30))
    .filter(Boolean)
    .slice(0, 8);

  const plainLength = stripMarkdown(bodyText).replace(/\s+/g, ' ').trim().length;
  if (action === 'standfirst' && plainLength < 80) {
    return json({ ok: false, error: 'Write a few paragraphs in the body first, then ask for a standfirst.' }, 400);
  }
  if (action === 'seo' && title.length < 2) {
    return json({ ok: false, error: 'Add a title first, then ask for SEO suggestions.' }, 400);
  }
  if (action === 'tags' && !title && plainLength === 0) {
    return json({ ok: false, error: 'Add a title or some body text first, then ask for tags.' }, 400);
  }

  const result = await runAiAssist({ action, title, standfirst, kicker, body: bodyText, tags });
  return json({ ok: true, ...result });
};
