import type { APIContext } from 'astro';
import { listPublishedPosts } from '../lib/server/posts';
import { listFeed } from '../lib/server/feed';
import { getOrigin } from '../lib/server/origin';
import { escapeHtml } from '../lib/server/http';
import { site } from '../data/site';

function xmlUrl(loc: string, lastmod: string, changefreq: string, priority: string): string {
  return `  <url>\n    <loc>${escapeHtml(loc)}</loc>\n    <lastmod>${escapeHtml(lastmod)}</lastmod>\n    <changefreq>${changefreq}</changefreq>\n    <priority>${priority}</priority>\n  </url>`;
}

export function GET(context: APIContext) {
  const origin = getOrigin(context.url);
  const posts = listPublishedPosts();
  const feed = listFeed({ limit: 30 });

  const dates: string[] = [new Date().toISOString()];
  for (const post of posts) dates.push(post.updatedAt || post.publishedAt || post.createdAt);
  for (const item of feed) dates.push(item.updatedAt || item.createdAt);
  const newest = dates.sort().at(-1)!;

  const urls: string[] = [
    xmlUrl(`${origin}/`, newest, 'daily', '1.0'),
    xmlUrl(`${origin}/writing/`, posts[0]?.updatedAt ?? newest, 'weekly', '0.9'),
    xmlUrl(`${origin}/signal/`, feed[0]?.updatedAt ?? newest, 'daily', '0.7'),
    xmlUrl(`${origin}/search/`, posts[0]?.updatedAt ?? newest, 'weekly', '0.6'),
    xmlUrl(`${origin}/privacy/`, site.updatedIso, 'yearly', '0.3'),
    xmlUrl(`${origin}/terms/`, site.updatedIso, 'yearly', '0.3'),
  ];

  for (const post of posts) {
    urls.push(xmlUrl(`${origin}/writing/${post.slug}/`, post.updatedAt, 'monthly', post.startHere ? '0.9' : '0.8'));
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=600',
    },
  });
}
