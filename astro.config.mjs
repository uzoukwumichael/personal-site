import { defineConfig } from 'astro/config';
import node from '@astrojs/node';

// Load .env into process.env for config-time values such as SITE_URL.
try {
  process.loadEnvFile('.env');
} catch {
  // .env is optional; real environment variables still work.
}

// SITE_URL is optional. When set, canonical URLs, sitemap, RSS, llms.txt and
// the web manifest always use it (so staging never canonicalises to itself).
// When it is empty, the site self-references the origin of each request.
const siteUrl = (process.env.SITE_URL || '').trim().replace(/\/+$/, '');
const site = siteUrl || undefined;

// Astro only trusts the Host / X-Forwarded-Host headers when they match
// allowedDomains. With a fixed SITE_URL we allow that host; without one the
// site is meant to run on whatever domain serves it, so any host is allowed
// and the request origin is used for canonicals.
let allowedDomains = [{}];
if (siteUrl) {
  try {
    const parsed = new URL(siteUrl);
    allowedDomains = [
      {
        hostname: parsed.hostname,
        protocol: parsed.protocol.replace(':', ''),
        ...(parsed.port ? { port: parsed.port } : {}),
      },
    ];
  } catch {
    allowedDomains = [{}];
  }
}

export default defineConfig({
  site,
  output: 'server',
  adapter: node({ mode: 'standalone' }),
  trailingSlash: 'ignore',
  devToolbar: { enabled: false },
  security: {
    checkOrigin: true,
    allowedDomains,
  },
  vite: {
    ssr: { external: ['sharp'] },
  },
});
