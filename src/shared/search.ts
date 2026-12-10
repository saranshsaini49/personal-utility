/**
 * A LIKE pattern matching `search` anywhere, with wildcards escaped so "50%" matches the text
 * literally. Use with `LIKE ? ESCAPE '\'`.
 */
export function containsPattern(search: string): string {
  return `%${search.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
}
