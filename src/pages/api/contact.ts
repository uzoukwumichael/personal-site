import type { APIRoute } from 'astro';
import { getClientIp, hashIp, json, rateLimit, readJson, str } from '../../lib/server/http';
import { CONTACT_TOPICS, createMessage } from '../../lib/server/messages';
import { notifyNewMessage } from '../../lib/server/notify';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const POST: APIRoute = async ({ request, clientAddress }) => {
  const ip = getClientIp(request, clientAddress);
  const limit = rateLimit(`contact:${ip}`, 5, 60 * 60 * 1000);
  if (!limit.ok) {
    return json(
      { ok: false, error: 'Too many messages from this connection. Try again later, or email uzoukwumichael49@gmail.com directly.' },
      429,
      { 'Retry-After': String(limit.retryAfter) },
    );
  }

  const raw = await readJson<Record<string, unknown>>(request, 32_000);
  if (!raw) return json({ ok: false, error: 'Invalid request.' }, 400);

  // Honeypot: bots fill every field. Pretend it worked, store nothing.
  if (str(raw.website, 200)) {
    return json({ ok: true, id: 0 });
  }

  const startedAt = Number(raw.startedAt);
  if (!Number.isFinite(startedAt) || Date.now() - startedAt < 1800) {
    return json({ ok: false, error: 'That was a little too quick. Give it a second and press send again.' }, 400);
  }
  if (Date.now() - startedAt > 6 * 60 * 60 * 1000) {
    return json({ ok: false, error: 'This form went stale. Refresh the page and try again.' }, 400);
  }

  const name = str(raw.name, 80);
  const email = str(raw.email, 160).toLowerCase();
  const topicRaw = str(raw.topic, 80);
  const topic = (CONTACT_TOPICS as readonly string[]).includes(topicRaw) ? topicRaw : 'Just saying hi';
  const message = str(raw.message, 4000);

  if (name.length < 2) return json({ ok: false, error: 'Tell me your name (at least 2 characters).' }, 400);
  if (!EMAIL_RE.test(email)) return json({ ok: false, error: 'That email address does not look right.' }, 400);
  if (message.length < 10) return json({ ok: false, error: 'Add a little more detail (at least 10 characters).' }, 400);

  try {
    const saved = createMessage({
      name,
      email,
      topic,
      body: message,
      ipHash: hashIp(ip),
      userAgent: request.headers.get('user-agent') || null,
    });
    // Optional email copy via Resend; never blocks the success response for long.
    await Promise.race([
      notifyNewMessage(saved),
      new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 3500)),
    ]);
    return json({ ok: true, id: saved.id });
  } catch {
    return json({ ok: false, error: 'Could not save your message just now. Email uzoukwumichael49@gmail.com directly and I will pick it up.' }, 500);
  }
};
