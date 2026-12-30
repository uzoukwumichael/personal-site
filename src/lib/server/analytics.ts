import { getDb } from './db';

/**
 * First-party, cookieless analytics.
 *
 * We store only a public path, the day (West Africa Time) and an aggregated
 * view count. No IP addresses, cookies, user agents, referrers, query strings
 * or persistent identifiers are stored, so no cookie banner is required.
 */

const BOT_RE =
  /bot|crawl|spider|slurp|bingpreview|facebookexternalhit|embedly|preview|headless|lighthouse|pagespeed|curl|wget|python|axios|node-fetch|undici|uptime|monitor/i;

const DATE_FMT = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Africa/Lagos',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** YYYY-MM-DD in West Africa Time (UTC+1, no daylight saving). */
export function dayKey(date: Date = new Date()): string {
  return DATE_FMT.format(date);
}

export function isBotUserAgent(userAgent: string | null | undefined): boolean {
  const value = (userAgent || '').trim();
  if (!value) return true;
  return BOT_RE.test(value);
}

/** Normalise a pathname for counting: no query, no hash, lowercase, trailing slash. */
export function normalizeAnalyticsPath(pathname: string): string {
  let path = (pathname || '/').split('#')[0]!.split('?')[0]!.trim();
  if (!path.startsWith('/')) path = `/${path}`;
  if (path.length > 1) path = `${path.replace(/\/+$/, '')}/`;
  return path.toLowerCase();
}

/** Public HTML pages worth counting. Excludes admin, APIs, offline, 404 and assets. */
export function isTrackablePath(pathname: string): boolean {
  const path = normalizeAnalyticsPath(pathname);
  if (path === '/offline/') return false;
  if (path.startsWith('/admin') || path.startsWith('/api/') || path.startsWith('/media/')) return false;
  if (path.startsWith('/_astro/') || path.startsWith('/icons/') || path.startsWith('/.well-known/')) return false;
  return true;
}

export function recordPageview(pathname: string, when: Date = new Date()): void {
  try {
    const path = normalizeAnalyticsPath(pathname);
    if (!isTrackablePath(path)) return;
    const day = dayKey(when);
    getDb()
      .prepare(
        `INSERT INTO pageviews (path, day, views) VALUES (?, ?, 1)
         ON CONFLICT(path, day) DO UPDATE SET views = views + 1`,
      )
      .run(path, day);
  } catch {
    // Analytics must never break a page response.
  }
}

export type PageStat = { path: string; label: string; views: number };
export type DayStat = { day: string; label: string; views: number };

export type AnalyticsSummary = {
  today: number;
  last7: number;
  last30: number;
  total: number;
  topPages: PageStat[];
  daily: DayStat[];
  since: string | null;
};

const KNOWN_PAGES: Record<string, string> = {
  '/': 'Home',
  '/writing/': 'Writing (Notebook)',
  '/signal/': 'Signal',
  '/search/': 'Search',
  '/privacy/': 'Privacy Policy',
  '/terms/': 'Terms & Conditions',
};

function prettyPath(path: string): string {
  const known = KNOWN_PAGES[path];
  if (known) return known;
  if (path.startsWith('/writing/')) {
    const slug = path.slice('/writing/'.length).replace(/\/$/, '');
    return slug ? `Essay · ${slug}` : 'Writing';
  }
  return path;
}

function shiftDay(day: string, delta: number): string {
  const [y, m, d] = day.split('-').map(Number);
  const date = new Date(Date.UTC(y!, (m ?? 1) - 1, d ?? 1));
  date.setUTCDate(date.getUTCDate() + delta);
  return date.toISOString().slice(0, 10);
}

function shortDay(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  const date = new Date(Date.UTC(y!, (m ?? 1) - 1, d ?? 1));
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(date);
}

export function getAnalyticsSummary(now: Date = new Date()): AnalyticsSummary {
  const empty: AnalyticsSummary = { today: 0, last7: 0, last30: 0, total: 0, topPages: [], daily: [], since: null };
  try {
    const db = getDb();
    const today = dayKey(now);
    const start7 = shiftDay(today, -6);
    const start30 = shiftDay(today, -29);

    const sinceRow = db.prepare('SELECT MIN(day) AS since FROM pageviews').get() as { since?: string | null } | undefined;
    const totals = db
      .prepare(
        `SELECT
           COALESCE(SUM(CASE WHEN day = ? THEN views ELSE 0 END), 0) AS today,
           COALESCE(SUM(CASE WHEN day >= ? THEN views ELSE 0 END), 0) AS last7,
           COALESCE(SUM(CASE WHEN day >= ? THEN views ELSE 0 END), 0) AS last30,
           COALESCE(SUM(views), 0) AS total
         FROM pageviews`,
      )
      .get(today, start7, start30) as { today: number; last7: number; last30: number; total: number };

    const topRows = db
      .prepare('SELECT path, SUM(views) AS views FROM pageviews WHERE day >= ? GROUP BY path ORDER BY views DESC, path ASC LIMIT 8')
      .all(start30) as { path: string; views: number }[];

    const dayRows = db
      .prepare('SELECT day, SUM(views) AS views FROM pageviews WHERE day >= ? GROUP BY day ORDER BY day ASC')
      .all(start30) as { day: string; views: number }[];
    const byDay = new Map(dayRows.map((r) => [r.day, Number(r.views)]));

    const daily: DayStat[] = [];
    for (let i = 29; i >= 0; i -= 1) {
      const day = shiftDay(today, -i);
      daily.push({ day, label: shortDay(day), views: byDay.get(day) ?? 0 });
    }

    return {
      today: Number(totals?.today ?? 0),
      last7: Number(totals?.last7 ?? 0),
      last30: Number(totals?.last30 ?? 0),
      total: Number(totals?.total ?? 0),
      topPages: topRows.map((r) => ({ path: r.path, label: prettyPath(r.path), views: Number(r.views) })),
      daily,
      since: sinceRow?.since ?? null,
    };
  } catch {
    return empty;
  }
}
