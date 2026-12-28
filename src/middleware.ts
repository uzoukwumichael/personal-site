import { defineMiddleware } from 'astro:middleware';
import { isAdmin } from './lib/server/auth';
import { getOrigin } from './lib/server/origin';
import { json } from './lib/server/http';

const ADMIN_API_PUBLIC = new Set(['/api/admin/login']);

/** Apply baseline security headers to every response, including early auth redirects and 401/403 JSON. */
function harden(response: Response, noindex: boolean): Response {
  try {
    response.headers.set('X-Content-Type-Options', 'nosniff');
    response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
    response.headers.set('X-Frame-Options', 'DENY');
    response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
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
  const isAdminPage = path === '/admin' || path.startsWith('/admin/');
  const isAdminApi = path === '/api/admin' || path.startsWith('/api/admin/');
  const isOfflinePage = path === '/offline' || path.startsWith('/offline/');
  const noindex = isAdminPage || isAdminApi || isOfflinePage;

  if (isAdminPage && path !== '/admin/login' && !admin) {
    const target = encodeURIComponent(path + url.search);
    return harden(context.redirect(`/admin/login?next=${target}`, 302), true);
  }

  if (isAdminPage && path === '/admin/login' && admin) {
    return harden(context.redirect('/admin', 302), true);
  }

  if (isAdminApi && !ADMIN_API_PUBLIC.has(path)) {
    if (!admin) return harden(json({ ok: false, error: 'Not signed in. Reload and sign in again.' }, 401), true);

    if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method)) {
      const originHeader = request.headers.get('origin');
      if (originHeader) {
        let originHost = '';
        try {
          originHost = new URL(originHeader).host;
        } catch {
          originHost = '';
        }
        const host = request.headers.get('x-forwarded-host') || request.headers.get('host') || url.host;
        if (originHost !== host) {
          return harden(json({ ok: false, error: 'Cross-origin request blocked.' }, 403), true);
        }
      }
    }
  }

  const response = await next();
  return harden(response, noindex || response.status === 404);
});
