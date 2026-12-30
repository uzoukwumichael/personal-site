import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { dataDir, uploadsDir } from './env';
import { seedDatabase } from './seed';

function migrate(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS posts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      standfirst TEXT NOT NULL DEFAULT '',
      kicker TEXT NOT NULL DEFAULT 'Note',
      body TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
      start_here INTEGER NOT NULL DEFAULT 0,
      strip TEXT,
      cover_url TEXT,
      cover_alt TEXT,
      tags TEXT NOT NULL DEFAULT '[]',
      seo_title TEXT,
      seo_description TEXT,
      published_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_posts_status_date ON posts (status, published_at DESC);

    CREATE TABLE IF NOT EXISTS feed_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kind TEXT NOT NULL DEFAULT 'note' CHECK (kind IN ('note', 'image', 'video')),
      body TEXT NOT NULL DEFAULT '',
      media_url TEXT,
      media_type TEXT,
      media_width INTEGER,
      media_height INTEGER,
      media_alt TEXT,
      link_url TEXT,
      link_label TEXT,
      crosspost_url TEXT,
      crosspost_label TEXT,
      published INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_feed_date ON feed_items (published, created_at DESC);

    CREATE TABLE IF NOT EXISTS media (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      filename TEXT NOT NULL UNIQUE,
      original_name TEXT,
      mime TEXT NOT NULL,
      size INTEGER NOT NULL DEFAULT 0,
      width INTEGER,
      height INTEGER,
      kind TEXT NOT NULL DEFAULT 'image' CHECK (kind IN ('image', 'video')),
      alt TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      topic TEXT NOT NULL DEFAULT 'General',
      body TEXT NOT NULL,
      read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      ip_hash TEXT,
      user_agent TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_messages_created ON messages (created_at DESC);

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    -- Cookieless, first-party aggregate page views. No IP addresses, no
    -- cookies, no user identifiers: just how many times a public path was
    -- viewed on a given day (Africa/Lagos).
    CREATE TABLE IF NOT EXISTS pageviews (
      path TEXT NOT NULL,
      day TEXT NOT NULL,
      views INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (path, day)
    );
    CREATE INDEX IF NOT EXISTS idx_pageviews_day ON pageviews (day);
  `);
}

export function getDb(): DatabaseSync {
  const g = globalThis as unknown as { __umDb?: DatabaseSync; __umDbDir?: string };
  const dir = dataDir();
  if (g.__umDb && g.__umDbDir === dir) return g.__umDb;

  fs.mkdirSync(dir, { recursive: true });
  fs.mkdirSync(uploadsDir(), { recursive: true });

  const db = new DatabaseSync(path.join(dir, 'site.db'));
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA busy_timeout = 5000;');
  migrate(db);
  seedDatabase(db);

  g.__umDb = db;
  g.__umDbDir = dir;
  return db;
}
