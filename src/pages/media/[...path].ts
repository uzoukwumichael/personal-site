import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import type { APIRoute } from 'astro';
import { uploadsDir } from '../../lib/server/env';

const MIME: Record<string, string> = {
  webp: 'image/webp',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  gif: 'image/gif',
  avif: 'image/avif',
  mp4: 'video/mp4',
  webm: 'video/webm',
};

const NAME_RE = /^(img|vid)_[a-f0-9]{16}\.(webp|jpg|jpeg|png|gif|avif|mp4|webm)$/;

function resolveFile(params: { path?: string }): { file: string; ext: string } | null {
  const name = path.basename(params.path || '');
  if (!NAME_RE.test(name)) return null;
  const ext = name.split('.').pop()!.toLowerCase();
  return { file: path.join(uploadsDir(), name), ext };
}

export const GET: APIRoute = async ({ params, request }) => {
  const resolved = resolveFile(params);
  if (!resolved) return new Response('Not found', { status: 404 });

  let stat: fs.Stats;
  try {
    stat = await fs.promises.stat(resolved.file);
  } catch {
    return new Response('Not found', { status: 404 });
  }

  const etag = `"${stat.size.toString(16)}-${Math.floor(stat.mtimeMs).toString(16)}"`;
  const headers: Record<string, string> = {
    'Content-Type': MIME[resolved.ext] || 'application/octet-stream',
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'public, max-age=31536000, immutable',
    ETag: etag,
    'Cross-Origin-Resource-Policy': 'same-origin',
  };

  if (request.headers.get('if-none-match') === etag) {
    return new Response(null, { status: 304, headers });
  }

  const range = request.headers.get('range');
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
    if (match) {
      let start = match[1] ? Number(match[1]) : 0;
      let end = match[2] ? Number(match[2]) : stat.size - 1;
      if (!match[1] && match[2]) {
        start = Math.max(0, stat.size - Number(match[2]));
        end = stat.size - 1;
      }
      if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= stat.size) {
        return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${stat.size}` } });
      }
      end = Math.min(end, stat.size - 1);
      const stream = fs.createReadStream(resolved.file, { start, end });
      return new Response(Readable.toWeb(stream) as ReadableStream, {
        status: 206,
        headers: {
          ...headers,
          'Content-Range': `bytes ${start}-${end}/${stat.size}`,
          'Content-Length': String(end - start + 1),
        },
      });
    }
  }

  const stream = fs.createReadStream(resolved.file);
  return new Response(Readable.toWeb(stream) as ReadableStream, {
    status: 200,
    headers: { ...headers, 'Content-Length': String(stat.size) },
  });
};

export const HEAD: APIRoute = async ({ params }) => {
  const resolved = resolveFile(params);
  if (!resolved) return new Response(null, { status: 404 });
  try {
    const stat = await fs.promises.stat(resolved.file);
    return new Response(null, {
      status: 200,
      headers: {
        'Content-Type': MIME[resolved.ext] || 'application/octet-stream',
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'public, max-age=31536000, immutable',
        'Content-Length': String(stat.size),
      },
    });
  } catch {
    return new Response(null, { status: 404 });
  }
};
