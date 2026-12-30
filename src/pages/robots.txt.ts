import type { APIContext } from 'astro';
import { getOrigin } from '../lib/server/origin';

// Public pages are open to search and AI answer engines. Only the admin and
// private API endpoints are closed. Add a crawler here if you want to allow it.
const AI_CRAWLERS = [
  'GPTBot',
  'OAI-SearchBot',
  'ChatGPT-User',
  'ClaudeBot',
  'Claude-SearchBot',
  'Claude-User',
  'anthropic-ai',
  'PerplexityBot',
  'Perplexity-User',
  'Google-Extended',
  'Applebot-Extended',
  'Bingbot',
  'CCBot',
  'meta-externalagent',
  'Amazonbot',
  'cohere-ai',
  'DuckAssistBot',
  'YouBot',
  'MistralAI-User',
];

export function GET(context: APIContext) {
  const origin = getOrigin(context.url);
  const lines: string[] = [
    '# robots.txt — Uzoukwu Michael',
    '# Public pages, writing, Signal, Search, legal pages and llms.txt are open to search and AI engines.',
    '',
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin',
    'Disallow: /api/',
    'Disallow: /offline',
    '',
    '# AI crawlers and answer engines: explicitly welcome on public pages.',
  ];

  for (const bot of AI_CRAWLERS) {
    lines.push(`User-agent: ${bot}`, 'Allow: /', 'Disallow: /admin', 'Disallow: /api/', 'Disallow: /offline', '');
  }

  lines.push(`Sitemap: ${origin}/sitemap.xml`, `# LLM-friendly summary: ${origin}/llms.txt`, '');

  return new Response(lines.join('\n'), {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
