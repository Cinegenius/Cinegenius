/** Recognise compact, author-labelled lists, without guessing topics from prose.
 * A partial match must never swallow the rest of a public description. */
export function companyDescriptionGroups(value: string) {
  const lines = value.replace(/\r\n?/g, "\n").split("\n").map(line => line.trim());
  const intro: string[] = [];
  const groups: { title: string; items: string[] }[] = [];
  for (const line of lines) {
    if (!line) continue;
    if (line.length <= 52 && /^[^:：]+[:：]$/u.test(line) && /\p{L}/u.test(line)) {
      groups.push({title: line.slice(0, -1).trim(), items: []});
    } else if (groups.length) {
      groups[groups.length - 1].items.push(line);
    } else {
      intro.push(line);
    }
  }
  if (groups.length < 2 || groups.length > 6 || intro.length > 5 || intro.some(line => line.length > 120)) return null;
  if (groups.some(({items}) => items.length < 2 || items.length > 12 || items.some(line => line.length > 110))) return null;
  return { intro, groups };
}
