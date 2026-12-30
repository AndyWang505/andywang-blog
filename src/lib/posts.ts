/**
 * Post data for components. Components call these instead of `getCollection` directly.
 * Results are cached for the duration of a build.
 */
import { getCollection, type CollectionEntry } from 'astro:content';
import { SITE_SERIES } from '../config/site';
import {
  categoryHref,
  countBy,
  countByYear,
  pickSeries,
  prevNext,
  relatedPosts,
  sortPosts,
  tagHref,
  toPost,
  type Count,
  type Post as CorePost,
  type Series,
} from './posts-core';

export type Post = CorePost<CollectionEntry<'blog'>>;
export type { Count, Series };

let cache: Promise<Post[]> | undefined;

/** Collection entries to publish: drafts (`isDraft: true`) show in `astro dev` only. */
export function getPublishedEntries(): Promise<CollectionEntry<'blog'>[]> {
  return getCollection('blog', ({ data }) => import.meta.env.DEV || !data.isDraft);
}

/** Published posts, newest first. */
export function getSortedPosts(): Promise<Post[]> {
  cache ??= getPublishedEntries().then((entries) => sortPosts(entries.map(toPost)));
  return cache;
}

export async function getCategoryCounts(): Promise<Count[]> {
  return countBy(await getSortedPosts(), 'category', categoryHref);
}

export async function getTagCounts(): Promise<Count[]> {
  return countBy(await getSortedPosts(), 'tags', tagHref);
}

export async function getYearCounts(): Promise<{ year: number; count: number }[]> {
  return countByYear(await getSortedPosts());
}

export async function getSeriesOf(post: Post): Promise<Series<Post> | undefined> {
  return pickSeries(post, await getSortedPosts(), SITE_SERIES);
}

export async function getPrevNext(slug: string): Promise<{ prev?: Post; next?: Post }> {
  return prevNext(await getSortedPosts(), slug);
}

export async function getRelatedPosts(slug: string, limit = 3): Promise<Post[]> {
  const all = await getSortedPosts();
  const current = all.find((p) => p.slug === slug);
  return current ? relatedPosts(current, all, limit) : [];
}
