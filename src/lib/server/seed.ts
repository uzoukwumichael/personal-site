import type { DatabaseSync } from 'node:sqlite';
import { nowDefaults, site } from '../../data/site';

// Launch essays live in src/content/essays as Markdown. They are bundled into the
// server and copied into SQLite the first time the database is created. After
// that, the admin is the source of truth and these files are only a seed.
const essayFiles = import.meta.glob('../../content/essays/*.md', {
  eager: true,
  query: '?raw',
  import: 'default',
}) as Record<string, string>;

type SeedEssay = {
  slug: string;
  title: string;
  standfirst: string;
  date: string;
  kicker: string;
  startHere: boolean;
  strip: string | null;
  body: string;
};

function unquote(value: string): string {
  const v = value.trim();
  if (v.startsWith('"')) {
    try {
      return JSON.parse(v) as string;
    } catch {
      return v.replace(/^"|"$/g, '');
    }
  }
  if (v.startsWith("'") && v.endsWith("'")) return v.slice(1, -1).replace(/''/g, "'");
  return v;
}

function parseEssay(raw: string, filePath: string): SeedEssay {
  const match = raw.replace(/^\uFEFF/, '').match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  const fm: Record<string, string> = {};
  let body = raw;
  if (match) {
    body = match[2];
    for (const line of match[1].split(/\r?\n/)) {
      const idx = line.indexOf(':');
      if (idx === -1) continue;
      fm[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
    }
  }
  const slug = filePath.split('/').pop()!.replace(/\.md$/, '');
  return {
    slug,
    title: unquote(fm.title || slug),
    standfirst: unquote(fm.standfirst || ''),
    date: fm.date || '2026-01-01',
    kicker: unquote(fm.kicker || 'Note'),
    startHere: (fm.startHere || '').toLowerCase() === 'true',
    strip: fm.strip ? unquote(fm.strip) : null,
    body: body.trim(),
  };
}

function getSetting(db: DatabaseSync, key: string): string | null {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key) as { value?: string } | undefined;
  return row?.value ?? null;
}

export function seedDatabase(db: DatabaseSync): void {
  if (getSetting(db, 'seeded_at')) return;

  const now = new Date().toISOString();
  const insertPost = db.prepare(`
    INSERT OR IGNORE INTO posts
      (slug, title, standfirst, kicker, body, status, start_here, strip, tags, published_at, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, 'published', ?, ?, '[]', ?, ?, ?)
  `);

  const essays = Object.entries(essayFiles)
    .map(([filePath, raw]) => parseEssay(raw, filePath))
    .sort((a, b) => (a.date < b.date ? 1 : -1));

  for (const essay of essays) {
    const publishedAt = new Date(`${essay.date}T09:00:00.000Z`).toISOString();
    insertPost.run(
      essay.slug,
      essay.title,
      essay.standfirst,
      essay.kicker,
      essay.body,
      essay.startHere ? 1 : 0,
      essay.strip,
      publishedAt,
      now,
      now,
    );
  }

  const insertFeed = db.prepare(`
    INSERT INTO feed_items
      (kind, body, link_url, link_label, published, created_at, updated_at)
    VALUES ('note', ?, ?, ?, 1, ?, ?)
  `);

  const seededFeed = [
    {
      body: 'GTM research note: in overlooked markets, the pilot is the marketing. Trust travels through people long before it travels through a funnel.',
      linkUrl: '/writing/what-i-mean-when-i-say-gtm-research/',
      linkLabel: 'Read the GTM field notes',
      date: '2026-12-26T08:30:00.000Z',
    },
    {
      body: 'Nexus Intelligence is coming back online soon. Seven regional editions, daily briefings, fill-aware setups and a record you can audit. More when the door is actually open.',
      linkUrl: '/writing/the-market-isnt-noisy-your-tools-are/',
      linkLabel: 'Why clarity is the product',
      date: '2026-12-23T10:00:00.000Z',
    },
    {
      body: 'Kindling is at 617 automated checks: 416 unit checks in 10 files and 201 browser checks in 7 suites. It is less a scoreboard than a brake pedal.',
      linkUrl: '/writing/what-617-checks-taught-me-about-ai-for-small-shops/',
      linkLabel: 'What 617 checks taught me',
      date: '2026-12-18T09:00:00.000Z',
    },
  ];

  for (const item of seededFeed) {
    insertFeed.run(item.body, item.linkUrl, item.linkLabel, item.date, item.date);
  }

  const setSetting = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');
  setSetting.run('now', JSON.stringify(nowDefaults));
  setSetting.run('seeded_at', now);
  setSetting.run('site_meta', JSON.stringify({ updated: site.updated }));
}
