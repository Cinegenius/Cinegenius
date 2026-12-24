/** Format only explicit paragraph breaks and list-like passages in the public
 * description. No translation, fact extraction or changes to the stored copy. */
export function locationDescriptionBlocks(value: string) {
  return value.replace(/\r\n?/g, "\n").split(/\n(?:[^\S\n]*\n)+/u).flatMap(part => {
    const lines = part.split("\n").map(line => line.trim()).filter(Boolean);
    if (!lines.length) return [];
    const first = lines[0];
    const hasHeading = lines.length > 1 && first.length <= 72 && (
      /[:：]$/u.test(first) ||
      (lines[1].length > 100 && /^[\p{Lu}]/u.test(first) && !/[.,;!?…。]$/u.test(first) && /^\p{Lu}/u.test(lines[1]))
    );
    const heading = hasHeading ? lines.shift() : undefined;
    const bulleted = lines.every(line => /^[-–•▪*]\s+/u.test(line));
    const isList = lines.length > 1 && (bulleted || (
      !!heading && lines.every(line => line.length <= 58) &&
      lines.slice(0, -1).every(line => !/[.,;!?…。]$/u.test(line))
    ));
    return [{ heading, lines, isList, bulleted }];
  });
}
