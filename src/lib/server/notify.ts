import { env } from './env';
import type { Message } from './messages';

/**
 * Optional email copy of a contact message via Resend. The admin inbox is always
 * the source of truth; this only runs when RESEND_API_KEY, CONTACT_TO and
 * CONTACT_FROM are all configured. Failures never block the visitor's submit.
 */
export async function notifyNewMessage(message: Message): Promise<boolean> {
  const apiKey = env('RESEND_API_KEY').trim();
  const to = env('CONTACT_TO').trim();
  const from = env('CONTACT_FROM').trim();
  if (!apiKey || !to || !from) return false;

  const text = [
    `New message from ${message.name} <${message.email}>`,
    `Topic: ${message.topic}`,
    `Received: ${message.createdAt}`,
    '',
    message.body,
    '',
    '—',
    'Reply directly to this email to answer the sender. View it in the admin inbox at /admin/inbox.',
  ].join('\n');

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from,
        to: to.split(',').map((v) => v.trim()).filter(Boolean),
        reply_to: message.email,
        subject: `[Site] ${message.topic} — ${message.name}`,
        text,
      }),
      signal: AbortSignal.timeout(5000),
    });
    return response.ok;
  } catch {
    return false;
  }
}
