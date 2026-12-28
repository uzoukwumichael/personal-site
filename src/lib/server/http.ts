import { createHash } from 'node:crypto';
import { env } from './env';

export function json(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...headers,
    },
  });
}

export function badRequest(message: string, status = 400): Response {
  return json({ ok: false, error: message }, status);
}

/** Parse a JSON body with a hard size cap. Returns null when invalid. */
export async function readJson<T = Record<string, unknown>>(request: Request, maxBytes = 200_000): Promise<T | null> {
  const length = Number(request.headers.get('content-length') || '0');
  if (length > maxBytes) return null;
  try {
    const text = await request.text();
    if (text.length > maxBytes) return null;
    if (!text.trim()) return {} as T;
    const parsed = JSON.parse(text);
    if (parsed === null || typeof parsed !== 'object') return null;
    return parsed as T;
  } catch {
    return null;
  }
}

export function str(value: unknown, max = 500): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\r\n/g, '\n').trim().slice(0, max);
}

export function bool(value: unknown): boolean {
  return value === true || value === 1 || value === '1' || value === 'true' || value === 'on';
}

export function intOrNull(value: unknown): number | null {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? Math.trunc(n) : null;
}

/** Best-effort client IP for rate limiting. */
export function getClientIp(request: Request, socketAddress?: string): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  const real = request.headers.get('x-real-ip');
  if (real) return real.trim();
  return socketAddress || 'local';
}

export function hashIp(ip: string): string {
  return createHash('sha256')
    .update(`${ip}:${env('SESSION_SECRET') || 'um-site'}`)
    .digest('hex')
    .slice(0, 24);
}

type Bucket = { count: number; resetAt: number };

const globalStore = globalThis as unknown as { __umRate?: Map<string, Bucket> };
const store: Map<string, Bucket> = (globalStore.__umRate ??= new Map());

/** Fixed-window in-memory rate limiter. Good enough for a single-process personal site. */
export function rateLimit(key: string, limit: number, windowMs: number): { ok: boolean; remaining: number; retryAfter: number } {
  const now = Date.now();
  let bucket = store.get(key);
  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + windowMs };
    store.set(key, bucket);
  }
  bucket.count += 1;
  if (store.size > 4000) {
    for (const [k, v] of store) if (v.resetAt <= now) store.delete(k);
  }
  return {
    ok: bucket.count <= limit,
    remaining: Math.max(0, limit - bucket.count),
    retryAfter: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
  };
}

export function resetRateLimit(key: string): void {
  store.delete(key);
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
