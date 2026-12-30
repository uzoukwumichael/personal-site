import type { APIContext } from 'astro';
import { faq, gtmNotes, projects, shelf, site, socials, stats, statsFootnote } from '../data/site';
import { listPublishedPosts } from '../lib/server/posts';
import { listFeed } from '../lib/server/feed';
import { formatFullDate } from '../lib/format';
import { getOrigin } from '../lib/server/origin';
import { truncate } from '../lib/server/markdown';
import { getNow, plainInline } from '../lib/server/settings';

export function GET(context: APIContext) {
  const origin = getOrigin(context.url);
  const posts = listPublishedPosts();
  const feed = listFeed({ limit: 8 });
  const now = getNow();

  const lines: string[] = [];
  lines.push(`# ${site.name}`);
  lines.push('');
  lines.push(`> ${site.role} in ${site.location}. Founder and CEO of Nexus Intelligence. I build AI products and research go-to-market for markets that are usually served last.`);
  lines.push('');
  lines.push(`Canonical site: ${origin}/`);
  lines.push(`Last updated: ${site.updated}`);
  lines.push(`Site search (JSON): ${origin}/api/search?q=your+query`);
  lines.push(`Search suggestions (JSON): ${origin}/api/suggest?q=your+query`);
  lines.push('');
  lines.push('## Pages');
  lines.push('');
  lines.push(`- [Home](${origin}/): Profile, selected work, GTM research notes, Signal feed, Now, writing and contact form.`);
  lines.push(`- [Writing](${origin}/writing/): Essays and field notes with RSS at ${origin}/rss.xml.`);
  lines.push(`- [Signal](${origin}/signal/): Short notes, pictures and video clips.`);
  lines.push(`- [Search](${origin}/search/): Semantic site search with smart autocomplete across essays, projects, GTM notes, answers and pages.`);
  lines.push(`- [Privacy Policy](${origin}/privacy/): What the site collects (cookieless aggregate page counts, contact messages, no ad cookies) and visitor choices.`);
  lines.push(`- [Terms & Conditions](${origin}/terms/): Terms for using this site and its content.`);
  lines.push(`- [Contact](${origin}/#contact): Contact form, email (${site.email}), WhatsApp (${site.whatsappDisplay}), LinkedIn and other socials.`);
  lines.push('');
  lines.push('## About (short)');
  lines.push('');
  lines.push(
    `${site.name} is a ${site.role.toLowerCase()} based in ${site.location}. He is founder and CEO of Nexus Intelligence, an AI market intelligence platform for African and global investors. He builds the products he writes about, usually end to end and usually solo, and researches go-to-market for overlooked markets.`,
  );
  lines.push('');
  lines.push('## Currently');
  lines.push('');
  lines.push(`${plainInline(now.heading)} ${now.paragraph}`);
  for (const fact of now.facts) lines.push(`- ${fact.label}: ${fact.value}`);
  lines.push('');
  lines.push('## Essays');
  lines.push('');
  for (const post of posts) {
    const date = post.publishedAt ? formatFullDate(post.publishedAt) : '';
    lines.push(`- [${post.title}](${origin}/writing/${post.slug}/) (${date}; ${post.kicker}): ${post.standfirst}`);
  }
  lines.push('');
  lines.push('## Selected projects');
  lines.push('');
  for (const project of projects) {
    const href = /^https?:\/\//.test(project.link.href) ? project.link.href : `${origin}${project.link.href}`;
    lines.push(`- ${project.title} — ${project.description.replace('[CHECK:]', '[CHECK:]')} Proof: ${project.proof}. ${project.link.label}: ${href}`);
  }
  lines.push('');
  lines.push('## Also on the shelf');
  lines.push('');
  for (const item of shelf) {
    lines.push(`- ${item.name}: ${item.note}${'href' in item && item.href ? ` (${item.href})` : ''}`);
  }
  lines.push('');
  lines.push('## Proof in numbers');
  lines.push('');
  for (const stat of stats) lines.push(`- ${stat.num} ${stat.label}`);
  lines.push(statsFootnote);
  lines.push('');
  lines.push('## GTM research — working notes (hypotheses from building, not survey data)');
  lines.push('');
  for (const note of gtmNotes) lines.push(`- ${note.title} (${note.tag}): ${note.body}`);
  lines.push('');
  if (feed.length) {
    lines.push('## Signal (recent posts)');
    lines.push('');
    for (const item of feed) {
      lines.push(`- ${formatFullDate(item.createdAt)}${item.kind !== 'note' ? ` [${item.kind}]` : ''}: ${truncate(item.body, 300)}${item.linkUrl ? ` (${item.linkUrl})` : ''}`);
    }
    lines.push('');
  }
  lines.push('## Straight answers');
  lines.push('');
  for (const item of faq) {
    lines.push(`### ${item.question}`);
    lines.push(item.answer);
    lines.push('');
  }
  lines.push('## Contact and socials');
  lines.push('');
  for (const social of socials) {
    lines.push(`- ${social.label}: ${social.handle} — ${social.href.replace(/^mailto:/, '')}`);
  }
  lines.push(`- Contact form: ${origin}/#contact`);
  lines.push('');

  return new Response(lines.join('\n'), {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=600',
    },
  });
}
