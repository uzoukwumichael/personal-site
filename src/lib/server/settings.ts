import { getDb } from './db';
import { nowDefaults, type NowContent } from '../../data/site';

export function getSetting(key: string): string | null {
  const row = getDb().prepare('SELECT value FROM settings WHERE key = ?').get(key) as { value?: string } | undefined;
  return row?.value ?? null;
}

export function setSetting(key: string, value: string): void {
  getDb().prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, value);
}

/** Escape everything, then restore a tiny allowlist of inline formatting tags. */
export function sanitizeInline(input: string): string {
  const escaped = input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
  return escaped.replace(/&lt;(\/?)(em|b|i|strong|br)\s*(\/?)&gt;/gi, (_m, slash: string, tag: string, selfClose: string) => {
    const lower = tag.toLowerCase();
    if (lower === 'br') return '<br />';
    return `<${slash}${lower}${selfClose ? ' /' : ''}>`;
  });
}

/**
 * Plain text for stored inline HTML (the sanitized heading). Strip the tiny tag
 * allowlist first, then decode entities once so "&" and literal "<" typed in the
 * editor survive as text without being escaped twice when rendered.
 */
export function plainInline(input: string): string {
  return input
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/?(?:em|b|i|strong)\b[^>]*>/gi, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

export function getNow(): NowContent {
  const raw = getSetting('now');
  if (!raw) return nowDefaults;
  try {
    const parsed = JSON.parse(raw) as Partial<NowContent>;
    const facts = Array.isArray(parsed.facts)
      ? parsed.facts
          .filter((f): f is { label: string; value: string } => Boolean(f) && typeof f.label === 'string' && typeof f.value === 'string')
          .slice(0, 5)
          .map((f) => ({ label: f.label.slice(0, 40), value: f.value.slice(0, 120) }))
      : nowDefaults.facts;
    return {
      kicker: typeof parsed.kicker === 'string' && parsed.kicker.trim() ? parsed.kicker.slice(0, 80) : nowDefaults.kicker,
      heading: typeof parsed.heading === 'string' && parsed.heading.trim() ? parsed.heading.slice(0, 200) : nowDefaults.heading,
      paragraph: typeof parsed.paragraph === 'string' && parsed.paragraph.trim() ? parsed.paragraph.slice(0, 800) : nowDefaults.paragraph,
      facts: facts.length ? facts : nowDefaults.facts,
      openers: typeof parsed.openers === 'string' ? parsed.openers.slice(0, 240) : nowDefaults.openers,
    };
  } catch {
    return nowDefaults;
  }
}

export type NowValidation = { ok: true; value: NowContent } | { ok: false; error: string };

export function validateNowInput(raw: unknown): NowValidation {
  if (!raw || typeof raw !== 'object') return { ok: false, error: 'Invalid request body.' };
  const r = raw as Record<string, unknown>;

  const kicker = typeof r.kicker === 'string' ? r.kicker.trim().slice(0, 80) : '';
  const heading = typeof r.heading === 'string' ? r.heading.trim().slice(0, 160) : '';
  const paragraph = typeof r.paragraph === 'string' ? r.paragraph.trim().slice(0, 700) : '';
  const openers = typeof r.openers === 'string' ? r.openers.trim().slice(0, 200) : '';

  if (!heading) return { ok: false, error: 'Add a heading for the Now section.' };
  if (!paragraph) return { ok: false, error: 'Add a short paragraph for the Now section.' };

  const rawFacts = Array.isArray(r.facts) ? r.facts : [];
  const facts = rawFacts
    .filter((f): f is Record<string, unknown> => Boolean(f) && typeof f === 'object')
    .map((f) => ({
      label: typeof f.label === 'string' ? f.label.trim().slice(0, 32) : '',
      value: typeof f.value === 'string' ? f.value.trim().slice(0, 110) : '',
    }))
    .filter((f) => f.label && f.value)
    .slice(0, 5);
  if (facts.length < 1) return { ok: false, error: 'Keep at least one Now fact.' };

  // Kicker is plain text rendered with normal escaping everywhere, so store it
  // raw. Heading allows the tiny inline allowlist; sanitizeInline escapes
  // everything else and the public page renders it with set:html.
  return {
    ok: true,
    value: {
      kicker,
      heading: sanitizeInline(heading),
      paragraph,
      facts,
      openers,
    },
  };
}

export function saveNow(input: NowContent): void {
  setSetting('now', JSON.stringify(input));
}
