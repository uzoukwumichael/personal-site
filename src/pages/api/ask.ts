import type { APIRoute } from 'astro';
import { getAiProvider, sanitizeHistory, streamAiAnswer } from '../../lib/server/ai';
import { getClientIp, json, rateLimit, readJson, str } from '../../lib/server/http';
import { scriptedAnswer } from '../../lib/server/knowledge';
import { getOrigin } from '../../lib/server/origin';

export const POST: APIRoute = async ({ request, clientAddress, url }) => {
  const ip = getClientIp(request, clientAddress);
  const limit = rateLimit(`ask:${ip}`, 18, 10 * 60 * 1000);
  if (!limit.ok) {
    return json(
      { ok: false, error: 'That is a lot of questions for one sitting. Give it a few minutes and try again.' },
      429,
      { 'Retry-After': String(limit.retryAfter) },
    );
  }

  const body = await readJson<{ question?: unknown; history?: unknown }>(request, 24_000);
  if (!body) return json({ ok: false, error: 'Invalid request.' }, 400);

  const question = str(body.question, 500).replace(/\s+/g, ' ');
  if (question.length < 2) return json({ ok: false, error: 'Type a question first.' }, 400);

  const history = sanitizeHistory(body.history);
  const origin = getOrigin(url);
  const provider = getAiProvider();
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false;
      const send = (event: string, data: unknown) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
        } catch {
          closed = true;
        }
      };
      const close = () => {
        if (closed) return;
        closed = true;
        try {
          controller.close();
        } catch {
          // Already closed.
        }
      };

      const sendScripted = (note?: string) => {
        const fb = scriptedAnswer(question);
        send('meta', { mode: 'index', provider: 'Site index', matched: fb.matched, note: note ?? null });
        const parts = fb.answer.split(/(\s+)/);
        for (let i = 0; i < parts.length; i += 7) send('token', { t: parts.slice(i, i + 7).join('') });
      };

      if (!provider) {
        sendScripted();
        send('done', {});
        close();
        return;
      }

      send('meta', { mode: 'ai', provider: provider.label });
      let emitted = false;
      const signal = AbortSignal.any([request.signal, AbortSignal.timeout(28_000)]);
      try {
        for await (const token of streamAiAnswer(question, history, origin, signal)) {
          if (token) {
            emitted = true;
            send('token', { t: token });
          }
        }
        if (!emitted) sendScripted('The AI returned an empty answer, so here is the site index answer instead.');
      } catch {
        if (request.signal.aborted) {
          close();
          return;
        }
        if (!emitted) {
          sendScripted('The AI is quiet right now, so here is the site index answer instead.');
        } else {
          send('token', { t: '\n\n[The connection dropped mid-answer. Ask again, or use the contact form.]' });
        }
      }
      send('done', {});
      close();
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-store, no-transform',
      'X-Accel-Buffering': 'no',
    },
  });
};
