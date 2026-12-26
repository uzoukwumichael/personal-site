# uzoukwumichael.github.io

Personal site for **Uzoukwu Michael** — _I build clarity into noisy markets._

v1 combines the four approved concepts into one site:

| Concept | Where it lives |
| --- | --- |
| **The Briefing** (editorial paper system) | The main sheet, hero, work cards, Dispatches list, essay reader |
| **The Build Log** (proof cards, stats, blue CTA) | Stats strip, project cards with proof lines, blue contact card |
| **The Signal** (dark interactive band) | “Now” section and the **Ask my work** terminal (`#ask`) |
| **The Notebook** (literal personal archive) | `/writing/` archive page |

The original concept mockups are preserved locally in `options/` (git-ignored, not part of the published repo or build).

## Stack

- [Astro 7](https://astro.build) static site, TypeScript, Markdown content collections
- Self-hosted fonts via Fontsource: Newsreader Variable, Archivo Variable, IBM Plex Mono
- `@astrojs/rss` for `/rss.xml`, `@astrojs/sitemap` for the sitemap
- Almost no JavaScript: the only script is the Ask terminal on the home page (chips, typed answers, `prefers-reduced-motion` respected, screen-reader live region). `/writing/` and every essay ship **zero** JS.
- No trackers, no cookies, no analytics, no public email address in the source
- GitHub Pages deployment via GitHub Actions

## Commands

```bash
npm install
npm run dev       # local dev server
npm run build     # static build to dist/
npm run preview   # serve the built site locally
npm run check     # astro check (types + content schema)
```

On Windows PowerShell machines where `npm` is blocked by execution policy, use `npm.cmd run build` etc.

## Structure

```
.github/workflows/deploy.yml   Build + deploy to GitHub Pages on push to main
public/                        favicon.svg, avatar.jpg, og.png
src/
  content/essays/*.md          The essays (Markdown)
  content.config.ts            Essay collection schema
  data/site.ts                 Single source of truth: links, projects, stats, shelf, Now, Ask answers
  lib/format.ts                Date formatting, reading time, sorting
  layouts/                     BaseLayout (head/SEO/OG) + SiteLayout (sheet chrome)
  components/                  Header, SiteFooter, WorkCard, ProjectCover, AskWork
  pages/
    index.astro                Home
    writing/index.astro        Notebook-style writing archive
    writing/[slug].astro       Essay reader (+ JSON-LD BlogPosting, Read next)
    404.astro                  Not found
    rss.xml.ts                 RSS feed
    robots.txt.ts              robots.txt pointing at the sitemap
  styles/                      global.css, home.css, writing.css
options/                       Local-only design archive: concept mockups + screenshots (git-ignored)
```

## Editing content

### Add or edit an essay

Create `src/content/essays/<slug>.md`. The filename is the URL: `/writing/<slug>/`.

```md
---
title: "The market isn’t noisy. Your tools are."
standfirst: "One-sentence summary shown under the title and in RSS."
date: 2026-12-22
kicker: "Markets · Nexus Intelligence"
startHere: true        # optional, default false — shows the yellow "Start here" badge
strip: "Optional short line for the yellow “New briefing” strip on the home page."
---
```

- The **newest essay by date** automatically becomes the yellow “New briefing” strip, the hero “Read the latest” button, and the “New:” box on `/writing/`. If it has no `strip`, the `standfirst` is used.
- Reading time is computed from the Markdown body (~220 wpm).
- “Read next” cycles newest → older → newest.
- Markdown body is rendered as-is; the first paragraph gets a drop cap. A trailing `---` + italic paragraph becomes the small-print note at the end of the essay.

### Update projects, stats, Now, Ask answers, links

Everything editable lives in [`src/data/site.ts`](src/data/site.ts):

- `site` — LinkedIn, GitHub, repo URLs, “Updated” date in the footer
- `projects` — the four flagship cards (order, copy, tags, proof line, link, layout)
- `stats` / `statsFootnote` — the four-number strip and its footnote
- `shelf` — “Also on the shelf” items
- `nowFacts` — the Now rows in the dark band
- `askQuestions` — the Ask terminal chips and their scripted answers

Project covers are decorative CSS mockups in `src/components/ProjectCover.astro`. They are labelled as illustrative samples, not screenshots or live data.

## Deploying to GitHub Pages

The site is configured for the user site URL `https://uzoukwumichael.github.io` (repo **must** be named `uzoukwumichael.github.io`, because `astro.config.mjs` has no `base` path).

1. Create the empty repo `uzoukwumichael.github.io` on GitHub (public).
2. Push this project to `main`:

   ```bash
   git init -b main
   git add .
   git commit -m "Launch v1"
   git remote add origin https://github.com/uzoukwumichael/uzoukwumichael.github.io.git
   git push -u origin main
   ```

3. In the repo: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
4. The `Deploy to GitHub Pages` workflow runs on every push to `main` (or manually via **Actions → Run workflow**): it installs with `npm ci`, builds with `SITE_URL`, uploads `dist/`, and deploys.

> **Git identity:** this folder's local git config is set to `Uzoukwu Michael <252333827+uzoukwumichael@users.noreply.github.com>`, and the first commit is already made locally. The machine's global git config uses a personal Gmail address — keep using the repo-local noreply identity (it is already set here) so the address is never written into public commit history.

### Custom domain

1. Add the domain under **Settings → Pages → Custom domain** and configure DNS with your registrar.
2. Add a repository **variable** `SITE_URL` (**Settings → Secrets and variables → Actions → Variables**) set to `https://your-domain.com`. `astro.config.mjs` reads `SITE_URL` for canonical URLs, Open Graph, RSS, sitemap and `robots.txt`.
3. Re-run the workflow.

## Pre-launch review checklist

- [ ] **Essays in your voice.** The three launch essays are original drafts grounded in the repo READMEs and the Dec 2026 audit. Read them and rewrite anything that doesn’t sound like you before publishing.
- [ ] **Stats and dates.** `49` projects / `617` checks / `105` tests / `36+1` states, and the footnote about 49 non-empty repos and 14 public repos, reflect the 19 Dec 2026 audit. Refresh them if things change.
- [ ] **Contact method.** Only LinkedIn and GitHub are exposed. If you want a public email, add it to `site.ts` and the CTA/essay components — nothing is faked in the meantime.
- [ ] **Nexus URL.** `nexusmarketintel.com` returned HTTP 402 during the audit, so the Nexus card links to the “clarity” essay instead. Once the relaunch URL is live, update `projects[0].link` in `site.ts` (`href` + `external: true`) and the essay’s relaunch note.
- [ ] **Kindling repo name.** The GitHub repo is currently `Kindred-small-business-`; rename it if you want, then update `site.repo.kindling` in `site.ts`.
- [ ] **Repo name / domain.** Confirm the repo will be `uzoukwumichael.github.io` (or set up a custom domain as above).
- [ ] **Social preview.** `public/og.png` (1200×630) is rendered from the site’s own type and tokens; check how it looks in LinkedIn’s post inspector after deploy.

## Notes

- `public/og.png` is the only binary besides `avatar.jpg` and the favicon; everything else is code, Markdown and fonts.
- `options/` is a local design archive only (git-ignored). It is not imported by the site and is not copied into `dist/`. It still contains placeholder mockup copy (e.g. `hello@uzoukwumichael.com`, the old GitHub handle) from the concept stage — none of that ships.
- `dist/` and `node_modules/` are git-ignored.
