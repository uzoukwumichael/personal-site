import { faq, gtmNotes, projects, site, socials, stats } from '../data/site';
import type { Post } from './server/posts';
import type { FeedItem } from './server/feed';
import { absoluteUrl } from './server/origin';

const PERSON_ID = '#person';
const WEBSITE_ID = '#website';

export function personSchema(origin: string) {
  return {
    '@type': 'Person',
    '@id': `${origin}/${PERSON_ID}`,
    name: site.name,
    url: `${origin}/`,
    image: `${origin}/avatar.jpg`,
    jobTitle: 'Founder & CEO, Nexus Intelligence',
    description: site.description,
    email: `mailto:${site.email}`,
    address: {
      '@type': 'PostalAddress',
      addressRegion: 'Imo State',
      addressCountry: 'NG',
    },
    knowsAbout: [
      'AI products',
      'Market intelligence',
      'Go-to-market research',
      'Software engineering',
      'Offline-first applications',
      'Emerging markets',
      'Small business software',
    ],
    sameAs: [site.linkedin, site.x, site.instagram, site.github],
  };
}

export function websiteSchema(origin: string) {
  return {
    '@type': 'WebSite',
    '@id': `${origin}/${WEBSITE_ID}`,
    url: `${origin}/`,
    name: `${site.name} — Personal site`,
    description: site.description,
    inLanguage: 'en',
    publisher: { '@id': `${origin}/${PERSON_ID}` },
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${origin}/search/?q={search_term_string}`,
      },
      'query-input': 'required name=search_term_string',
    },
  };
}

/** WebPage graph for simple public pages (legal pages, search landing). */
export function webPageGraph(
  origin: string,
  options: { path: string; name: string; description: string; type?: string; includeBreadcrumb?: string },
) {
  const url = absoluteUrl(options.path, origin);
  const trail = [{ name: 'Home', path: '/' }];
  if (options.includeBreadcrumb) trail.push({ name: options.includeBreadcrumb, path: options.path });
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': options.type || 'WebPage',
        '@id': `${url}#webpage`,
        url,
        name: options.name,
        description: options.description,
        isPartOf: { '@id': `${origin}/${WEBSITE_ID}` },
        about: { '@id': `${origin}/${PERSON_ID}` },
        inLanguage: 'en',
      },
      websiteSchema(origin),
      personSchema(origin),
      breadcrumbSchema(origin, trail),
    ],
  };
}

export function homeGraph(origin: string) {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      personSchema(origin),
      websiteSchema(origin),
      {
        '@type': 'ProfilePage',
        '@id': `${origin}/#webpage`,
        url: `${origin}/`,
        name: `${site.name} — I build clarity into noisy markets.`,
        description: site.description,
        isPartOf: { '@id': `${origin}/${WEBSITE_ID}` },
        about: { '@id': `${origin}/${PERSON_ID}` },
        mainEntity: { '@id': `${origin}/${PERSON_ID}` },
        inLanguage: 'en',
      },
      {
        '@type': 'FAQPage',
        '@id': `${origin}/#faq`,
        mainEntity: faq.map((item) => ({
          '@type': 'Question',
          name: item.question,
          acceptedAnswer: { '@type': 'Answer', text: item.answer },
        })),
      },
    ],
  };
}

export function breadcrumbSchema(origin: string, trail: { name: string; path: string }[]) {
  return {
    '@type': 'BreadcrumbList',
    '@id': `${origin}${trail[trail.length - 1]?.path ?? '/'}#breadcrumb`,
    itemListElement: trail.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path, origin),
    })),
  };
}

export function articleGraph(
  post: Post,
  origin: string,
  options: { wordCount?: number; image?: string } = {},
) {
  const url = `${origin}/writing/${post.slug}/`;
  const image = options.image ? absoluteUrl(options.image, origin) : `${origin}/og.png`;
  const published = post.publishedAt ?? post.createdAt;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BlogPosting',
        '@id': `${url}#article`,
        headline: post.title,
        description: post.standfirst,
        datePublished: published,
        dateModified: post.updatedAt || published,
        inLanguage: 'en',
        articleSection: post.kicker,
        ...(post.tags.length ? { keywords: post.tags.join(', ') } : {}),
        ...(options.wordCount ? { wordCount: options.wordCount } : {}),
        author: { '@id': `${origin}/${PERSON_ID}`, '@type': 'Person', name: site.name, url: `${origin}/` },
        publisher: { '@id': `${origin}/${PERSON_ID}` },
        mainEntityOfPage: { '@type': 'WebPage', '@id': url },
        image: [image],
        url,
        isPartOf: { '@id': `${origin}/${WEBSITE_ID}` },
      },
      websiteSchema(origin),
      personSchema(origin),
      breadcrumbSchema(origin, [
        { name: 'Home', path: '/' },
        { name: 'Writing', path: '/writing/' },
        { name: post.title, path: `/writing/${post.slug}/` },
      ]),
    ],
  };
}

export function writingCollectionGraph(origin: string, posts: Post[]) {
  const url = `${origin}/writing/`;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': `${url}#page`,
        url,
        name: 'Writing — Uzoukwu Michael',
        description:
          'Essays by Uzoukwu Michael on markets, AI, offline-first products and go-to-market research in overlooked markets.',
        isPartOf: { '@id': `${origin}/${WEBSITE_ID}` },
        about: { '@id': `${origin}/${PERSON_ID}` },
        inLanguage: 'en',
        mainEntity: {
          '@type': 'ItemList',
          itemListElement: posts.map((post, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            url: `${origin}/writing/${post.slug}/`,
            name: post.title,
          })),
        },
      },
      breadcrumbSchema(origin, [
        { name: 'Home', path: '/' },
        { name: 'Writing', path: '/writing/' },
      ]),
    ],
  };
}

export function signalCollectionGraph(origin: string, items: FeedItem[]) {
  const url = `${origin}/signal/`;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': `${url}#page`,
        url,
        name: 'Signal — Uzoukwu Michael',
        description: 'Short notes, pictures and video clips from Uzoukwu Michael.',
        isPartOf: { '@id': `${origin}/${WEBSITE_ID}` },
        about: { '@id': `${origin}/${PERSON_ID}` },
        inLanguage: 'en',
        mainEntity: {
          '@type': 'ItemList',
          itemListElement: items.map((item, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            name: item.body.slice(0, 90) || `Signal item ${item.id}`,
            url: item.linkUrl ? absoluteUrl(item.linkUrl, origin) : `${url}#item-${item.id}`,
          })),
        },
      },
      breadcrumbSchema(origin, [
        { name: 'Home', path: '/' },
        { name: 'Signal', path: '/signal/' },
      ]),
    ],
  };
}

export function speakableFactsSummary(): string {
  return `${stats.map((s) => `${s.num} ${s.label}`).join('; ')}. GTM research: ${gtmNotes.map((n) => n.title).join(' ')} Selected work: ${projects.map((p) => p.title).join(', ')}.`;
}

export const profileSameAs = socials.filter((s) => s.id !== 'whatsapp' && s.id !== 'email').map((s) => s.href);
