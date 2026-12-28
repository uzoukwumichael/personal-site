import { env } from './env';
import { buildSystemPrompt } from './knowledge';

export type ChatTurn = { role: 'user' | 'assistant'; content: string };

export type AiProvider = { id: 'groq' | 'gemini'; label: string; model: string };

export function getAiProvider(): AiProvider | null {
  if (env('GROQ_API_KEY').trim()) {
    return { id: 'groq', label: 'Groq', model: env('GROQ_MODEL', 'openai/gpt-oss-120b').trim() || 'openai/gpt-oss-120b' };
  }
  if (env('GEMINI_API_KEY').trim()) {
    return { id: 'gemini', label: 'Google Gemini', model: env('GEMINI_MODEL', 'gemini-2.5-flash').trim() || 'gemini-2.5-flash' };
  }
  return null;
}

export function sanitizeHistory(raw: unknown): ChatTurn[] {
  if (!Array.isArray(raw)) return [];
  const turns: ChatTurn[] = [];
  for (const item of raw.slice(-6)) {
    if (!item || typeof item !== 'object') continue;
    const role = (item as Record<string, unknown>).role;
    const content = (item as Record<string, unknown>).content;
    if ((role === 'user' || role === 'assistant') && typeof content === 'string' && content.trim()) {
      turns.push({ role, content: content.trim().slice(0, 700) });
    }
  }
  // The conversation must start with a visitor turn.
  while (turns.length && turns[0].role !== 'user') turns.shift();
  return turns;
}

async function* readSse(response: Response): AsyncGenerator<unknown> {
  const reader = response.body?.getReader();
  if (!reader) throw new Error('No response stream');
  const decoder = new TextDecoder();
  let buffer = '';
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? '';
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith('data:')) continue;
        const payload = trimmed.slice(5).trim();
        if (!payload || payload === '[DONE]') continue;
        try {
          yield JSON.parse(payload) as unknown;
        } catch {
          // Ignore keep-alives or partial JSON.
        }
      }
    }
  } finally {
    reader.releaseLock();
  }
}

async function* streamGroq(provider: AiProvider, messages: { role: string; content: string }[], signal: AbortSignal): AsyncGenerator<string> {
  const body: Record<string, unknown> = {
    model: provider.model,
    messages,
    stream: true,
    temperature: 0.5,
    max_completion_tokens: 800,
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
  if (!response.ok || !response.body) {
    throw new Error(`Groq returned ${response.status}`);
  }

  for await (const payload of readSse(response)) {
    const chunk = payload as { choices?: { delta?: { content?: string | null } }[] };
    const text = chunk.choices?.[0]?.delta?.content;
    if (text) yield text;
  }
}

async function* streamGemini(provider: AiProvider, system: string, turns: ChatTurn[], signal: AbortSignal): AsyncGenerator<string> {
  const contents = turns.map((turn) => ({
    role: turn.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: turn.content }],
  }));

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(provider.model)}:streamGenerateContent?alt=sse`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': env('GEMINI_API_KEY').trim(),
      },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: system }] },
        contents,
        generationConfig: { temperature: 0.5, maxOutputTokens: 800 },
      }),
      signal,
    },
  );
  if (!response.ok || !response.body) {
    throw new Error(`Gemini returned ${response.status}`);
  }

  for await (const payload of readSse(response)) {
    const chunk = payload as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    const parts = chunk.candidates?.[0]?.content?.parts ?? [];
    for (const part of parts) {
      if (part.text) yield part.text;
    }
  }
}

/** Stream an AI answer grounded in the site notes. Throws on provider errors. */
export async function* streamAiAnswer(question: string, history: ChatTurn[], origin: string, signal: AbortSignal): AsyncGenerator<string> {
  const provider = getAiProvider();
  if (!provider) throw new Error('No AI provider configured');

  const system = buildSystemPrompt(origin);
  const turns: ChatTurn[] = [...history, { role: 'user', content: question }];

  if (provider.id === 'groq') {
    const messages = [{ role: 'system', content: system }, ...turns];
    yield* streamGroq(provider, messages, signal);
  } else {
    yield* streamGemini(provider, system, turns, signal);
  }
}
