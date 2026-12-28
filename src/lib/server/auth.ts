import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import type { AstroCookies } from 'astro';
import { env } from './env';

export const ADMIN_COOKIE = 'um_admin';
const SESSION_DAYS = 7;
const SESSION_SECONDS = SESSION_DAYS * 24 * 60 * 60;

function adminPassword(): string {
  return env('ADMIN_PASSWORD');
}

function sessionSecret(): string {
  const secret = env('SESSION_SECRET');
  if (secret) return secret;
  // Fall back to a key derived from the admin password so a minimal setup works.
  return createHash('sha256').update(`um-admin-fallback:${adminPassword()}`).digest('hex');
}

function fingerprint(): string {
  return createHash('sha256').update(adminPassword()).digest('hex').slice(0, 12);
}

function sign(payload: string): string {
  return createHmac('sha256', sessionSecret()).update(payload).digest('base64url');
}

function safeEqual(a: string, b: string): boolean {
  const ha = createHash('sha256').update(a).digest();
  const hb = createHash('sha256').update(b).digest();
  return timingSafeEqual(ha, hb);
}

/** True when an admin password is configured at all. */
export function adminConfigured(): boolean {
  return adminPassword().length >= 8;
}

export function verifyPassword(input: string): boolean {
  const expected = adminPassword();
  if (!expected) return false;
  return safeEqual(input, expected);
}

export function createSessionToken(now = Date.now()): string {
  const exp = Math.floor(now / 1000) + SESSION_SECONDS;
  const payload = `v1.${exp}.${fingerprint()}`;
  return `${payload}.${sign(payload)}`;
}

export function verifySessionToken(token: string | undefined, now = Date.now()): boolean {
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 4 || parts[0] !== 'v1') return false;
  const [, expRaw, fp, sig] = parts;
  const exp = Number(expRaw);
  if (!Number.isFinite(exp) || exp * 1000 <= now) return false;
  if (!safeEqual(fp, fingerprint())) return false;
  const expected = sign(`v1.${expRaw}.${fp}`);
  return safeEqual(sig, expected);
}

export function isSecureRequest(request: Request): boolean {
  const proto = request.headers.get('x-forwarded-proto');
  if (proto) return proto.split(',')[0]?.trim() === 'https';
  try {
    return new URL(request.url).protocol === 'https:';
  } catch {
    return false;
  }
}

export function setAdminCookie(cookies: AstroCookies, request: Request): void {
  cookies.set(ADMIN_COOKIE, createSessionToken(), {
    path: '/',
    httpOnly: true,
    sameSite: 'strict',
    secure: isSecureRequest(request),
    maxAge: SESSION_SECONDS,
  });
}

export function clearAdminCookie(cookies: AstroCookies, request: Request): void {
  cookies.set(ADMIN_COOKIE, '', {
    path: '/',
    httpOnly: true,
    sameSite: 'strict',
    secure: isSecureRequest(request),
    maxAge: 0,
  });
}

export function isAdmin(cookies: AstroCookies): boolean {
  if (!adminConfigured()) return false;
  try {
    return verifySessionToken(cookies.get(ADMIN_COOKIE)?.value);
  } catch {
    return false;
  }
}
