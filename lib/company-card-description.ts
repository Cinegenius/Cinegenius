/** A bounded text preview of the owner's existing description, rendered as React text. */
export function companyCardDescription(value: string | null | undefined): string {
  const text = (value ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^\s{0,3}(?:#{1,6}|>|[-*+])\s+/gm, "")
    .replace(/[*_`~]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  const characters = Array.from(text);
  if (characters.length <= 180) return text;
  const prefix = characters.slice(0, 179).join("");
  const boundary = prefix.lastIndexOf(" ");
  return `${(boundary > 120 ? prefix.slice(0, boundary) : prefix).trimEnd()}…`;
}
