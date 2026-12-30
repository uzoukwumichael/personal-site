/**
 * Deterministic alt-text suggestions for the admin desk.
 *
 * Turns a filename plus nearby context (post title, Signal caption) into a
 * short, human-editable description. It never invents visual details it does
 * not have: every word either comes from the filename, the caption/title, or
 * a neutral fallback. No external service or API key is required.
 */

export type AltSuggestionInput = {
  filename?: string | null;
  context?: string | null;
  kind?: string | null;
};

const STOP_TOKENS = new Set([
  'img', 'image', 'images', 'photo', 'photos', 'pic', 'picture', 'pics', 'jpeg', 'jpg', 'png', 'webp', 'gif', 'avif',
  'mp4', 'webm', 'mov', 'm4v', 'heic', 'raw', 'dsc', 'dscf', 'dji', 'screenshot', 'screen', 'shot', 'capture', 'snip',
  'final', 'edited', 'edit', 'copy', 'version', 'ver', 'scaled', 'resized', 'resize', 'compressed', 'optimized', 'optimised',
  'thumb', 'thumbnail', 'download', 'downloaded', 'file', 'asset', 'attachment', 'whatsapp', 'telegram', 'saved', 'export',
  'new', 'old', 'untitled', 'document', 'camera', 'roll', 'pixel', 'px', 'width', 'height', 'large', 'small', 'medium',
  'original', 'default', 'temp', 'tmp', 'test', 'sample', 'preview', 'web', 'hd', 'uhd', 'fhd', 'high', 'resolution',
]);

const BRANDS: Record<string, string> = {
  ai: 'AI',
  gtm: 'GTM',
  pwa: 'PWA',
  api: 'API',
  ui: 'UI',
  ux: 'UX',
  sme: 'SME',
  smes: 'SMEs',
  saas: 'SaaS',
  nexus: 'Nexus',
  hotelpulse: 'HotelPulse',
  kindling: 'Kindling',
  trudom: 'Trudom',
  nigeria: 'Nigeria',
  nigerian: 'Nigerian',
  lagos: 'Lagos',
  imo: 'Imo',
  africa: 'Africa',
  african: 'African',
  whatsapp: 'WhatsApp',
  github: 'GitHub',
  linkedin: 'LinkedIn',
  x: 'X',
  usd: 'USD',
  ngn: 'NGN',
};

function cleanFilename(filename: string): string[] {
  let base = (filename || '').trim();
  if (!base) return [];
  try {
    base = decodeURIComponent(base);
  } catch {
    // Keep the raw name when it is not valid percent-encoding.
  }
  base = base.split(/[\\/]/).pop() || base;
  base = base.split('?')[0]!.split('#')[0]!;
  base = base.replace(/\.[a-z0-9]{2,5}$/i, '');
  // Generated upload names (img_ab12cd34ef56...) carry no meaning.
  if (/^(img|vid|image|photo|file)[_-][a-f0-9]{6,}$/i.test(base)) return [];
  // Split camelCase, PascalCase and separators.
  const spaced = base
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .replace(/[_\-.+()\[\]{}@#&,;!?'"]+/g, ' ');
  const tokens = spaced
    .toLowerCase()
    .split(/\s+/)
    .map((t) => t.replace(/^[-#]+|[-#]+$/g, ''))
    .filter((t) => {
      if (t.length < 2) return false;
      if (/^\d+$/.test(t)) return false;
      if (/^[a-f0-9]{6,}$/.test(t)) return false; // hash-like
      if (/^\d{1,2}(px|kb|mb)$/.test(t)) return false;
      if (/^\d{4}$/.test(t)) return false; // years read poorly in alt text
      if (STOP_TOKENS.has(t)) return false;
      return true;
    })
    .slice(0, 14);
  return tokens;
}

function phraseFromTokens(tokens: string[]): string {
  if (!tokens.length) return '';
  const words = tokens.map((t, i) => {
    const brand = BRANDS[t];
    if (brand) return brand;
    return i === 0 ? t.charAt(0).toUpperCase() + t.slice(1) : t;
  });
  let phrase = words.join(' ');
  phrase = phrase.replace(/\b([a-z])\1{2,}\b/g, '$1$1');
  return phrase;
}

function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tidyContext(context: string): string {
  return context
    .replace(/\s+/g, ' ')
    .replace(/^[\s\-–—:;,.]+|[\s\-–—:;,]+$/g, '')
    .trim()
    .slice(0, 110);
}

function finish(sentence: string): string {
  let out = sentence.replace(/\s+/g, ' ').replace(/\s+([,.;:!?])/g, '$1').trim();
  if (!out) return '';
  out = out.charAt(0).toUpperCase() + out.slice(1);
  if (out.length > 180) {
    const cut = out.slice(0, 177);
    const lastSpace = cut.lastIndexOf(' ');
    out = `${(lastSpace > 120 ? cut.slice(0, lastSpace) : cut).replace(/[,;:\-–—\s]+$/g, '')}…`;
  }
  return out;
}

export function suggestAltText(input: AltSuggestionInput): string {
  const isVideo = (input.kind || '').toLowerCase() === 'video' || /\.(mp4|m4v|webm|mov)$/i.test(input.filename || '');
  const tokens = cleanFilename(input.filename || '');
  const phrase = phraseFromTokens(tokens);
  const context = tidyContext(input.context || '');

  if (context && phrase) {
    const ctxNorm = normalize(context);
    const phraseNorm = normalize(phrase);
    if (ctxNorm.includes(phraseNorm)) return finish(context);
    const phraseWords = new Set(tokens);
    const contextWords = new Set(ctxNorm.split(' '));
    const overlap = tokens.filter((t) => contextWords.has(t)).length;
    // If the caption/title already mentions the main subject, add only the new bits.
    if (overlap > 0 && overlap >= Math.ceil(tokens.length * 0.6)) return finish(context);
    if (contextWords.size > 0 && [...contextWords].every((w) => phraseWords.has(w))) return finish(phrase);
    return finish(`${context} — ${phrase}`);
  }

  if (phrase) {
    if (isVideo) return finish(`${phrase} — video clip`);
    return finish(phrase);
  }

  if (context) {
    return finish(isVideo ? `${context} — video clip` : context);
  }

  return isVideo ? 'Video clip shared by Uzoukwu Michael' : 'Photo shared by Uzoukwu Michael';
}
