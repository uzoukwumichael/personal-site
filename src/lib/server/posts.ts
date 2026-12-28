import { getDb } from './db';
import { isoOrNull } from '../format';
import { slugify } from './markdown';

export type PostStatus = 'draft' | 'published';

export type Post = {
  id: number;
  slug: string;
  title: string;
  standfirst: string;
  kicker: string;
  body: string;
  status: PostStatus;
  startHere: boolean;
  strip: string | null;
  coverUrl: string | null;
  coverAlt: string | null;
  tags: string[];
  seoTitle: string | null;
  seoDescription: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type PostInput = {
  slug?: string;
  title: string;
  standfirst: string;
  kicker: string;
  body: string;
  status: PostStatus;
  startHere: boolean;
  strip: string | null;
  coverUrl: string | null;
  coverAlt: string | null;
  tags: string[];
  seoTitle: string | null;
  seoDescription: string | null;
  publishedAt: string | null;
};

type Row = Record<string, unknown>;

function parseTags(value: unknown): string[] {
  if (typeof value !== 'string') return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.filter((t): t is string => typeof t === 'string') : [];
  } catch {
    return [];
  }
}

function mapPost(row: Row): Post {
  return {
    id: Number(row.id),
    slug: String(row.slug),
    title: String(row.title),
    standfirst: String(row.standfirst ?? ''),
    kicker: String(row.kicker ?? ''),
    body: String(row.body ?? ''),
    status: row.status === 'published' ? 'published' : 'draft',
    startHere: Number(row.start_here) === 1,
    strip: row.strip ? String(row.strip) : null,
    coverUrl: row.cover_url ? String(row.cover_url) : null,
    coverAlt: row.cover_alt ? String(row.cover_alt) : null,
    tags: parseTags(row.tags),
    seoTitle: row.seo_title ? String(row.seo_title) : null,
    seoDescription: row.seo_description ? String(row.seo_description) : null,
    publishedAt: row.published_at ? String(row.published_at) : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function listPosts(options: { status?: PostStatus | 'all' } = {}): Post[] {
  const db = getDb();
  const status = options.status ?? 'all';
  const rows =
    status === 'all'
      ? db.prepare('SELECT * FROM posts ORDER BY COALESCE(published_at, created_at) DESC, id DESC').all()
      : db.prepare('SELECT * FROM posts WHERE status = ? ORDER BY COALESCE(published_at, created_at) DESC, id DESC').all(status);
  return (rows as Row[]).map(mapPost);
}

export function listPublishedPosts(): Post[] {
  return listPosts({ status: 'published' });
}

export function getPostById(id: number): Post | null {
  const row = getDb().prepare('SELECT * FROM posts WHERE id = ?').get(id) as Row | undefined;
  return row ? mapPost(row) : null;
}

export function getPublishedPostBySlug(slug: string): Post | null {
  const row = getDb().prepare("SELECT * FROM posts WHERE slug = ? AND status = 'published'").get(slug) as Row | undefined;
  return row ? mapPost(row) : null;
}

export function slugExists(slug: string, excludeId?: number): boolean {
  const db = getDb();
  const row = excludeId
    ? db.prepare('SELECT id FROM posts WHERE slug = ? AND id != ?').get(slug, excludeId)
    : db.prepare('SELECT id FROM posts WHERE slug = ?').get(slug);
  return Boolean(row);
}

export function uniquePostSlug(desired: string, excludeId?: number): string {
  const base = slugify(desired) || 'post';
  let candidate = base;
  let n = 2;
  while (slugExists(candidate, excludeId)) {
    candidate = `${base.slice(0, 74)}-${n}`;
    n += 1;
  }
  return candidate;
}

export function createPost(input: PostInput): Post {
  const db = getDb();
  const now = new Date().toISOString();
  const slug = uniquePostSlug(input.slug?.trim() || input.title);
  const publishedAt = input.status === 'published' ? (input.publishedAt ?? now) : input.publishedAt;
  const result = db
    .prepare(
      `INSERT INTO posts
        (slug, title, standfirst, kicker, body, status, start_here, strip, cover_url, cover_alt, tags, seo_title, seo_description, published_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      slug,
      input.title,
      input.standfirst,
      input.kicker,
      input.body,
      input.status,
      input.startHere ? 1 : 0,
      input.strip,
      input.coverUrl,
      input.coverAlt,
      JSON.stringify(input.tags),
      input.seoTitle,
      input.seoDescription,
      publishedAt,
      now,
      now,
    );
  return getPostById(Number(result.lastInsertRowid))!;
}

export function updatePost(id: number, input: PostInput): Post | null {
  const existing = getPostById(id);
  if (!existing) return null;
  const db = getDb();
  const now = new Date().toISOString();

  let slug = existing.slug;
  const wantedSlug = (input.slug ?? '').trim();
  if (wantedSlug) {
    const normalized = slugify(wantedSlug);
    if (!normalized) {
      // Keep the existing slug if the admin cleared it to something unusable.
    } else if (normalized !== existing.slug) {
      slug = uniquePostSlug(normalized, id);
    }
  }

  let publishedAt = input.publishedAt;
  if (input.status === 'published' && !publishedAt) {
    publishedAt = existing.publishedAt ?? now;
  }

  db.prepare(
    `UPDATE posts SET
      slug = ?, title = ?, standfirst = ?, kicker = ?, body = ?, status = ?, start_here = ?, strip = ?,
      cover_url = ?, cover_alt = ?, tags = ?, seo_title = ?, seo_description = ?, published_at = ?, updated_at = ?
     WHERE id = ?`,
  ).run(
    slug,
    input.title,
    input.standfirst,
    input.kicker,
    input.body,
    input.status,
    input.startHere ? 1 : 0,
    input.strip,
    input.coverUrl,
    input.coverAlt,
    JSON.stringify(input.tags),
    input.seoTitle,
    input.seoDescription,
    publishedAt,
    now,
    id,
  );
  return getPostById(id);
}

export function deletePost(id: number): boolean {
  const result = getDb().prepare('DELETE FROM posts WHERE id = ?').run(id);
  return Number(result.changes) > 0;
}

function optionalText(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, max);
}

function isAllowedUrl(value: string): boolean {
  if (value.startsWith('/') && !value.startsWith('//')) return true;
  return /^https?:\/\//i.test(value);
}

export type Validation<T> = { ok: true; value: T } | { ok: false; error: string };

export function validatePostInput(raw: unknown): Validation<PostInput> {
  if (!raw || typeof raw !== 'object') return { ok: false, error: 'Invalid request body.' };
  const r = raw as Record<string, unknown>;

  const title = typeof r.title === 'string' ? r.title.trim() : '';
  if (title.length < 2) return { ok: false, error: 'Give the post a title (at least 2 characters).' };
  if (title.length > 140) return { ok: false, error: 'Keep the title under 140 characters.' };

  const standfirst = typeof r.standfirst === 'string' ? r.standfirst.trim() : '';
  if (standfirst.length > 320) return { ok: false, error: 'Keep the standfirst under 320 characters.' };

  const kicker = (typeof r.kicker === 'string' ? r.kicker.trim() : '') || 'Note';
  if (kicker.length > 80) return { ok: false, error: 'Keep the kicker under 80 characters.' };

  const body = typeof r.body === 'string' ? r.body.replace(/\r\n/g, '\n') : '';
  if (body.length > 120_000) return { ok: false, error: 'That post is too long (120,000 character limit).' };

  const status: PostStatus = r.status === 'published' ? 'published' : 'draft';
  if (status === 'published') {
    if (standfirst.length < 10) return { ok: false, error: 'Add a standfirst before publishing (at least 10 characters).' };
    if (body.trim().length < 100) return { ok: false, error: 'Write at least a few paragraphs before publishing.' };
  }

  let slug: string | undefined;
  if (typeof r.slug === 'string' && r.slug.trim()) {
    const normalized = slugify(r.slug);
    if (!normalized) return { ok: false, error: 'The slug can only use letters, numbers and hyphens.' };
    slug = normalized;
  }

  const tagsRaw = Array.isArray(r.tags) ? r.tags : typeof r.tags === 'string' ? r.tags.split(',') : [];
  const tags = tagsRaw
    .filter((t): t is string => typeof t === 'string')
    .map((t) => t.trim().slice(0, 30))
    .filter(Boolean)
    .slice(0, 6);

  const strip = optionalText(r.strip, 180);
  const coverUrl = optionalText(r.coverUrl, 600);
  if (coverUrl && !isAllowedUrl(coverUrl)) return { ok: false, error: 'Cover image must be an uploaded file or an https:// URL.' };
  const coverAlt = optionalText(r.coverAlt, 200);
  const seoTitle = optionalText(r.seoTitle, 70);
  const seoDescription = optionalText(r.seoDescription, 180);

  let publishedAt: string | null = null;
  if (typeof r.publishedAt === 'string' && r.publishedAt.trim()) {
    publishedAt = isoOrNull(r.publishedAt);
    if (!publishedAt) return { ok: false, error: 'That publish date is not a valid date.' };
  }

  return {
    ok: true,
    value: {
      slug,
      title,
      standfirst,
      kicker,
      body,
      status,
      startHere: r.startHere === true || r.startHere === 1 || r.startHere === 'true' || r.startHere === 'on',
      strip,
      coverUrl,
      coverAlt,
      tags,
      seoTitle,
      seoDescription,
      publishedAt,
    },
  };
}
