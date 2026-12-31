import { getAiProviders, type AiProvider } from './ai';
import { env } from './env';
import { stripMarkdown } from './markdown';

/**
 * AI writing helpers for the admin desk (post editor).
 *
 * Uses the configured AI providers (Groq first, then Gemini) to draft a
 * standfirst, SEO title + description, or tags from the essay. Every action has
 * a deterministic built-in fallback so the buttons keep working with no AI key
 * configured, and any provider error or malformed reply quietly falls back too.
 */

export type AiAssistAction = 'standfirst' | 'seo' | 'tags';

export type AiAssistInput = {
  action: AiAssistAction;
  title: string;
  standfirst: string;
  kicker: string;
  body: string;
  tags: string[];
};

export type AiAssistResult = {
  action: AiAssistAction;
  source: 'ai' | 'heuristic';
  standfirst?: string;
  seoTitle?: string;
  seoDescription?: string;
  tags?: string[];
};

const TAG_VOCAB = [
  'AI',
  'GTM',
  'GTM research',
  'Nigeria',
  'Africa',
  'Markets',
  'Fintech',
  'Payments',
  'Small business',
  'Product',
  'Distribution',
  'Offline-first',
  'PWA',
  'Design',
  'Research',
  'Kindling',
  'HotelPulse',
  'Nexus Intelligence',
  'Startups',
  'Software',
  'Writing',
];

function oneLine(value: string, max: number): string {
  return value
    .replace(/\s+/g, ' ')
    .replace(/^[\s"'“”‘’]+|[\s"'“”‘’]+$/g, '')
    .trim()
    .slice(0, max)
    .trim();
}

function clipAtWord(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, Math.max(1, max - 1));
  const space = cut.lastIndexOf(' ');
  const base = (space > max * 0.55 ? cut.slice(0, space) : cut).replace(/[\s,;:.\-–—]+$/g, '');
  return `${base}…`;
}

function plainText(body: string): string {
  return stripMarkdown(body || '').replace(/\s+/g, ' ').trim();
}

function splitSentences(text: string): string[] {
  const matches = text.match(/[^.!?]+[.!?]+["'”’)]*(?=\s|$)|[^.!?]+$/g) ?? [];
  return matches.map((sentence) => sentence.trim()).filter(Boolean);
}

function finishSentence(raw: string, max: number): string {
  let out = clipAtWord(oneLine(raw, max + 80), max);
  if (!/[.!?…]$/.test(out)) out = `${out}.`;
  return out;
}

function heuristicStandfirst(input: AiAssistInput): string {
  const plain = plainText(input.body);
  let out = '';
  for (const sentence of splitSentences(plain)) {
    const next = out ? `${out} ${sentence}` : sentence;
    if (next.length > 260 && out) break;
    out = next;
    if (out.length >= 120) break;
  }
  out = finishSentence(out || plain, 280);
  return out.charAt(0).toUpperCase() + out.slice(1);
}

function heuristicSeo(input: AiAssistInput): { seoTitle: string; seoDescription: string } {
  const title = oneLine(input.title, 140) || 'Essay';
  const withBrand = `${title} — Uzoukwu Michael`;
  let seoTitle: string;
  if (withBrand.length <= 60) seoTitle = withBrand;
  else if (title.length <= 60) seoTitle = title;
  else seoTitle = clipAtWord(title, 60);

  let description = finishSentence(input.standfirst || plainText(input.body), 155);
  if (description.length < 110) {
    const next = splitSentences(plainText(input.body)).find(
      (sentence) => !sentence.includes(description.slice(0, 24)) && !description.includes(sentence.slice(0, 24)),
    );
    if (next) description = finishSentence(`${description.replace(/[.!?…]+$/, '')}. ${next}`, 155);
  }
  return { seoTitle, seoDescription: description };
}

function countTerm(haystack: string, term: string): number {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(`(^|[^a-z0-9])${escaped}($|[^a-z0-9])`, 'g');
  return (haystack.match(pattern) ?? []).length;
}

function heuristicTags(input: AiAssistInput): string[] {
  const title = input.title.toLowerCase();
  const kicker = input.kicker.toLowerCase();
  const standfirst = input.standfirst.toLowerCase();
  const body = plainText(input.body).toLowerCase();

  const scored = TAG_VOCAB.map((tag) => {
    const needle = tag.toLowerCase();
    const score =
      countTerm(title, needle) * 5 +
      countTerm(kicker, needle) * 3 +
      countTerm(standfirst, needle) * 2 +
      Math.min(4, countTerm(body, needle));
    return { tag, score };
  })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || a.tag.localeCompare(b.tag));

  const out: string[] = [];
  const add = (tag: string) => {
    const clean = oneLine(tag, 28);
    if (!clean || out.length >= 5) return;
    if (out.some((item) => item.toLowerCase() === clean.toLowerCase())) return;
    out.push(clean);
  };

  for (const item of scored) add(item.tag);
  // If the text did not match enough site terms, keep the author's existing tags.
  for (const tag of input.tags) {
    if (out.length >= 3) break;
    add(tag);
  }
  return out.slice(0, 5);
}

function heuristicResult(input: AiAssistInput): AiAssistResult {
  if (input.action === 'standfirst') {
    return { action: 'standfirst', source: 'heuristic', standfirst: heuristicStandfirst(input) };
  }
  if (input.action === 'seo') {
    return { action: 'seo', source: 'heuristic', ...heuristicSeo(input) };
  }
  return { action: 'tags', source: 'heuristic', tags: heuristicTags(input) };
}

function buildPrompt(input: AiAssistInput): { system: string; user: string } {
  // 4,000 characters (~1,000 tokens) is plenty for a standfirst, search snippet
  // or tag list, and keeps each draft cheap enough for free-tier token limits.
  const plain = plainText(input.body);
  const body = plain.length > 4000 ? `${plain.slice(0, 4000)}…` : plain;
  const context = [
    `Title: ${input.title || '(untitled)'}`,
    input.kicker ? `Kicker: ${input.kicker}` : '',
    input.standfirst ? `Current standfirst: ${input.standfirst}` : '',
    input.tags.length ? `Current tags: ${input.tags.join(', ')}` : '',
    `Essay body (Markdown stripped):\n${body || '(empty)'}`,
  ]
    .filter(Boolean)
    .join('\n');

  const voice =
    "You are the editor for Uzoukwu Michael's personal site. His voice is plain, direct, specific and human: short sentences, first person where natural, no hype, no emojis, no corporate filler. Use ONLY facts present in the text provided; never invent numbers, names or claims.";

  if (input.action === 'standfirst') {
    return {
      system: `${voice}\nTask: write the standfirst shown under the essay title and used in search results. One or two sentences, 120 to 260 characters, stating what the essay actually argues. Return ONLY JSON: {"standfirst":"..."}`,
      user: context,
    };
  }
  if (input.action === 'seo') {
    return {
      system: `${voice}\nTask: write a search title and meta description for this essay. seoTitle: at most 60 characters, specific, and may end with " — Uzoukwu Michael" if it fits. seoDescription: 130 to 155 characters, plain and specific, no clickbait, no surrounding quotes. Return ONLY JSON: {"seoTitle":"...","seoDescription":"..."}`,
      user: context,
    };
  }
  return {
    system: `${voice}\nTask: suggest 3 to 5 short topic tags for this essay. Prefer existing tags and these site terms where they fit: ${TAG_VOCAB.join(', ')}. Natural capitalisation, at most 28 characters each. Return ONLY JSON: {"tags":["..."]}`,
    user: context,
  };
}

function parseJsonObject(raw: string): Record<string, unknown> | null {
  if (!raw.trim()) return null;
  let text = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end <= start) return null;
  text = text.slice(start, end + 1);
  try {
    const parsed: unknown = JSON.parse(text);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

async function completeWith(provider: AiProvider, system: string, user: string, signal: AbortSignal): Promise<string> {
  if (provider.id === 'groq') {
    const body: Record<string, unknown> = {
      model: provider.model,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
      temperature: 0.3,
      max_completion_tokens: 500,
    };
    if (/gpt-oss/i.test(provider.model)) body.reasoning_effort = 'low';
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env('GROQ_API_KEY').trim()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      signal,
    });
    if (!response.ok) throw new Error(`Groq returned ${response.status}`);
    const data = (await response.json()) as { choices?: { message?: { content?: string | null } }[] };
    return data.choices?.[0]?.message?.content ?? '';
  }

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(provider.model)}:generateContent`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': env('GEMINI_API_KEY').trim(),
      },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts: [{ text: user }] }],
        generationConfig: { temperature: 0.3, maxOutputTokens: 500, responseMimeType: 'application/json' },
      }),
      signal,
    },
  );
  if (!response.ok) throw new Error(`Gemini returned ${response.status}`);
  const data = (await response.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
  return (data.candidates?.[0]?.content?.parts ?? []).map((part) => part.text ?? '').join('');
}

/** Ask each configured provider in turn (10s each) until one returns usable JSON. */
async function completeJson(system: string, user: string): Promise<Record<string, unknown> | null> {
  for (const provider of getAiProviders()) {
    try {
      const raw = await completeWith(provider, system, user, AbortSignal.timeout(10_000));
      const parsed = parseJsonObject(raw);
      if (parsed) return parsed;
    } catch {
      // Try the next provider, then fall back to heuristics.
    }
  }
  return null;
}

/** Draft a standfirst, SEO pair or tags. Never throws: falls back to built-in heuristics. */
export async function runAiAssist(input: AiAssistInput): Promise<AiAssistResult> {
  const fallback = heuristicResult(input);
  const { system, user } = buildPrompt(input);
  const parsed = await completeJson(system, user);
  if (!parsed) return fallback;

  if (input.action === 'standfirst') {
    const standfirst = finishSentence(oneLine(typeof parsed.standfirst === 'string' ? parsed.standfirst : '', 360), 280);
    if (standfirst.length >= 60) return { action: 'standfirst', source: 'ai', standfirst };
    return fallback;
  }

  if (input.action === 'seo') {
    const rawTitle = oneLine(typeof parsed.seoTitle === 'string' ? parsed.seoTitle : '', 120);
    const rawDescription = oneLine(typeof parsed.seoDescription === 'string' ? parsed.seoDescription : '', 260);
    const seoTitle = rawTitle.length >= 8 ? clipAtWord(rawTitle, 60) : '';
    const seoDescription = rawDescription.length >= 60 ? finishSentence(rawDescription, 155) : '';
    if (!seoTitle && !seoDescription) return fallback;
    return {
      action: 'seo',
      source: 'ai',
      seoTitle: seoTitle || fallback.seoTitle,
      seoDescription: seoDescription || fallback.seoDescription,
    };
  }

  const rawTags = Array.isArray(parsed.tags) ? parsed.tags : [];
  const tags: string[] = [];
  for (const item of rawTags) {
    const tag = oneLine(typeof item === 'string' ? item : '', 28);
    if (tag && !tags.some((existing) => existing.toLowerCase() === tag.toLowerCase())) tags.push(tag);
    if (tags.length >= 5) break;
  }
  if (tags.length) return { action: 'tags', source: 'ai', tags };
  return fallback;
}
