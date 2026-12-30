/**
 * URL path segment for a category or tag, matching the existing archive URLs.
 * Keeps case and CJK characters.
 */
export function toPathSegment(name: string): string {
  return name.trim().replace(/\s+/g, '-');
}
