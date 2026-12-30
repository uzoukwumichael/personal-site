import { defineMiddleware } from 'astro:middleware';
import { isAdmin } from './lib/server/auth';
import { getOrigin } from './lib/server/origin';
import { json } from './lib/server/http';
import { env } from './lib/server/env';
import { isBotUserAgent, isTrackablePath, recordPageview } from './lib/server/analytics';

const ADMIN_API_PUBLIC = new Set(['/api/admin/login']);
const HSTS = 'max-age=31536000; includeSubDomains';

function isTruthy(value: string): boolean {
  return /^(1|true|yes|on)$/i.test(value.trim());
}

/** Apply baseline security + HTTPS headers to every response, including early auth redirects and 401/403 JSON. */
function harden(response: Response, noindex: boolean, https: boolean): Response {
  try {
    response.headers.set('X-Content-Type-Options', 'nosniff');
    response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
    response.headers.set('X-Frame-Options', 'DENY');
    response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
    response.headers.set('Content-Security-Policy', "object-src 'none'; base-uri 'self'; frame-ancestors 'none'");
    response.headers.set('Cross-Origin-Opener-Policy', 'same-origin');
    if (https) response.headers.set('Strict-Transport-Security', HSTS);
    if (noindex) response.headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
  } catch {
    // Some responses (for example, immutable redirects) cannot be mutated.
  }
  return response;
}

export const onRequest = defineMiddleware(async (context, next) => {
  const { cookies, url, request } = context;
  const admin = isAdmin(cookies);
  context.locals.admin = admin;
  context.locals.origin = getOrigin(url);

  const path = url.pathname;
  const forwardedProto = (request.headers.get('x-forwarded-proto') || '').split(',')[0]!.trim().toLowerCase();
  const host = (request.headers.get('x-forwarded-host') || request.headers.get('host') || url.host).split(',')[0]!.trim();
  const forceHttps = isTruthy(env('FORCE_HTTPS'));
  const siteUrl = env('SITE_URL').trim().replace(/\/+$/, '');
  const isHttps = forwardedProto === 'https' || url.protocol === 'https:';

  // --- HTTPS enforcement -----------------------------------------------------
  // Redirect plain HTTP to HTTPS when a proxy tells us the visitor arrived on
  // HTTP, when FORCE_HTTPS is on, or when SITE_URL is https and the request
  // reached us on its host. Local development without those stays untouched.
  let siteHost = '';
  let siteIsHttps = false;
  if (siteUrl) {
    try {
      const parsed = new URL(siteUrl);
      siteHost = parsed.host.toLowerCase();
      siteIsHttps = parsed.protocol === 'https:';
    } catch {
      siteHost = '';
    }
  }
  const hostMatchesSite = Boolean(siteHost) && host.toLowerCase() === siteHost;
  const wantsHttps = forwardedProto === 'http' || forceHttps || (siteIsHttps && hostMatchesSite);
  if (wantsHttps && !isHttps && url.protocol !== 'https:') {
    const target = new URL(url.pathname + url.search, siteIsHttps && siteHost ? `https://${siteHost}` : `https://${host}`);
    return harden(new Response(null, { status: 308, headers: { Location: target.href } }), false, false);
  }
  // Only send HSTS on real HTTPS responses (never on plain-HTTP local dev).
  const https = forwardedProto === 'https' || url.protocol === 'https:';

  const isAdminPage = path === '/admin' || path.startsWith('/admin/');
  const isAdminApi = path === '/api/admin' || path.startsWith('/api/admin/');
  const isOfflinePage = path === '/offline' || path.startsWith('/offline/');
  const noindex = isAdminPage || isAdminApi || isOfflinePage;

  if (isAdminPage && path !== '/admin/login' && !admin) {
    const target = encodeURIComponent(path + url.search);
    return harden(context.redirect(`/admin/login?next=${target}`, 302), true, https);
  }

  if (isAdminPage && path === '/admin/login' && admin) {
    return harden(context.redirect('/admin', 302), true, https);
  }

  if (isAdminApi && !ADMIN_API_PUBLIC.has(path)) {
    if (!admin) return harden(json({ ok: false, error: 'Not signed in. Reload and sign in again.' }, 401), true, https);

    if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method)) {
      const originHeader = request.headers.get('origin');
      if (originHeader) {
        let originHost = '';
        try {
          originHost = new URL(originHeader).host;
        } catch {
          originHost = '';
        }
        if (originHost.toLowerCase() !== host.toLowerCase()) {
          return harden(json({ ok: false, error: 'Cross-origin request blocked.' }, 403), true, https);
        }
      }
    }
  }

  const response = await next();

  // --- First-party, cookieless page-view counting ----------------------------
  // Only count full HTML page views (GET, 200, public path, human user agent).
  // Never count prefetches, bots, assets, APIs, admin, offline or error pages.
  try {
    const method = request.method;
    const contentType = response.headers.get('content-type') || '';
    const purpose = `${request.headers.get('sec-purpose') || ''} ${request.headers.get('purpose') || ''} ${request.headers.get('x-moz') || ''}`.toLowerCase();
    const isPrefetch = purpose.includes('prefetch') || purpose.includes('prerender') || request.headers.get('x-astro-request') === 'true';
    if (
      (method === 'GET' || method === 'HEAD') &&
      response.status === 200 &&
      contentType.toLowerCase().includes('text/html') &&
      !isPrefetch &&
      !admin &&
      isTrackablePath(path) &&
      !isBotUserAgent(request.headers.get('user-agent'))
    ) {
      recordPageview(path);
    }
  } catch {
    // Analytics must never affect the response.
  }

  return harden(response, noindex || response.status === 404, https);
});
