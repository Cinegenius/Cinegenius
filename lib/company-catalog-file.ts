import {
  COMPANY_CATALOG_FILE_BYTES, catalogColumnForHeader, hasCatalogHeaders, readCatalogMappingRows,
  requiredCatalogHeaders,
} from './company-catalog';

// Evidence for decoding a legacy export only. These titles are ambiguous and
// still require a user decision in the normal mapping preview.
const catalogHints = {
  reference: /^(?:(?:code|identifiant|reference) (?:article|produit)|(?:item|product) (?:code|id)|produktnummer|artikelnr\.?)$/,
  name: /^(?:(?:designation|libelle|intitule)(?: article| produit)?|(?:item|product) (?:name|title)|artikelbezeichnung|produktname)$/,
  category: /^(?:(?:famille|groupe|categorie)(?: article| produit)?|(?:item|product) (?:category|group)|warengruppe|produktgruppe)$/,
};

function isReviewableCatalog(text: string): boolean {
  const [header, ...rows] = readCatalogMappingRows(text, false);
  if (!header || !rows.length || rows.some(row => row.values.length !== header.values.length)) return false;
  const columns = header.values.map(catalogColumnForHeader).filter(column => column !== undefined);
  if (new Set(columns).size !== columns.length) return false;
  if (!requiredCatalogHeaders.some(key => columns.includes(key)) &&
      !columns.includes('rent_price') && !columns.includes('sale_price')) return false;
  const titles = header.values.map(value => value.trim().normalize('NFD').replace(/\p{M}/gu, '')
    .toLowerCase().replace(/[\s_-]+/g, ' '));
  return requiredCatalogHeaders.every(key =>
    columns.includes(key) || titles.some(title => catalogHints[key].test(title)));
}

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
    if (!hasCatalogHeaders(text) && !isReviewableCatalog(text)) throw new Error('format');
  }

  // Tab, CR and LF are the only control characters used by the CSV reader.
  if (!text.trim() || /(?![\t\r\n])\p{Cc}|[\uFFFD-\uFFFF]/u.test(text)) throw new Error('format');
  if (new TextEncoder().encode(text).length > COMPANY_CATALOG_FILE_BYTES) throw new Error('tooLarge');
  return text;
}
