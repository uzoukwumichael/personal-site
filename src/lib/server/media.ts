import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { getDb } from './db';
import { uploadsDir } from './env';

export type MediaKind = 'image' | 'video';

export type MediaRecord = {
  id: number;
  filename: string;
  url: string;
  originalName: string | null;
  mime: string;
  size: number;
  width: number | null;
  height: number | null;
  kind: MediaKind;
  alt: string;
  createdAt: string;
  usage?: number;
};

type Row = Record<string, unknown>;

export const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 150 * 1024 * 1024;

const IMAGE_MIME: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/avif': 'avif',
};

const VIDEO_MIME: Record<string, string> = {
  'video/mp4': 'mp4',
  'video/webm': 'webm',
};

const VIDEO_EXT_MIME: Record<string, string> = {
  mp4: 'video/mp4',
  m4v: 'video/mp4',
  webm: 'video/webm',
};

function mapMedia(row: Row, usage?: number): MediaRecord {
  const filename = String(row.filename);
  return {
    id: Number(row.id),
    filename,
    url: `/media/${filename}`,
    originalName: row.original_name ? String(row.original_name) : null,
    mime: String(row.mime),
    size: Number(row.size ?? 0),
    width: row.width === null || row.width === undefined ? null : Number(row.width),
    height: row.height === null || row.height === undefined ? null : Number(row.height),
    kind: row.kind === 'video' ? 'video' : 'image',
    alt: String(row.alt ?? ''),
    createdAt: String(row.created_at),
    usage,
  };
}

function usageFor(filename: string): number {
  const db = getDb();
  const url = `/media/${filename}`;
  const feed = db.prepare('SELECT COUNT(*) AS c FROM feed_items WHERE media_url = ?').get(url) as { c: number };
  const posts = db.prepare('SELECT COUNT(*) AS c FROM posts WHERE cover_url = ?').get(url) as { c: number };
  return Number(feed?.c ?? 0) + Number(posts?.c ?? 0);
}

export function listMedia(): MediaRecord[] {
  const rows = getDb().prepare('SELECT * FROM media ORDER BY created_at DESC, id DESC').all() as Row[];
  return rows.map((row) => mapMedia(row, usageFor(String(row.filename))));
}

export function getMedia(id: number): MediaRecord | null {
  const row = getDb().prepare('SELECT * FROM media WHERE id = ?').get(id) as Row | undefined;
  return row ? mapMedia(row, usageFor(String(row.filename))) : null;
}

/** Look up an uploaded media row from its public URL (`/media/<filename>`). */
export function getMediaByUrl(url: string | null | undefined): MediaRecord | null {
  const raw = (url || '').trim();
  if (!raw.startsWith('/media/')) return null;
  const filename = path.basename(raw.split('?')[0]!.split('#')[0]!);
  if (!filename) return null;
  const row = getDb().prepare('SELECT * FROM media WHERE filename = ?').get(filename) as Row | undefined;
  return row ? mapMedia(row, 0) : null;
}

export function countMedia(): number {
  const row = getDb().prepare('SELECT COUNT(*) AS c FROM media').get() as { c: number } | undefined;
  return Number(row?.c ?? 0);
}

function safeName(original: string): string {
  const base = path.basename(original || 'file').replace(/[^\w.\- ]+/g, '_').slice(0, 120);
  return base || 'file';
}

function detectType(file: File): { kind: MediaKind; mime: string; ext: string } | null {
  const declared = (file.type || '').toLowerCase();
  const ext = safeName(file.name).split('.').pop()?.toLowerCase() || '';

  if (IMAGE_MIME[declared] && declared !== 'image/jpg') return { kind: 'image', mime: declared, ext: IMAGE_MIME[declared] };
  if (declared === 'image/jpg') return { kind: 'image', mime: 'image/jpeg', ext: 'jpg' };
  if (VIDEO_MIME[declared]) return { kind: 'video', mime: declared, ext: VIDEO_MIME[declared] };

  // Fall back to the extension when the browser does not know the MIME type.
  if (['jpg', 'jpeg'].includes(ext)) return { kind: 'image', mime: 'image/jpeg', ext: 'jpg' };
  if (ext === 'png') return { kind: 'image', mime: 'image/png', ext: 'png' };
  if (ext === 'webp') return { kind: 'image', mime: 'image/webp', ext: 'webp' };
  if (ext === 'gif') return { kind: 'image', mime: 'image/gif', ext: 'gif' };
  if (ext === 'avif') return { kind: 'image', mime: 'image/avif', ext: 'avif' };
  if (VIDEO_EXT_MIME[ext]) return { kind: 'video', mime: VIDEO_EXT_MIME[ext], ext };

  return null;
}

export type UploadResult = { ok: true; media: MediaRecord } | { ok: false; error: string; status?: number };

/** Validate, optimise and store an uploaded image or video on local disk. */
export async function saveUpload(file: File): Promise<UploadResult> {
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: 'No file received.', status: 400 };
  const detected = detectType(file);
  if (!detected) {
    return { ok: false, error: 'Unsupported file. Images: JPG, PNG, WebP, GIF, AVIF. Videos: MP4 or WebM.', status: 415 };
  }

  if (detected.kind === 'image' && file.size > MAX_IMAGE_BYTES) {
    return { ok: false, error: 'Image is larger than 15 MB. Resize it and try again.', status: 413 };
  }
  if (detected.kind === 'video' && file.size > MAX_VIDEO_BYTES) {
    return { ok: false, error: 'Video is larger than 150 MB. Trim or compress it and try again.', status: 413 };
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const token = randomBytes(8).toString('hex');
  const originalName = safeName(file.name);

  let filename: string;
  let mime: string;
  let width: number | null = null;
  let height: number | null = null;
  let output: Buffer;

  if (detected.kind === 'image') {
    try {
      if (detected.ext === 'gif') {
        const meta = await sharp(buffer, { animated: true, failOn: 'none' }).metadata();
        width = meta.width ?? null;
        height = meta.pageHeight ?? meta.height ?? null;
        filename = `img_${token}.gif`;
        mime = 'image/gif';
        output = buffer;
      } else {
        const pipeline = sharp(buffer, { failOn: 'none' }).rotate();
        const meta = await pipeline.metadata();
        const maxWidth = 2200;
        if (meta.width && meta.width > maxWidth) {
          pipeline.resize({ width: maxWidth, withoutEnlargement: true });
        }
        const result = await pipeline.webp({ quality: 84, effort: 4 }).toBuffer({ resolveWithObject: true });
        filename = `img_${token}.webp`;
        mime = 'image/webp';
        width = result.info.width;
        height = result.info.height;
        output = result.data;
      }
    } catch {
      return { ok: false, error: 'That image could not be read. Try exporting it again as JPG, PNG or WebP.', status: 422 };
    }
  } else {
    filename = `vid_${token}.${detected.ext}`;
    mime = detected.mime;
    output = buffer;
  }

  const dir = uploadsDir();
  fs.mkdirSync(dir, { recursive: true });
  await fs.promises.writeFile(path.join(dir, filename), output);

  const now = new Date().toISOString();
  const result = getDb()
    .prepare('INSERT INTO media (filename, original_name, mime, size, width, height, kind, alt, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(filename, originalName, mime, output.length, width, height, detected.kind, '', now);

  const media = getMedia(Number(result.lastInsertRowid));
  if (!media) return { ok: false, error: 'Could not save the file.', status: 500 };
  return { ok: true, media };
}

export function updateMediaAlt(id: number, alt: string): MediaRecord | null {
  getDb().prepare('UPDATE media SET alt = ? WHERE id = ?').run(alt.trim().slice(0, 240), id);
  return getMedia(id);
}

export function deleteMedia(id: number): { ok: true } | { ok: false; error: string; status: number } {
  const media = getMedia(id);
  if (!media) return { ok: false, error: 'File not found.', status: 404 };
  const used = usageFor(media.filename);
  if (used > 0) {
    return { ok: false, error: `Still used by ${used} post${used === 1 ? '' : 's'} or Signal item${used === 1 ? '' : 's'}. Remove it there first.`, status: 409 };
  }
  try {
    fs.unlinkSync(path.join(uploadsDir(), media.filename));
  } catch {
    // Already gone from disk: still remove the database row.
  }
  getDb().prepare('DELETE FROM media WHERE id = ?').run(id);
  return { ok: true };
}
