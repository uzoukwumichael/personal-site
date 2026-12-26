import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { getCollection } from 'astro:content';
import { sortByDateDesc } from '../lib/format';

export async function GET(context: APIContext) {
  const essays = sortByDateDesc(await getCollection('essays'));

  return rss({
    title: 'Uzoukwu Michael — Writing',
    description:
      'Essays on markets, AI and building products for markets that are usually served last.',
    site: context.site ?? 'https://uzoukwumichael.github.io',
    items: essays.map((entry) => ({
      title: entry.data.title,
      description: entry.data.standfirst,
      pubDate: entry.data.date,
      link: `/writing/${entry.id}/`,
      categories: [entry.data.kicker],
    })),
    customData: '<language>en-gb</language>',
  });
}
