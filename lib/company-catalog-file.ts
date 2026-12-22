import { COMPANY_CATALOG_FILE_BYTES, hasCatalogHeaders } from './company-catalog';

/** Decode the original bytes before a forgiving UTF-8 decoder can replace accents. */
export function decodeCatalogFile(bytes: Uint8Array): string {
  if (bytes.byteLength > COMPANY_CATALOG_FILE_BYTES) throw new Error('tooLarge');
  const [first, second, third] = bytes;
  const encoding = first === 0xff && second === 0xfe ? 'utf-16le'
    : first === 0xfe && second === 0xff ? 'utf-16be'
    : first === 0xef && second === 0xbb && third === 0xbf ? 'utf-8' : undefined;

  let text: string;
  try {
    text = new TextDecoder(encoding, { fatal: true }).decode(bytes);
  } catch {
    // Never reinterpret a broken BOM-marked file or a mix of UTF-8 and legacy text.
    if (encoding || /[^\p{ASCII}\uFFFD]/u.test(new TextDecoder().decode(bytes))) throw new Error('format');
    text = new TextDecoder('windows-1252').decode(bytes);
    if (!hasCatalogHeaders(text)) throw new Error('format');
  }

  // Tab, CR and LF are the only control characters used by the CSV reader.
  if (!text.trim() || /(?![\t\r\n])\p{Cc}|[\uFFFD-\uFFFF]/u.test(text)) throw new Error('format');
  if (new TextEncoder().encode(text).length > COMPANY_CATALOG_FILE_BYTES) throw new Error('tooLarge');
  return text;
}
