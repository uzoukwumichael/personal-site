import type { APIRoute } from 'astro';
import { site } from '../data/site';

export const GET: APIRoute = async () => {
  const icon192 = { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' };
  const manifest = {
    name: 'Uzoukwu Michael — Personal site',
    short_name: 'Uzoukwu M.',
    description: site.description,
    id: '/',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'any',
    background_color: '#f6f1e6',
    theme_color: '#181510',
    lang: 'en',
    dir: 'ltr',
    categories: ['business', 'productivity', 'news'],
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'Writing', short_name: 'Writing', url: '/writing/', description: 'Essays and field notes', icons: [icon192] },
      { name: 'Search', short_name: 'Search', url: '/search/', description: 'Search essays, projects and answers', icons: [icon192] },
      { name: 'Signal', short_name: 'Signal', url: '/signal/', description: 'Notes, pictures and clips', icons: [icon192] },
      { name: 'Ask', short_name: 'Ask', url: '/#ask', description: 'Ask the site assistant', icons: [icon192] },
    ],
  };

  return new Response(JSON.stringify(manifest, null, 2), {
    headers: {
      'Content-Type': 'application/manifest+json; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
};
