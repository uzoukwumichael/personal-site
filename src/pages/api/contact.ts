import type { APIRoute } from 'astro';
import { getClientIp, hashIp, json, rateLimit, readJson, str } from '../../lib/server/http';
import { CONTACT_TOPICS, createMessage } from '../../lib/server/messages';
import { notifyNewMessage } from '../../lib/server/notify';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const URL_RE = /(?:https?:\/\/|www\.)\S+/gi;
const MAX_URLS = 2;

type FieldErrors = Partial<Record<'name' | 'email' | 'message', string>>;

function hostOf(value: string | null): string {
  if (!value) return '';
  const first = value.split(',')[0]!.trim();
  try {
    const parsed = new URL(first.includes('://') ? first : `https://${first}`);
    return parsed.host.toLowerCase();
  } catch {
    return first.toLowerCase().replace(/\/+$/, '');
  }
}

export const POST: APIRoute = async ({ request, clientAddress, url }) => {
  // --- Cross-origin guard ----------------------------------------------------
  // Browsers always send Origin on cross-site POSTs. If it is present it must
  // match this host, otherwise another site is trying to submit on a visitor's
  // behalf. Requests without an Origin header (curl, server-side checks) pass.
  const originHeader = request.headers.get('origin');
  if (originHeader) {
    const requestHost = hostOf(request.headers.get('x-forwarded-host') || request.headers.get('host') || url.host);
    if (hostOf(originHeader) !== requestHost) {
      return json({ ok: false, error: 'Cross-origin request blocked.' }, 403);
    }
  }

  // --- Require JSON ----------------------------------------------------------
  // A plain HTML form post (or text/plain trick) is refused before the body is
  // even read, which closes the classic cross-site form-spam route.
  const contentType = (request.headers.get('content-type') || '').toLowerCase();
  if (!contentType.includes('application/json')) {
    return json({ ok: false, error: 'Send this form as JSON (application/json).' }, 415);
  }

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
  const messageRaw = typeof raw.message === 'string' ? raw.message.replace(/\r\n/g, '\n').trim() : '';
  const message = str(raw.message, 4000);

  // --- Field validation with plain-English, per-field explanations ------------
  const errors: FieldErrors = {};
  if (!name) errors.name = 'Please add your name so I know who I’m replying to.';
  else if (name.length < 2) errors.name = 'Your name needs at least 2 characters.';

  if (!email) errors.email = 'Please add your email address so I can reply.';
  else if (!EMAIL_RE.test(email)) errors.email = 'That email address does not look right. Check for a typo like name@example.com.';

  if (!message) errors.message = 'Please write a short message so I know what this is about.';
  else if (message.length < 10) errors.message = 'Add a little more detail (at least 10 characters) so I can give you a useful reply.';
  else if (messageRaw.length > 4000) errors.message = 'That message is a little long. Keep it under 4,000 characters, or email me the long version.';

  const firstError = errors.name || errors.email || errors.message;
  if (firstError) {
    return json({ ok: false, error: firstError, errors }, 400);
  }

  // --- Simple link-spam heuristic --------------------------------------------
  const linkCount = (message.match(URL_RE) || []).length;
  if (linkCount > MAX_URLS) {
    const text = `That message has too many links (${linkCount}). Please keep it to ${MAX_URLS} or fewer, or email me directly.`;
    return json({ ok: false, error: text, errors: { message: `Please remove some links — ${MAX_URLS} or fewer, please.` } }, 400);
  }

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
