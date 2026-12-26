import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// Defaults to the GitHub Pages user site for the renamed handle.
// Override with SITE_URL when a custom domain is connected.
const site = process.env.SITE_URL || 'https://uzoukwumichael.github.io';

export default defineConfig({
  site,
  trailingSlash: 'ignore',
  integrations: [sitemap()],
});
