import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { allEntries, urlOf, excerpt, SITE } from '../lib/site';

export async function GET(context: APIContext) {
  const entries = await allEntries();
  return rss({
    title: `${SITE.title} | ${SITE.handle}`,
    description: SITE.description,
    site: context.site!,
    items: entries.map((e) => ({
      title: e.data.title,
      pubDate: e.data.date,
      link: urlOf(e),
      description: e.data.subtitle ?? excerpt(e.body, 240),
    })),
  });
}
