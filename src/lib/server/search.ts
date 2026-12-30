import { askQuestions, faq, gtmNotes, projects, shelf, site, stats } from '../../data/site';
import { formatFullDate } from '../format';
import { listFeed } from './feed';
import { stripMarkdown, truncate } from './markdown';
import { listPublishedPosts, type Post } from './posts';
import { getNow, plainInline } from './settings';

/**
 * Lightweight semantic-ish search shared by /search/, /api/search,
 * /api/suggest and the scripted site assistant.
 *
 * No external service or embedding model: it combines token overlap,
 * prefix matching, phrase bonuses and a curated synonym map over every
 * published fact on the site (pages, essays, projects, GTM notes, FAQ,
 * Signal posts). Everything is rebuilt from the current database per call
 * so new essays and Signal posts are searchable immediately.
 */

export type SearchKind = 'page' | 'essay' | 'project' | 'note' | 'faq' | 'signal' | 'topic';

export type SearchResult = {
  title: string;
  url: string;
  kind: SearchKind;
  kicker: string;
  snippet: string;
  score: number;
};

export type SuggestKind = 'page' | 'essay' | 'project' | 'faq' | 'topic';

export type Suggestion = {
  label: string;
  href: string;
  kind: SuggestKind;
  hint: string;
};

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'am', 'do', 'does', 'did', 'you', 'your', 'yours',
  'what', 'how', 'who', 'why', 'when', 'where', 'which', 'to', 'of', 'and', 'in', 'on', 'for', 'with', 'can', 'could',
  'would', 'should', 'will', 'i', 'me', 'my', 'mine', 'about', 'it', 'this', 'that', 'these', 'those', 'have', 'has',
  'had', 'from', 'at', 'by', 'as', 'or', 'if', 'not', 'but', 'so', 'just', 'tell', 'know', 'more', 'any', 'there',
  'their', 'they', 'them', 'he', 'his', 'him', 'she', 'her', 'we', 'us', 'our', 'please', 'really', 'actually', 'go',
  'into', 'than', 'then', 'also', 'some', 'get', 'got', 'out', 'up', 'down', 'over', 'under', 'again', 'own', 'same',
]);

export function normalizeText(input: string): string {
  return input
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s+#-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Tokenize a query or document, dropping filler words. */
export function tokenize(input: string): string[] {
  return normalizeText(input)
    .replace(/[+#]/g, ' ')
    .split(/\s+/)
    .map((t) => t.replace(/^-+|-+$/g, ''))
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
}

/** Curated synonym/intent expansion groups (plain-English semantic bridge). */
const SYNONYMS: Record<string, string[]> = {
  ai: ['artificial intelligence', 'machine learning', 'automation', 'llm', 'smart'],
  artificial: ['ai', 'machine learning', 'automation'],
  intelligence: ['ai', 'market intelligence', 'briefings', 'nexus'],
  gtm: ['go to market', 'go-to-market', 'distribution', 'sales', 'growth', 'marketing'],
  distribution: ['gtm', 'go to market', 'sales', 'channels', 'selling'],
  sales: ['gtm', 'distribution', 'selling'],
  selling: ['sales', 'gtm', 'distribution'],
  growth: ['gtm', 'distribution', 'sales'],
  marketing: ['gtm', 'distribution', 'growth'],
  hotel: ['hotels', 'hospitality', 'front desk', 'booking', 'bookings', 'pilot'],
  hotels: ['hotel', 'hospitality', 'front desk', 'booking'],
  hospitality: ['hotel', 'hotels', 'front desk', 'booking'],
  booking: ['bookings', 'hotel', 'front desk'],
  shop: ['shops', 'small business', 'small businesses', 'retail', 'kindling', 'sme'],
  shops: ['shop', 'small business', 'retail', 'sme'],
  retail: ['shop', 'small business', 'sme', 'kindling'],
  sme: ['small business', 'shop', 'kindling'],
  small: ['small business', 'shops', 'kindling'],
  payment: ['payments', 'fintech', 'money', 'installment', 'installments', 'paystack'],
  payments: ['payment', 'fintech', 'money', 'installment'],
  fintech: ['payment', 'payments', 'money', 'installment'],
  money: ['payment', 'payments', 'fintech', 'installment'],
  installment: ['payments', 'fintech', 'trudom', 'property'],
  offline: ['offline first', 'pwa', 'sync', 'network'],
  pwa: ['offline', 'offline first', 'progressive web app', 'sync'],
  sync: ['offline', 'pwa', 'network'],
  network: ['offline', 'sync', 'connectivity'],
  nigeria: ['nigerian', 'africa', 'african', 'imo', 'lagos', 'emerging markets'],
  nigerian: ['nigeria', 'africa', 'african', 'imo'],
  africa: ['african', 'nigeria', 'emerging markets', 'overlooked markets'],
  african: ['africa', 'nigeria', 'emerging markets'],
  bio: ['about', 'who', 'founder', 'background', 'profile', 'about me'],
  about: ['bio', 'who', 'founder', 'background'],
  who: ['about', 'bio', 'founder'],
  founder: ['about', 'bio', 'who', 'ceo'],
  contact: ['email', 'whatsapp', 'hire', 'talk', 'message', 'reach', 'linkedin', 'get in touch'],
  email: ['contact', 'reach', 'message', 'gmail'],
  whatsapp: ['contact', 'message', 'reach'],
  hire: ['contact', 'work with', 'pilot', 'partner', 'consulting'],
  work: ['hire', 'projects', 'pilot', 'contact'],
  pilot: ['pilots', 'hotel', 'partnership', 'trial', 'hotelpulse'],
  pilots: ['pilot', 'hotel', 'hotelpulse', 'partnership'],
  partner: ['partnership', 'design partner', 'trudom', 'pilot'],
  writing: ['essays', 'essay', 'notebook', 'blog', 'articles', 'posts'],
  essays: ['writing', 'essay', 'notebook', 'blog', 'articles'],
  essay: ['writing', 'notebook', 'article', 'blog'],
  blog: ['writing', 'essays', 'notebook'],
  notebook: ['writing', 'essays', 'notebooks'],
  privacy: ['data', 'cookies', 'analytics', 'tracking', 'policy'],
  cookies: ['privacy', 'analytics', 'tracking'],
  analytics: ['privacy', 'measurement', 'pageviews', 'stats'],
  terms: ['legal', 'conditions', 'liability', 'rules'],
  legal: ['terms', 'privacy', 'conditions'],
  conditions: ['terms', 'legal', 'rules'],
  nexus: ['intelligence', 'market intelligence', 'briefings', 'investors'],
  market: ['markets', 'intelligence', 'briefings', 'investors'],
  markets: ['market', 'intelligence', 'investors', 'briefings'],
  briefings: ['briefing', 'market intelligence', 'nexus'],
  investing: ['investors', 'markets', 'nexus'],
  investors: ['investing', 'markets', 'nexus'],
  trudom: ['property', 'real estate', 'developers', 'installment', 'payments'],
  property: ['real estate', 'trudom', 'developers'],
  developer: ['developers', 'property', 'trudom'],
  search: ['find', 'look up', 'explore', 'browse'],
  find: ['search', 'look up'],
  resume: ['cv', 'experience', 'career', 'background'],
  cv: ['resume', 'experience', 'career'],
  proof: ['receipts', 'tests', 'evidence', 'numbers', 'checks'],
  receipts: ['proof', 'tests', 'numbers'],
  help: ['contact', 'work with', 'collaborate'],
  build: ['building', 'projects', 'built', 'shipping'],
  building: ['build', 'projects', 'now'],
  now: ['currently', 'building', 'current'],
  currently: ['now', 'current', 'building'],
  design: ['designing', 'product', 'ux', 'ui'],
  product: ['products', 'building', 'design'],
  products: ['product', 'projects'],
  tech: ['technology', 'software', 'ai', 'engineering'],
  technology: ['tech', 'software', 'engineering'],
  software: ['engineering', 'programmer', 'developer', 'products'],
  programmer: ['developer', 'engineer', 'software'],
  engineer: ['programmer', 'developer', 'software'],
};

// Normalise unless otherwise noted; build token-level expansion index once.
const EXPANSION_INDEX = new Map<string, Set<string>>();
for (const [key, phrases] of Object.entries(SYNONYMS)) {
  const keyTokens = tokenize(key);
  const extraTokens = phrases.flatMap((phrase) => tokenize(phrase));
  for (const token of keyTokens) {
    let set = EXPANSION_INDEX.get(token);
    if (!set) {
      set = new Set();
      EXPANSION_INDEX.set(token, set);
    }
    for (const extra of extraTokens) {
      if (extra !== token && !STOP_WORDS.has(extra)) set.add(extra);
    }
  }
}

/** Tokens plus semantically related tokens from the curated synonym map. */
export function expandTokens(tokens: string[]): string[] {
  const out = new Set<string>();
  for (const token of tokens) {
    out.add(token);
    const related = EXPANSION_INDEX.get(token);
    if (related) for (const extra of related) out.add(extra);
  }
  return [...out];
}

/** Query tokens + synonym expansions, used by the scripted assistant too. */
export function expandQueryTokens(input: string): string[] {
  return expandTokens(tokenize(input));
}

type SearchDoc = {
  id: string;
  title: string;
  url: string;
  kind: SearchKind;
  kicker: string;
  summary: string;
  body: string;
  keywords: string;
  boost: number;
  titleTokens: Set<string>;
  keywordTokens: Set<string>;
  summaryTokens: Set<string>;
  bodyTokens: Set<string>;
  titleNorm: string;
};

function makeDoc(input: Omit<SearchDoc, 'titleTokens' | 'keywordTokens' | 'summaryTokens' | 'bodyTokens' | 'titleNorm'>): SearchDoc {
  return {
    ...input,
    titleTokens: new Set(tokenize(input.title)),
    keywordTokens: new Set(tokenize(input.keywords)),
    summaryTokens: new Set(tokenize(input.summary)),
    bodyTokens: new Set(tokenize(input.body)),
    titleNorm: normalizeText(input.title),
  };
}

let cachedDocs: { stamp: string; docs: SearchDoc[] } | null = null;

function contentStamp(): string {
  try {
    const posts = listPublishedPosts();
    const feed = listFeed({ limit: 40 });
    const now = getNow();
    return [
      posts.map((p) => `${p.id}:${p.updatedAt}`).join(','),
      feed.map((f) => `${f.id}:${f.updatedAt}`).join(','),
      now.paragraph.length,
      now.heading,
      site.updated,
    ].join('|');
  } catch {
    return 'fallback';
  }
}

/** Build the searchable index from current site content. */
export function buildDocs(): SearchDoc[] {
  const stamp = contentStamp();
  if (cachedDocs && cachedDocs.stamp === stamp) return cachedDocs.docs;

  const docs: SearchDoc[] = [];

  docs.push(
    makeDoc({
      id: 'page-home',
      title: 'Home — Uzoukwu Michael',
      url: '/',
      kind: 'page',
      kicker: 'Page',
      summary: 'Founder and CEO of Nexus Intelligence. I build AI products and research go-to-market for markets that are usually served last.',
      body: 'Selected work: Nexus Intelligence, HotelPulse, Kindling, Trudom. GTM research notes, Now, Signal, writing, FAQ and contact form.',
      keywords: 'home start profile overview work projects hire contact',
      boost: 0.9,
    }),
    makeDoc({
      id: 'page-writing',
      title: 'Writing — Notebook',
      url: '/writing/',
      kind: 'page',
      kicker: 'Archive',
      summary: 'Essays and field notes on markets, AI, offline-first products and go-to-market research in overlooked markets.',
      body: 'All published essays and field notes by Uzoukwu Michael, newest first. RSS feed available.',
      keywords: 'writing essays notebook blog archive articles all posts',
      boost: 1.1,
    }),
    makeDoc({
      id: 'page-signal',
      title: 'Signal — Notes, pictures and clips',
      url: '/signal/',
      kind: 'page',
      kicker: 'Feed',
      summary: 'Short updates from the desk and the build: notes, photos and video clips between essays.',
      body: 'Short notes, pictures and video clips posted by Uzoukwu Michael, newest first.',
      keywords: 'signal feed notes photos clips updates short posts',
      boost: 1.0,
    }),
    makeDoc({
      id: 'page-search',
      title: 'Search this site',
      url: '/search/',
      kind: 'page',
      kicker: 'Tool',
      summary: 'Search essays, Signal posts, projects, GTM notes and straight answers across uzoukwumichael’s personal site.',
      body: 'Site search with smart autocomplete and semantic suggestions.',
      keywords: 'search find look up explore browse site',
      boost: 0.7,
    }),
    makeDoc({
      id: 'page-contact',
      title: 'Contact Uzoukwu Michael',
      url: '/#contact',
      kind: 'page',
      kicker: 'Contact',
      summary: `Send a message through the contact form, or reach Uzoukwu by email (${site.email}), WhatsApp (${site.whatsappDisplay}) or LinkedIn. Hotel pilots, design partners, GTM conversations and consulting enquiries are welcome.`,
      body: 'Contact form lands in the inbox. Usually replies within two working days. Open to hotel pilots for HotelPulse, design partners for Trudom, investors, operators and strong objections.',
      keywords: 'contact hire work with email whatsapp linkedin message reach pilot partnership consulting',
      boost: 1.15,
    }),
    makeDoc({
      id: 'page-privacy',
      title: 'Privacy Policy',
      url: '/privacy/',
      kind: 'page',
      kicker: 'Legal',
      summary: 'How this site handles data: no advertising cookies, no third-party trackers, cookieless aggregate analytics, and what happens when you use the contact form or Ask assistant.',
      body: 'Privacy policy covering cookies, analytics, contact messages, AI assistant providers, hosting logs, data retention and your rights under the Nigeria Data Protection Act.',
      keywords: 'privacy policy data cookies analytics tracking gdpr ndpa contact form email assistant',
      boost: 0.8,
    }),
    makeDoc({
      id: 'page-terms',
      title: 'Terms & Conditions',
      url: '/terms/',
      kind: 'page',
      kicker: 'Legal',
      summary: 'The terms for using this website: content and intellectual property, acceptable use, third-party links, no professional advice, and limitation of liability.',
      body: 'Terms and conditions of use for Uzoukwu Michael’s personal website, including essays, Signal, site assistant and contact form.',
      keywords: 'terms conditions legal rules use liability copyright intellectual property',
      boost: 0.8,
    }),
  );

  // Projects & work.
  for (const project of projects) {
    docs.push(
      makeDoc({
        id: `project-${project.id}`,
        title: project.title,
        url: '/#work',
        kind: 'project',
        kicker: project.kicker,
        summary: project.description,
        body: `Proof: ${project.proof}. Tags: ${project.tags.join(', ')}.`,
        keywords: `${project.title} ${project.kicker} ${project.tags.join(' ')} work project product`,
        boost: 1.25,
      }),
    );
  }

  for (const item of shelf) {
    docs.push(
      makeDoc({
        id: `shelf-${item.name}`,
        title: item.name,
        url: '/#work',
        kind: 'project',
        kicker: 'Also on the shelf',
        summary: item.note,
        body: '',
        keywords: 'shelf project github code',
        boost: 0.75,
      }),
    );
  }

  // GTM working notes.
  for (const note of gtmNotes) {
    docs.push(
      makeDoc({
        id: `gtm-${note.number}`,
        title: note.title,
        url: '/#gtm',
        kind: 'note',
        kicker: `GTM research · ${note.tag}`,
        summary: note.body,
        body: '',
        keywords: `gtm research ${note.tag} ${note.title}`,
        boost: 1.05,
      }),
    );
  }

  // Now block.
  try {
    const now = getNow();
    docs.push(
      makeDoc({
        id: 'now',
        title: `Now — ${plainInline(now.heading)}`,
        url: '/#now',
        kind: 'page',
        kicker: now.kicker,
        summary: now.paragraph,
        body: `${now.facts.map((f) => `${f.label}: ${f.value}`).join('. ')}. ${now.openers}`,
        keywords: 'now currently building reading open to',
        boost: 0.9,
      }),
    );
  } catch {
    // The Now block needs the database; skip it if unavailable.
  }

  // Proof in numbers + FAQ + Ask chips.
  const proofAnswer = stats.map((s) => `${s.num} ${s.label}`).join('; ');
  docs.push(
    makeDoc({
      id: 'page-proof',
      title: 'Proof in numbers',
      url: '/#work',
      kind: 'page',
      kicker: 'Track record',
      summary: proofAnswer,
      body: '',
      keywords: 'proof numbers stats tests checks results track record',
      boost: 0.9,
    }),
  );

  faq.forEach((item, index) => {
    docs.push(
      makeDoc({
        id: `faq-${index}`,
        title: item.question,
        url: '/#faq',
        kind: 'faq',
        kicker: 'Straight answer',
        summary: item.answer,
        body: '',
        keywords: `faq question answer ${item.question}`,
        boost: 1.05,
      }),
    );
  });

  askQuestions.forEach((item, index) => {
    docs.push(
      makeDoc({
        id: `ask-${index}`,
        title: item.question,
        url: '/#ask',
        kind: 'faq',
        kicker: 'Ask my work',
        summary: item.answer,
        body: '',
        keywords: `ask assistant question ${item.question}`,
        boost: 0.95,
      }),
    );
  });

  // Published essays: the richest content on the site.
  let posts: Post[] = [];
  try {
    posts = listPublishedPosts();
  } catch {
    posts = [];
  }
  for (const post of posts) {
    const plain = stripMarkdown(post.body);
    docs.push(
      makeDoc({
        id: `essay-${post.id}`,
        title: post.title,
        url: `/writing/${post.slug}/`,
        kind: 'essay',
        kicker: `${post.kicker}${post.publishedAt ? ` · ${formatFullDate(post.publishedAt)}` : ''}`,
        summary: post.standfirst,
        body: plain,
        keywords: `${post.title} ${post.kicker} ${post.tags.join(' ')} essay writing notebook`,
        boost: post.startHere ? 1.3 : 1.15,
      }),
    );
  }

  // Signal posts.
  try {
    for (const item of listFeed({ limit: 40 })) {
      const summary = truncate(item.body || (item.kind === 'image' ? 'Photo update' : 'Video clip'), 220);
      docs.push(
        makeDoc({
          id: `signal-${item.id}`,
          title: truncate(item.body || (item.kind === 'image' ? 'Signal photo' : item.kind === 'video' ? 'Signal clip' : 'Signal note'), 90),
          url: `/signal/#item-${item.id}`,
          kind: 'signal',
          kicker: `Signal · ${formatFullDate(item.createdAt)}`,
          summary,
          body: `${item.body} ${item.mediaAlt || ''}`,
          keywords: `signal ${item.kind} ${item.body}`,
          boost: 0.85,
        }),
      );
    }
  } catch {
    // No database yet: static pages still searchable.
  }

  cachedDocs = { stamp, docs };
  return docs;
}

function makeSnippet(text: string, queryTokens: string[], expanded: string[], max = 170): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  if (clean.length <= max) return clean;
  const lower = clean.toLowerCase();
  let at = -1;
  for (const token of [...queryTokens, ...expanded]) {
    if (token.length < 3) continue;
    const idx = lower.indexOf(token);
    if (idx !== -1 && (at === -1 || idx < at)) at = idx;
  }
  if (at === -1) return `${clean.slice(0, max - 1).trimEnd()}…`;
  const start = Math.max(0, at - Math.floor(max * 0.35));
  const end = Math.min(clean.length, start + max);
  let slice = clean.slice(start, end).trim();
  if (start > 0) slice = `…${slice}`;
  if (end < clean.length) slice = `${slice.trimEnd()}…`;
  return slice;
}

function scoreDoc(doc: SearchDoc, queryTokens: string[], expanded: string[], phrase: string): number {
  const direct = new Set(queryTokens);
  const extra = expanded.filter((t) => !direct.has(t));
  const all = expanded;
  if (!all.length) return 0;

  let score = 0;

  const fieldScore = (field: Set<string>, weight: number): number => {
    if (!field.size) return 0;
    let hit = 0;
    for (const token of direct) {
      if (field.has(token)) {
        hit += token.length >= 5 ? 2 : 1;
        continue;
      }
      // Prefix match (e.g. "hot" → "hotel", "kind" → "kindling").
      if (token.length >= 3) {
        for (const word of field) {
          if (word !== token && word.startsWith(token)) {
            hit += 0.75;
            break;
          }
        }
      }
    }
    for (const token of extra) {
      if (field.has(token)) hit += token.length >= 5 ? 0.9 : 0.5;
    }
    return hit * weight;
  };

  score += fieldScore(doc.titleTokens, 4);
  score += fieldScore(doc.keywordTokens, 2.4);
  score += fieldScore(doc.summaryTokens, 2);
  score += fieldScore(doc.bodyTokens, 0.9);

  if (queryTokens.length > 1 && phrase) {
    if (doc.titleNorm.includes(phrase)) score += 12;
    else if (normalizeText(doc.keywords).includes(phrase)) score += 7;
    else if (normalizeText(doc.summary).includes(phrase)) score += 4;
    else if (normalizeText(doc.body).includes(phrase)) score += 2;
  }

  // Exact title hit is a strong signal.
  if (phrase && doc.titleNorm === phrase) score += 10;
  if (phrase && doc.titleNorm.startsWith(phrase) && phrase.length >= 4) score += 4;

  return score > 0 ? score * doc.boost : 0;
}

export type SearchResponse = {
  query: string;
  results: SearchResult[];
  total: number;
  tookMs: number;
};

export function searchSite(rawQuery: string, limit = 20): SearchResponse {
  const started = Date.now();
  const query = rawQuery.replace(/\s+/g, ' ').trim().slice(0, 100);
  const queryTokens = tokenize(query);
  const expanded = expandTokens(queryTokens);
  const phrase = queryTokens.join(' ');
  const cap = Math.max(1, Math.min(50, limit));

  if (!queryTokens.length) {
    return { query, results: [], total: 0, tookMs: Date.now() - started };
  }

  const scored = buildDocs()
    .map((doc) => ({ doc, score: scoreDoc(doc, queryTokens, expanded, phrase) }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || a.doc.title.localeCompare(b.doc.title));

  const results: SearchResult[] = scored.slice(0, cap).map(({ doc, score }) => {
    const source = doc.summary.length >= 60 ? doc.summary : doc.body || doc.summary;
    return {
      title: doc.title,
      url: doc.url,
      kind: doc.kind,
      kicker: doc.kicker,
      snippet: makeSnippet(source, queryTokens, expanded),
      score: Math.round(score * 100) / 100,
    };
  });

  return { query, results, total: scored.length, tookMs: Date.now() - started };
}

export const POPULAR_QUERIES: { label: string; kind: SuggestKind; hint: string }[] = [
  { label: 'GTM research', kind: 'topic', hint: 'Topic' },
  { label: 'What is Kindling?', kind: 'topic', hint: 'Topic' },
  { label: 'HotelPulse hotel pilot', kind: 'topic', hint: 'Topic' },
  { label: 'offline-first design', kind: 'topic', hint: 'Topic' },
  { label: 'Nexus Intelligence', kind: 'topic', hint: 'Topic' },
  { label: 'How to work with Uzoukwu', kind: 'topic', hint: 'Topic' },
];

export function suggestSite(rawQuery: string, limit = 8): Suggestion[] {
  const query = rawQuery.replace(/\s+/g, ' ').trim().slice(0, 60);
  const cap = Math.max(1, Math.min(10, limit));
  if (!query) {
    const shortcuts: Suggestion[] = [
      { label: 'Writing — Notebook', href: '/writing/', kind: 'page', hint: 'All essays' },
      { label: 'Signal — Notes, pictures and clips', href: '/signal/', kind: 'page', hint: 'Short updates' },
      ...POPULAR_QUERIES.slice(0, 4).map((item) => ({
        label: item.label,
        href: `/search/?q=${encodeURIComponent(item.label)}`,
        kind: item.kind,
        hint: 'Popular search',
      })),
    ];
    return shortcuts.slice(0, cap);
  }

  const tokens = tokenize(query);
  const lower = normalizeText(query);
  if (!tokens.length) return [];
  const expanded = expandTokens(tokens);

  // Direct destinations (pages, essays, projects, FAQ) ranked by title/keyword relevance.
  const direct = buildDocs()
    .map((doc) => {
      const titleTokens = doc.titleTokens;
      const keywordTokens = doc.keywordTokens;
      let score = 0;
      for (const token of tokens) {
        if (titleTokens.has(token)) score += token.length >= 5 ? 5 : 3;
        else if (token.length >= 3 && [...titleTokens].some((w) => w.startsWith(token))) score += 2.5;
        else if (keywordTokens.has(token)) score += 1.6;
        else if ([...expanded].some((e) => e !== token && (titleTokens.has(e) || keywordTokens.has(e)))) score += 0.7;
      }
      if (doc.titleNorm.startsWith(lower) && lower.length >= 2) score += 6;
      else if (doc.titleNorm.includes(lower) && lower.length >= 3) score += 3;
      return { doc, score: score > 0 ? score * doc.boost : 0 };
    })
    .filter((item) => item.score > 0 && item.doc.kind !== 'signal' && item.doc.kind !== 'note')
    .sort((a, b) => b.score - a.score || a.doc.title.localeCompare(b.doc.title));

  const out: Suggestion[] = [];
  const seen = new Set<string>();
  const push = (item: Suggestion) => {
    const key = item.label.toLowerCase();
    if (seen.has(key) || out.length >= cap) return;
    seen.add(key);
    out.push(item);
  };

  for (const { doc } of direct) {
    if (out.length >= cap - 2) break;
    const hint =
      doc.kind === 'essay' ? 'Essay' : doc.kind === 'faq' ? 'Answer' : doc.kind === 'project' ? 'Project' : doc.kind === 'page' ? 'Page' : 'Result';
    push({ label: doc.title, href: doc.url, kind: doc.kind as SuggestKind, hint });
  }

  // Query refinements / popular queries.
  for (const item of POPULAR_QUERIES) {
    const norm = normalizeText(item.label);
    if (norm.includes(lower) || tokens.some((t) => norm.split(' ').some((w) => w.startsWith(t)))) {
      push({ label: item.label, href: `/search/?q=${encodeURIComponent(item.label)}`, kind: item.kind, hint: 'Search suggestion' });
    }
  }

  // Always leave the typed query one click away.
  if (out.length < cap) {
    push({ label: `Search for “${query}”`, href: `/search/?q=${encodeURIComponent(query)}`, kind: 'topic', hint: 'Search' });
  }

  return out.slice(0, cap);
}

/** Pick related essays for the end of an essay (shared tags, title terms and body terms). */
export function relatedPosts(current: Post, all: Post[], limit = 2): Post[] {
  const currentTags = new Set(current.tags.map((t) => t.toLowerCase()));
  const currentTitle = new Set(tokenize(`${current.title} ${current.standfirst} ${current.kicker}`));
  const currentBody = new Set(tokenize(stripMarkdown(current.body)));

  const scored = all
    .filter((post) => post.id !== current.id)
    .map((post) => {
      let score = 0;
      for (const tag of post.tags) {
        if (currentTags.has(tag.toLowerCase())) score += 4;
      }
      const titleTokens = new Set(tokenize(`${post.title} ${post.standfirst} ${post.kicker}`));
      for (const token of titleTokens) {
        if (currentTitle.has(token)) score += token.length >= 5 ? 2.5 : 1.2;
      }
      for (const token of titleTokens) {
        if (currentBody.has(token)) score += token.length >= 5 ? 1.2 : 0.5;
      }
      // Light body overlap: shared long words say the two essays cover the same ground.
      const bodyTokens = new Set(tokenize(stripMarkdown(post.body)));
      let bodyOverlap = 0;
      for (const token of bodyTokens) {
        if (token.length >= 5 && currentBody.has(token)) bodyOverlap += 1;
      }
      score += Math.min(bodyOverlap, 12) * 0.25;
      const sharedTag = post.tags.some((tag) => currentTags.has(tag.toLowerCase()));
      const sharedKicker = post.kicker.split('·')[0]?.trim().toLowerCase() === current.kicker.split('·')[0]?.trim().toLowerCase();
      if (sharedTag || sharedKicker) score += 2;
      return { post, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || (b.post.publishedAt ?? '').localeCompare(a.post.publishedAt ?? ''));

  const picked = scored.slice(0, limit).map((item) => item.post);
  if (picked.length < limit) {
    for (const post of all) {
      if (picked.length >= limit) break;
      if (post.id === current.id || picked.some((p) => p.id === post.id)) continue;
      picked.push(post);
    }
  }
  return picked;
}
