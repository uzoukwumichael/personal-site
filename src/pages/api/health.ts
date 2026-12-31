import type { APIRoute } from 'astro';
import { json } from '../../lib/server/http';

/** GET /api/health — tiny liveness probe for Docker, uptime monitors and hosts. */
export const GET: APIRoute = () =>
  json({
    ok: true,
    service: 'uzoukwumichael-site',
    time: new Date().toISOString(),
  });
