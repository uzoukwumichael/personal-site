import type { APIContext } from 'astro';

export function GET(context: APIContext) {
  const siteOrigin = context.site ?? new URL('https://uzoukwumichael.github.io');
  const sitemap = new URL('/sitemap-index.xml', siteOrigin).href;

  return new Response(`User-agent: *\nAllow: /\n\nSitemap: ${sitemap}\n`, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
