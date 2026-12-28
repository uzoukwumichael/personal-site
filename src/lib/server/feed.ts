import { getDb } from './db';
import { isoOrNull } from '../format';
import type { Validation } from './posts';

export type FeedKind = 'note' | 'image' | 'video';

export type FeedItem = {
  id: number;
  kind: FeedKind;
  body: string;
  mediaUrl: string | null;
  mediaType: string | null;
  mediaWidth: number | null;
  mediaHeight: number | null;
  mediaAlt: string | null;
  linkUrl: string | null;
  linkLabel: string | null;
  crosspostUrl: string | null;
  crosspostLabel: string | null;
  published: boolean;
  createdAt: string;
  updatedAt: string;
};

export type FeedInput = {
  kind: FeedKind;
  body: string;
  mediaUrl: string | null;
  mediaType: string | null;
  mediaWidth: number | null;
  mediaHeight: number | null;
  mediaAlt: string | null;
  linkUrl: string | null;
  linkLabel: string | null;
  crosspostUrl: string | null;
  crosspostLabel: string | null;
  published: boolean;
  createdAt: string | null;
};

type Row = Record<string, unknown>;

function mapFeed(row: Row): FeedItem {
  const kind: FeedKind = row.kind === 'image' || row.kind === 'video' ? row.kind : 'note';
  return {
    id: Number(row.id),
    kind,
    body: String(row.body ?? ''),
    mediaUrl: row.media_url ? String(row.media_url) : null,
    mediaType: row.media_type ? String(row.media_type) : null,
    mediaWidth: row.media_width === null || row.media_width === undefined ? null : Number(row.media_width),
    mediaHeight: row.media_height === null || row.media_height === undefined ? null : Number(row.media_height),
    mediaAlt: row.media_alt ? String(row.media_alt) : null,
    linkUrl: row.link_url ? String(row.link_url) : null,
    linkLabel: row.link_label ? String(row.link_label) : null,
    crosspostUrl: row.crosspost_url ? String(row.crosspost_url) : null,
    crosspostLabel: row.crosspost_label ? String(row.crosspost_label) : null,
    published: Number(row.published) === 1,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function listFeed(options: { includeHidden?: boolean; limit?: number } = {}): FeedItem[] {
  const db = getDb();
  const limit = options.limit && options.limit > 0 ? Math.min(options.limit, 200) : 100;
  const rows = options.includeHidden
    ? db.prepare('SELECT * FROM feed_items ORDER BY created_at DESC, id DESC LIMIT ?').all(limit)
    : db.prepare('SELECT * FROM feed_items WHERE published = 1 ORDER BY created_at DESC, id DESC LIMIT ?').all(limit);
  return (rows as Row[]).map(mapFeed);
}

export function getFeedItem(id: number): FeedItem | null {
  const row = getDb().prepare('SELECT * FROM feed_items WHERE id = ?').get(id) as Row | undefined;
  return row ? mapFeed(row) : null;
}

export function createFeedItem(input: FeedInput): FeedItem {
  const db = getDb();
  const now = new Date().toISOString();
  const createdAt = input.createdAt ?? now;
  const result = db
    .prepare(
      `INSERT INTO feed_items
        (kind, body, media_url, media_type, media_width, media_height, media_alt, link_url, link_label,
         crosspost_url, crosspost_label, published, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      input.kind,
      input.body,
      input.mediaUrl,
      input.mediaType,
      input.mediaWidth,
      input.mediaHeight,
      input.mediaAlt,
      input.linkUrl,
      input.linkLabel,
      input.crosspostUrl,
      input.crosspostLabel,
      input.published ? 1 : 0,
      createdAt,
      now,
    );
  return getFeedItem(Number(result.lastInsertRowid))!;
}

export function updateFeedItem(id: number, input: FeedInput): FeedItem | null {
  const existing = getFeedItem(id);
  if (!existing) return null;
  getDb()
    .prepare(
      `UPDATE feed_items SET
        kind = ?, body = ?, media_url = ?, media_type = ?, media_width = ?, media_height = ?, media_alt = ?,
        link_url = ?, link_label = ?, crosspost_url = ?, crosspost_label = ?, published = ?, created_at = ?, updated_at = ?
       WHERE id = ?`,
    )
    .run(
      input.kind,
      input.body,
      input.mediaUrl,
      input.mediaType,
      input.mediaWidth,
      input.mediaHeight,
      input.mediaAlt,
      input.linkUrl,
      input.linkLabel,
      input.crosspostUrl,
      input.crosspostLabel,
      input.published ? 1 : 0,
      input.createdAt ?? existing.createdAt,
      new Date().toISOString(),
      id,
    );
  return getFeedItem(id);
}

export function deleteFeedItem(id: number): boolean {
  const result = getDb().prepare('DELETE FROM feed_items WHERE id = ?').run(id);
  return Number(result.changes) > 0;
}

function text(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, max) : null;
}

function num(value: unknown): number | null {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
}

export function isAllowedLink(value: string): boolean {
  if (value.startsWith('/') && !value.startsWith('//')) return true;
  return /^https?:\/\//i.test(value);
}

export function validateFeedInput(raw: unknown): Validation<FeedInput> {
  if (!raw || typeof raw !== 'object') return { ok: false, error: 'Invalid request body.' };
  const r = raw as Record<string, unknown>;

  const kindRaw = String(r.kind ?? 'note');
  const kind: FeedKind = kindRaw === 'image' || kindRaw === 'video' ? kindRaw : 'note';

  const body = typeof r.body === 'string' ? r.body.replace(/\r\n/g, '\n').trim() : '';
  if (body.length > 1500) return { ok: false, error: 'Keep Signal posts under 1,500 characters.' };
  if (kind === 'note' && body.length < 2) return { ok: false, error: 'Write something before posting.' };

  let mediaUrl: string | null = null;
  if (kind === 'image' || kind === 'video') {
    mediaUrl = text(r.mediaUrl, 600);
    if (!mediaUrl) return { ok: false, error: 'Upload a photo or video first.' };
    if (!mediaUrl.startsWith('/media/') && !/^https?:\/\//i.test(mediaUrl)) {
      return { ok: false, error: 'The media URL is not allowed.' };
    }
  }

  const mediaType = kind === 'note' ? null : text(r.mediaType, 80) ?? (kind === 'video' ? 'video/mp4' : 'image/webp');
  const mediaAlt = kind === 'image' ? text(r.mediaAlt, 240) : text(r.mediaAlt, 240);

  const linkUrl = text(r.linkUrl, 600);
  if (linkUrl && !isAllowedLink(linkUrl)) return { ok: false, error: 'The link must start with https:// or /.' };
  const linkLabel = linkUrl ? text(r.linkLabel, 60) ?? 'Read more' : null;

  const crosspostUrl = text(r.crosspostUrl, 600);
  if (crosspostUrl && !/^https?:\/\//i.test(crosspostUrl)) {
    return { ok: false, error: 'The cross-post link must start with https://.' };
  }
  const crosspostLabel = crosspostUrl ? text(r.crosspostLabel, 40) ?? 'social' : null;

  let createdAt: string | null = null;
  if (typeof r.createdAt === 'string' && r.createdAt.trim()) {
    createdAt = isoOrNull(r.createdAt);
    if (!createdAt) return { ok: false, error: 'That date is not valid.' };
  }

  return {
    ok: true,
    value: {
      kind,
      body,
      mediaUrl,
      mediaType,
      mediaWidth: kind === 'note' ? null : num(r.mediaWidth),
      mediaHeight: kind === 'note' ? null : num(r.mediaHeight),
      mediaAlt,
      linkUrl,
      linkLabel,
      crosspostUrl,
      crosspostLabel,
      published: r.published !== false && r.published !== 0 && r.published !== 'false',
      createdAt,
    },
  };
}
