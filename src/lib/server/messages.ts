import { getDb } from './db';

export type Message = {
  id: number;
  name: string;
  email: string;
  topic: string;
  body: string;
  read: boolean;
  createdAt: string;
};

type Row = Record<string, unknown>;

function mapMessage(row: Row): Message {
  return {
    id: Number(row.id),
    name: String(row.name),
    email: String(row.email),
    topic: String(row.topic ?? 'General'),
    body: String(row.body),
    read: Number(row.read) === 1,
    createdAt: String(row.created_at),
  };
}

export const CONTACT_TOPICS = [
  'Hotel pilot (HotelPulse)',
  'Design partner (Trudom)',
  'GTM research conversation',
  'Build or consulting enquiry',
  'Investor / partnership',
  'Just saying hi',
] as const;

export function createMessage(input: {
  name: string;
  email: string;
  topic: string;
  body: string;
  ipHash?: string | null;
  userAgent?: string | null;
}): Message {
  const db = getDb();
  const now = new Date().toISOString();
  const result = db
    .prepare('INSERT INTO messages (name, email, topic, body, read, created_at, ip_hash, user_agent) VALUES (?, ?, ?, ?, 0, ?, ?, ?)')
    .run(input.name, input.email, input.topic, input.body, now, input.ipHash ?? null, (input.userAgent ?? '').slice(0, 300) || null);
  return getMessage(Number(result.lastInsertRowid))!;
}

export function getMessage(id: number): Message | null {
  const row = getDb().prepare('SELECT * FROM messages WHERE id = ?').get(id) as Row | undefined;
  return row ? mapMessage(row) : null;
}

export function listMessages(): Message[] {
  return (getDb().prepare('SELECT * FROM messages ORDER BY created_at DESC, id DESC').all() as Row[]).map(mapMessage);
}

export function markMessage(id: number, read: boolean): Message | null {
  getDb().prepare('UPDATE messages SET read = ? WHERE id = ?').run(read ? 1 : 0, id);
  return getMessage(id);
}

export function markAllMessagesRead(): number {
  const result = getDb().prepare('UPDATE messages SET read = 1 WHERE read = 0').run();
  return Number(result.changes);
}

export function deleteMessage(id: number): boolean {
  const result = getDb().prepare('DELETE FROM messages WHERE id = ?').run(id);
  return Number(result.changes) > 0;
}

export function unreadMessageCount(): number {
  const row = getDb().prepare('SELECT COUNT(*) AS c FROM messages WHERE read = 0').get() as { c: number } | undefined;
  return Number(row?.c ?? 0);
}
