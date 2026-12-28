import type { APIRoute } from 'astro';
import { json } from '../../../../lib/server/http';
import { markAllMessagesRead } from '../../../../lib/server/messages';

export const POST: APIRoute = async () => {
  const changed = markAllMessagesRead();
  return json({ ok: true, changed });
};
