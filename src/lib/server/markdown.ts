import { Marked, Renderer, type Token, type Tokens } from 'marked';
import { escapeHtml } from './http';

function escapeAttr(value: string): string {
  return escapeHtml(value).replace(/`/g, '&#96;');
}

/** Allow only http(s), mailto, site-relative and anchor URLs. */
export function safeUrl(href: string | null | undefined, allowMailto = true): string | null {
  const raw = (href || '').trim();
  if (!raw) return null;
  // Protocol-relative URLs (//host, /\host) are not site-relative.
  if (raw.startsWith('//') || /^\/[\\/]/.test(raw)) return null;
  if (raw.startsWith('/') || raw.startsWith('#') || raw.startsWith('./') || raw.startsWith('../')) return raw;
  if (/^https?:\/\//i.test(raw)) return raw;
  if (allowMailto && /^mailto:[^\s]+@[^\s]+$/i.test(raw)) return raw;
  return null;
}

export function slugify(input: string): string {
  return input
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/g, '');
}

// marked 18's use() only copies own enumerable keys from the renderer object,
// so this has to be a plain object (prototype methods on a Renderer subclass are
// silently skipped). Each method is applied with `this` bound to marked's real
// Renderer instance, which is where `this.parser` lives.
const siteRenderer = {
  html(this: Renderer, token: Tokens.HTML | Tokens.Tag): string {
    return escapeHtml(token.text);
  },

  link(this: Renderer, token: Tokens.Link): string {
    const href = safeUrl(token.href);
    const label = this.parser.parseInline(token.tokens);
    if (!href) return label;
    const title = token.title ? ` title="${escapeAttr(token.title)}"` : '';
    const external = /^https?:\/\//i.test(href);
    return `<a href="${escapeAttr(href)}"${title}${external ? ' target="_blank" rel="noopener noreferrer"' : ''}>${label}</a>`;
  },

  image(this: Renderer, token: Tokens.Image): string {
    const href = safeUrl(token.href, false);
    if (!href) return '';
    const alt = escapeAttr(token.text || '');
    const titleAttr = token.title ? escapeAttr(token.title) : '';
    const img = `<img src="${escapeAttr(href)}" alt="${alt}" loading="lazy" decoding="async"${titleAttr ? ` title="${titleAttr}"` : ''} />`;
    return token.title
      ? `<figure>${img}<figcaption>${escapeHtml(token.title)}</figcaption></figure>`
      : img;
  },

  // Titled images render as block-level <figure> elements. Split them out of
  // their paragraph so the output never nests <figure> inside <p>.
  paragraph(this: Renderer, token: Tokens.Paragraph): string {
    const parts: string[] = [];
    let run: Token[] = [];
    const flush = () => {
      if (!run.length) return;
      const html = this.parser.parseInline(run);
      if (html) parts.push(`<p>${html}</p>\n`);
      run = [];
    };
    for (const child of token.tokens) {
      if (child.type === 'image' && (child as Tokens.Image).title) {
        flush();
        parts.push(this.parser.parseInline([child]));
      } else {
        run.push(child);
      }
    }
    flush();
    return parts.join('');
  },

  code(token: Tokens.Code): string {
    const lang = (token.lang || '').trim().split(/\s+/)[0];
    return `<pre><code${lang ? ` data-lang="${escapeAttr(lang)}"` : ''}>${escapeHtml(token.text)}</code></pre>\n`;
  },

  heading(this: Renderer, token: Tokens.Heading): string {
    const inner = this.parser.parseInline(token.tokens);
    const plain = inner.replace(/<[^>]+>/g, '');
    const id = slugify(plain) || `section-${token.depth}`;
    return `<h${token.depth} id="${escapeAttr(id)}">${inner}</h${token.depth}>\n`;
  },
};

const marked = new Marked({ gfm: true, breaks: false });
marked.use({ renderer: siteRenderer as unknown as Renderer });

/** Render admin-authored Markdown to safe HTML (raw HTML is escaped). */
export function renderMarkdown(markdown: string): string {
  const out = marked.parse(markdown || '', { async: false });
  return typeof out === 'string' ? out : '';
}

/** Plain-text version of Markdown, for excerpts, reading time and AI grounding. */
export function stripMarkdown(markdown: string): string {
  return (markdown || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/^\s{0,3}(#{1,6}|>|[-*+]|\d+\.)\s+/gm, '')
    .replace(/[*_~]{1,3}/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function truncate(text: string, max: number): string {
  const clean = text.trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const lastSpace = cut.lastIndexOf(' ');
  return `${cut.slice(0, lastSpace > max * 0.6 ? lastSpace : max).replace(/[,.;:\s]+$/, '')}…`;
}
