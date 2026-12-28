import type { APIContext } from 'astro';
import { listPublishedPosts } from '../lib/server/posts';
import { getOrigin } from '../lib/server/origin';
import { escapeHtml } from '../lib/server/http';

function rfc822(value: string | null): string {
  const d = value ? new Date(value) : new Date();
  return (Number.isNaN(d.getTime()) ? new Date() : d).toUTCString();
}

function cdata(value: string): string {
  return `<![CDATA[${value.replace(/]]>/g, ']]]]><![CDATA[>')}]]>`;
}

export function GET(context: APIContext) {
  const origin = getOrigin(context.url);
  const posts = listPublishedPosts();

  const items = posts
    .map((post) => {
      const link = `${origin}/writing/${post.slug}/`;
      const categories = [post.kicker, ...post.tags].filter(Boolean);
      return [
        '    <item>',
        `      <title>${escapeHtml(post.title)}</title>`,
        `      <link>${escapeHtml(link)}</link>`,
        `      <guid isPermaLink="true">${escapeHtml(link)}</guid>`,
        `      <pubDate>${rfc822(post.publishedAt ?? post.createdAt)}</pubDate>`,
        `      <description>${escapeHtml(post.standfirst)}</description>`,
        `      <content:encoded>${cdata(post.body)}</content:encoded>`,
        ...categories.map((c) => `      <category>${escapeHtml(c)}</category>`),
        '    </item>',
      ].join('\n');
    })
    .join('\n');

  const lastBuild = posts[0]?.updatedAt ?? new Date().toISOString();

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/">
  <channel>
    <title>Uzoukwu Michael — Writing</title>
    <link>${escapeHtml(origin)}/writing/</link>
    <atom:link href="${escapeHtml(origin)}/rss.xml" rel="self" type="application/rss+xml" />
    <description>Essays on markets, AI, offline-first products and go-to-market research in overlooked markets.</description>
    <language>en-gb</language>
    <lastBuildDate>${rfc822(lastBuild)}</lastBuildDate>
    <generator>Astro</generator>
${items}
  </channel>
</rss>
`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=600',
    },
  });
}
