# uzoukwumichael/personal-site

Personal site for **Uzoukwu Michael** — founder, programmer and GTM researcher. _I build clarity into noisy markets._

This is the v2 upgrade: a server-rendered Astro site with a working admin desk, a short-form Signal feed (notes, photos, video clips), a free AI assistant grounded in the site's own writing, a contact form that saves to an inbox, social links, full SEO/AEO plumbing and an installable PWA.

## What is in the box

| Area | What it does |
| --- | --- |
| **Public site** | Home, writing archive ("Notebook"), essay reader, Signal archive, Search, Privacy Policy, Terms & Conditions, 404, offline page |
| **Ask my work** | Streaming AI assistant on the home page; Groq → Gemini → built-in site-index fallback |
| **Search** | SSR `/search/` with smart autocomplete (combobox), semantic ranking across essays, projects, GTM notes, answers and pages |
| **Signal** | Short notes, photos and clips with optional link / cross-post; latest three appear on the home page |
| **Contact** | Spam-checked form with inline, plain-language field errors; stores messages in the admin inbox (optional Resend email copy) |
| **Admin desk** (`/admin`) | Dashboard with cookieless pageview panel, posts (create / edit / delete, drafts, Markdown preview, cover upload, alt-text suggestions), Signal manager, media library (alt-text suggestions), inbox, Now editor; inline field errors on every form |
| **Privacy & legal** | `/privacy/` and `/terms/` pages, first-party cookieless analytics (no cookie banner needed), HTTPS redirect + HSTS |
| **SEO / AEO** | SSR HTML, self-referencing canonicals, JSON-LD, `/sitemap.xml`, `/rss.xml`, `/robots.txt` (AI crawlers welcome), `/llms.txt`, OG/Twitter images |
| **PWA** | Web manifest, generated icons, service worker with offline fallback, install prompt plumbing |

## Stack

- [Astro 7](https://astro.build) with `output: 'server'` and `@astrojs/node` (standalone mode) — TypeScript throughout
- **Storage:** Node's built-in `node:sqlite` (`DatabaseSync`) in `data/site.db` + uploads on local disk in `data/uploads/` — no external database, no native modules
- **Media:** `sharp` converts uploaded JPG / PNG / WebP / AVIF to WebP (max 2200px wide); GIFs and MP4 / WebM clips are stored as-is
- **Markdown:** `marked` 18 with a hardened renderer (raw HTML is escaped, URLs are allowlisted, external links open safely) — the same renderer powers the admin preview and public essays
- **AI:** Groq (default `openai/gpt-oss-120b`) or Google Gemini (default `gemini-2.5-flash`), server-side only; falls back to a deterministic index answer built from essays, Signal and Now
- **Fonts:** self-hosted via Fontsource (Newsreader Variable, Archivo Variable, IBM Plex Mono)
- No UI framework, no third-party trackers, no ad cookies. Analytics are first-party and cookieless: aggregate page counts stored in SQLite (`pageviews` table), shown on the admin dashboard

## Requirements

- **Node 24+** (uses `node:sqlite` and `process.loadEnvFile`)

## Quick start

```bash
npm install
cp .env.example .env      # on Windows: copy .env.example .env
# edit .env and set ADMIN_PASSWORD (8+ characters) — that is the only required value
npm run dev               # http://localhost:4321
```

On Windows PowerShell where `npm` is blocked by the execution policy, use `npm.cmd run dev` etc.

The first request creates `data/site.db`, seeds the four launch essays from `src/content/essays/*.md`, three Signal notes and the default Now block, then serves everything from SQLite.

### Production build

```bash
npm run build
node dist/server/entry.mjs          # http://localhost:4321 (PORT defaults to 4321, HOST to localhost)
```

Without `HOST`, the server binds to localhost only. Set `HOST=0.0.0.0` to listen on all interfaces (needed inside containers or on a server behind a reverse proxy).

With environment overrides:

```powershell
# PowerShell
$env:PORT="3000"; $env:HOST="127.0.0.1"; node dist/server/entry.mjs
```

```bash
# bash
PORT=3000 HOST=0.0.0.0 node dist/server/entry.mjs
```

## Environment variables

Copy `.env.example` to `.env`. Real environment variables always win over `.env` (and `.env.local` wins over `.env`).

| Variable | Required | Purpose |
| --- | --- | --- |
| `ADMIN_PASSWORD` | **Yes** for admin | Password for `/admin/login` (8+ characters). Rotating it invalidates every existing session cookie. |
| `SESSION_SECRET` | Recommended | 32+ random bytes as hex. Signs the admin cookie and hashes visitor IPs. If omitted, a key is derived from `ADMIN_PASSWORD`. |
| `GROQ_API_KEY` | Optional | Enables Groq for the AI assistant (tried first). |
| `GROQ_MODEL` | Optional | Default `openai/gpt-oss-120b`. |
| `GEMINI_API_KEY` | Optional | Used only when `GROQ_API_KEY` is empty. |
| `GEMINI_MODEL` | Optional | Default `gemini-2.5-flash`. |
| `SITE_URL` | Production | Public origin, e.g. `https://your-domain.com`. Canonical URLs, Open Graph, sitemap, RSS, `llms.txt`, `robots.txt` and the manifest use it. Leave blank to self-reference the request origin. Set it to your real `https://` domain in production so canonicals never point at a staging host. |
| `FORCE_HTTPS` | Optional | Set to `1` to force a 308 redirect from HTTP to HTTPS. Not usually needed on hosts that set `X-Forwarded-Proto` — the site already redirects when that header says `http`, or when `SITE_URL` is `https://` and the request host matches it. |
| `DATA_DIR` | Optional | Where SQLite and uploads live. Default `./data` (relative to the working directory). |
| `RESEND_API_KEY`, `CONTACT_TO`, `CONTACT_FROM` | Optional | If all three are set, contact messages are also emailed via Resend. The admin inbox always stores every message. |

Without any AI key the assistant still works: `/api/ask` streams a deterministic answer from the site index (`event: meta` reports `mode: "index"`), so visitors never hit a dead end.

## Admin desk (`/admin`)

1. Sign in at `/admin/login` with `ADMIN_PASSWORD`. The session is an HMAC-signed, `HttpOnly`, `SameSite=Strict` cookie valid for 7 days. Sessions are stateless: **Sign out** clears the cookie in that browser; rotating `ADMIN_PASSWORD` or `SESSION_SECRET` invalidates every outstanding cookie.
2. **Dashboard** — counts, storage usage, AI provider status, Now preview, and a **Pageviews** panel: today / last 7 days / last 30 days / all-time totals, a 30-day bar chart and the top pages (cookieless, aggregate only).
3. **Posts** — create, edit and delete essays. Drafts stay private (404) until published. Editor has a Markdown toolbar (`Bold`, `Italic`, `H2`, `H3`, quote, lists, link, code), `Ctrl/Cmd+B` / `Ctrl/Cmd+I`, `Ctrl/Cmd+S` to save, a live Preview tab, word count, cover image upload (with a **Suggest** button that drafts cover alt text from the file name and title), tags, optional strip line, SEO title/description, and slug editing (renaming a live post frees the old URL, which then 404s). Missing title / standfirst / body are flagged inline under each field as well as in the toast.
4. **Signal** — post notes, photos or video clips. Optional "Read more" link and cross-post link (external cross-posts open in a new tab with `noopener`). Items can be edited, hidden (still listed in admin, gone from the public site) or deleted. Deleting a Signal item leaves its media file in the library. Empty note text and missing photo/clip are flagged inline, and the alt-text field has a **Suggest** button that drafts a description from the file name and caption.
5. **Media** — multi-file upload (drag and drop or picker), inline alt text with a **Suggest** button (heuristic, from the file name — no external service or API key), copy absolute URL, delete. Uploads: images JPG / PNG / WebP / GIF / AVIF up to **15 MB**; videos MP4 / WebM up to **150 MB**. Non-GIF images are converted to WebP, rotated per EXIF and capped at 2200px wide. A file still used by a post cover or Signal item cannot be deleted (the message says how many uses remain).
6. **Inbox** — messages from the contact form, newest first. Toggle read/unread, "Mark all read", filter by unread/read, reply via a prefilled `mailto:` link, delete.
7. **Now** — edits the dark "Now" block on the home page, the Notebook and `llms.txt`: kicker, heading, paragraph, up to five fact rows and the "Good openers" line. The heading allows only `<em> <b> <i> <strong> <br>` (everything else is escaped); the paragraph and facts are always plain text. Missing heading / paragraph and half-filled fact rows are flagged inline (the exact incomplete inputs are highlighted).

All admin forms use plain-language inline errors (`role="alert"`, `aria-invalid`, `aria-describedby`) that clear as soon as the field is fixed, alongside the existing toast messages.

## Data, uploads and resetting

```
data/
  site.db            SQLite database (posts, feed_items, media, messages, settings, pageviews)
  uploads/           uploaded images/videos, served from /media/<filename>
```

- `data/` is git-ignored. Back up that one folder to back up the whole site's content.
- Uploaded files are served by `/media/[...path]` with immutable caching, ETag and HTTP Range support (needed for video seeking).
- **Reset to seed content:** stop the server and delete `data/` (this also deletes uploads). The next start re-creates and re-seeds the database. The Markdown files in `src/content/essays/` are only a seed — edits made in the admin are not written back to them.

## Routes

**Pages**

| Path | Notes |
| --- | --- |
| `/` | Home: hero, at-a-glance, selected work, Now + Ask assistant, Signal, Dispatches, FAQ, contact, socials |
| `/writing/` | Notebook-style archive of published essays |
| `/writing/<slug>/` | Essay reader (`BlogPosting` JSON-LD, canonical, OG tags with real cover dimensions, Read next, related reading, cover `width`/`height` + `fetchpriority="high"`) |
| `/signal/` | Full Signal archive (`CollectionPage` / `ItemList` JSON-LD) |
| `/search/` | Semantic site search (`?q=…`) with smart autocomplete combobox |
| `/privacy/` | Privacy Policy (what is collected, cookieless page counts, contact data, rights) |
| `/terms/` | Terms & Conditions |
| `/offline/` | PWA offline fallback (`noindex`) |
| `/admin/...` | Admin pages (`noindex`, disallowed in `robots.txt`) |

Public pages are indexable and carry self-referencing canonicals. `noindex` (`<meta name="robots">` and `X-Robots-Tag`) is applied only to `/admin*`, `/api/*`, `/offline/` and error/404 responses — never to public pages.

**Feeds and metadata** — all generated dynamically from the database:

`/sitemap.xml` · `/rss.xml` · `/robots.txt` · `/llms.txt` · `/manifest.webmanifest` · `/sw.js`

`sw.js` changes its cache version whenever a published post or Signal item changes. Navigations are network-first with cache fallback, static assets are cache-first, and `/api/`, `/admin`, `/media/` bypass the worker.

**API**

| Endpoint | Auth | Notes |
| --- | --- | --- |
| `POST /api/ask` | Public | Server-Sent Events: `meta`, `token`, `done`. Rate limit 18 / 10 min / IP. |
| `GET /api/search?q=…` | Public | JSON semantic search results (same ranking as `/search/` and the assistant's retrieval). |
| `GET /api/suggest?q=…` | Public | JSON autocomplete suggestions for the search combobox (pages, essays, projects, answers, popular queries). |
| `POST /api/contact` | Public | JSON only (`application/json`, 415 otherwise; cross-origin `Origin` rejected with 403). Honeypot + timing check, fixed topics, length caps, max 2 URLs, rate limit 5 / hour / IP, per-field `errors` map. |
| `POST /api/admin/login` | Public | Rate limit 8 / 10 min / IP (checked before the password; reset on success). |
| `POST /api/admin/alt-text` | Cookie | Deterministic alt-text suggestion from `mediaId` or `filename` + `context` + `kind` (no external API). |
| `POST /api/admin/logout` | Cookie | Clears the admin cookie. |
| `GET/POST /api/admin/posts`, `GET/PUT/DELETE /api/admin/posts/<id>` | Cookie | Posts CRUD. |
| `POST /api/admin/preview` | Cookie | Renders Markdown with the public renderer. |
| `GET/POST /api/admin/signal`, `PUT/DELETE /api/admin/signal/<id>` | Cookie | Signal CRUD. |
| `POST /api/admin/upload` | Cookie | Multipart upload (`file`). |
| `PATCH/DELETE /api/admin/media/<id>` | Cookie | Alt text (in use) / delete (blocked while in use). |
| `PATCH/DELETE /api/admin/messages/<id>`, `POST /api/admin/messages/read-all` | Cookie | Inbox state. |
| `GET/PUT /api/admin/now` | Cookie | Now content. |

## Security notes

- **Admin protection:** middleware guards every `/admin*` page (302 to login with `next`) and every `/api/admin/*` route except login (401 JSON). Mutating admin requests with a foreign `Origin` are rejected with 403. Astro's `security.checkOrigin` is also on.
- **HTTPS:** plain HTTP requests are redirected to HTTPS with `308` when `X-Forwarded-Proto: http` is present, when `FORCE_HTTPS=1`, or when `SITE_URL` is `https://` and the request host matches it. `Strict-Transport-Security: max-age=31536000; includeSubDomains` is sent on HTTPS responses only (never on plain-HTTP local dev). Local `http://127.0.0.1` development is unaffected.
- **Headers:** `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, `Permissions-Policy`, `Content-Security-Policy: object-src 'none'; base-uri 'self'; frame-ancestors 'none'` and `Cross-Origin-Opener-Policy: same-origin` on every response; `X-Robots-Tag: noindex, nofollow, noarchive` on admin, API, offline and 404 responses (including early redirects and JSON errors).
- **Rate limits** are in-memory per process and reset on restart. Good for a single-process personal site; use a shared store if you ever run multiple instances.
- **Client IPs:** `getClientIp` trusts the first `X-Forwarded-For` entry, then `X-Real-IP`, then the socket address. In production put the app behind a reverse proxy that **overwrites** client-supplied forwarding headers, otherwise visitors can spoof them to dodge rate limits.
- **Contact form:** `application/json` required (415 otherwise), foreign `Origin` rejected (403) when present, honeypot field (`website`), minimum 1.8s fill time and 6-hour expiry, fixed topic list, body length caps, more than 2 URLs rejected, IP stored only as a keyed hash, and helpful per-field `errors` shown inline next to the field plus a summary that receives focus.
- **Secrets:** API keys (`GROQ_API_KEY`, `GEMINI_API_KEY`, `RESEND_API_KEY`) and `ADMIN_PASSWORD` / `SESSION_SECRET` are read on the server only from `.env` / process env; nothing secret is sent to the browser or committed (`.env*` is git-ignored except `.env.example`).
- **Markdown:** admin-authored Markdown cannot inject raw HTML (it is escaped); `javascript:` and other non-http(s)/mailto/relative URLs are stripped.
- **Origin trust:** with `SITE_URL` set, `astro.config.mjs` restricts `security.allowedDomains` to that host. Leave `SITE_URL` blank only for local development or host-agnostic staging.

## Project structure

```
.github/workflows/ci.yml       CI: npm ci, npm run check, npm run build (Node 24)
public/                        favicon, avatar, og.png, icons/ (PWA + touch icons)
scripts/generate-icons.mjs     Regenerates PWA icons from the vector mark (npm run icons)
src/
  content/essays/*.md          Launch essays — seed data only (copied into SQLite on first run)
  data/site.ts                 Static identity: links, socials, projects, FAQ, scripted answers, Now defaults
  lib/
    format.ts                  Dates, reading time, helpers
    schema.ts                  JSON-LD graphs (Person, WebSite, BlogPosting, CollectionPage, FAQ, SearchAction)
    server/                    db, seed, auth, posts, feed, media, messages, settings, http (rate limit), ai, knowledge, notify, markdown, origin, env,
                               search (semantic retrieval, autocomplete, related essays), analytics (cookieless page counts), alt (alt-text suggestions)
  middleware.ts                HTTPS redirect + HSTS, admin guard, origin check, security headers, noindex, pageview counting
  layouts/                     BaseLayout (head/SEO/OG dims), SiteLayout (public chrome), LegalLayout (privacy/terms), AdminLayout (admin shell)
  components/                  Header, SiteFooter, WorkCard, ProjectCover, AskWork, SignalCard, SocialIcon, PostEditor, NotFound
  pages/
    index.astro, writing/*, signal/, search/, privacy.astro, terms.astro, offline/, 404.astro
    admin/                     login, dashboard, posts (list / new / edit), signal, media, inbox, now
    api/                       ask, contact, search, suggest, admin/*
    sitemap.xml.ts, rss.xml.ts, robots.txt.ts, llms.txt.ts, manifest.webmanifest.ts, sw.js.ts, media/[...path].ts
  scripts/                     admin.ts (shared admin helpers incl. inline field errors), pwa.ts (SW registration / install plumbing)
  styles/                      global.css, home.css, writing.css, sections.css, admin.css, legal.css, search.css
```

## Privacy, analytics and accessibility

- **Analytics:** first-party and cookieless. Middleware counts public HTML `GET` 200 responses by normalised path + West Africa Time day (`pageviews(path, day, views)`), skipping bots, prefetches, admin, APIs, `/offline/` and 404s. No IP, cookie, user agent, referrer, query string or persistent identifier is stored, so no cookie banner is needed (the only cookie is the strictly-necessary `um_admin` sign-in cookie for the owner). Counts appear on the admin dashboard; there is no third-party analytics script to slow the page or leak data.
- **Legal pages:** `/privacy/` explains what is stored (aggregate page counts, contact form data, admin cookie), retention and rights; `/terms/` covers acceptable use, IP and liability. Both are linked from the home footer, Notebook, essays, 404, offline page and `llms.txt`.
- **Accessibility:** brand orange darkened to `#b83718` (≥ 4.4:1 on all surfaces, 5.18:1 on paper), placeholder text `#6f6659`, error text `#a51f18`; visible focus rings; labelled contact fields with `aria-invalid` + `aria-describedby`, error summary focused on failure; admin inline errors use `role="alert"`; 16px inputs on mobile to stop zoom; images have alt text (essay avatars are decorative, covers/OG carry real dimensions), and the admin offers alt-text suggestions.
- **Content recommendations:** essays end with "Related reading" (shared tags/title/body terms via `search.ts`) alongside "Read next"; the assistant uses the same semantic retrieval as `/search/`.
- **Not applicable (and why):** translation (the site is English-only), product description generator (no products are sold here — projects and essays are described editorially), and a cookie-consent banner (no tracking or advertising cookies exist).

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Astro dev server (SSR, hot reload) |
| `npm run check` | `astro check` — TypeScript + Astro template diagnostics |
| `npm run build` | Production build to `dist/` (standalone Node server) |
| `npm run icons` | Regenerates `public/icons/*` from the vector mark using `sharp` |
| `npm run preview` | Astro's local preview server |

## Deploying

This is a **long-running Node SSR app with a writable disk**, not a static site.

- **Needs:** Node 24, a persistent disk (or volume) mounted for `DATA_DIR`, and the env vars above.
- **Works on:** a VPS / bare server, or a container host with a persistent volume (Fly.io, Render, Railway, Coolify, etc.).
- **Does not work as-is on:** GitHub Pages, S3/static hosts, or serverless platforms with ephemeral filesystems (Vercel / Netlify Functions) — SQLite and `data/uploads` would reset. If you want serverless, swap the storage layer in `src/lib/server/` (e.g. Turso/libSQL + object storage) first.
- **Steps:** build (`npm ci && npm run build`), then run `node dist/server/entry.mjs` with `HOST=0.0.0.0`, `PORT`, `DATA_DIR`, `SITE_URL=https://your-domain.com`, `ADMIN_PASSWORD`, `SESSION_SECRET`, and optionally `GROQ_API_KEY`. Terminate TLS at a reverse proxy that sets `X-Forwarded-For`, `X-Forwarded-Host` and `X-Forwarded-Proto`, and overwrites any client-supplied versions of those headers. With `X-Forwarded-Proto: http` (or `FORCE_HTTPS=1`) the app itself answers with a `308` redirect to `https://` and adds HSTS on HTTPS responses.
- **CI:** `.github/workflows/ci.yml` runs `npm ci`, `npm run check` and `npm run build` on pushes and pull requests. It does not deploy anything.
- After the first deploy, verify `/robots.txt`, `/sitemap.xml`, `/llms.txt` and a page's `<link rel="canonical">` point at your `SITE_URL`, and submit the sitemap in Google Search Console / Bing Webmaster Tools.
