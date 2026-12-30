import rss from '@astrojs/rss';
import { getPublishedEntries } from '../lib/posts';
import { SITE_TITLE, SITE_DESCRIPTION } from '../config/site';

export async function GET(context) {
  const posts = (await getPublishedEntries()).sort((a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf());
  return rss({
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    site: context.site,
    items: posts.map((post) => ({
      ...post.data,
      link: `/post/${post.slug}/`,
    })),
  });
}
