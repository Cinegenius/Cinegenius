import { validatePages } from './model.mjs';

export function decodeOriginal(base64) {
  const decoded = atob(base64), bytes = new Uint8Array(decoded.length);
  for (let i = 0; i < decoded.length; i++) bytes[i] = decoded.charCodeAt(i);
  return bytes;
}
export async function openPDF(bytes) {
  const pdfjs = await import('./pdf/pdf.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('./pdf/pdf.worker.mjs', import.meta.url).href;
  const task = pdfjs.getDocument({ data: bytes.slice(), isEvalSupported: false, enableXfa: false,
    cMapUrl: new URL('./pdf/cmaps/', import.meta.url).href, cMapPacked: true,
    standardFontDataUrl: new URL('./pdf/standard_fonts/', import.meta.url).href,
    wasmUrl: new URL('./pdf/wasm/', import.meta.url).href,
    maxImageSize: 32 * 1024 * 1024, stopAtErrors: true,
  });
  const timer = setTimeout(() => { void task.destroy().catch(() => {}); }, 30_000);
  try {
    const document = await task.promise;
    // PDF.js 6 owns teardown on the loading task, not PDFDocumentProxy.
    return { numPages: document.numPages, getPage: number => document.getPage(number), destroy: () => task.destroy() };
  } catch (error) { await task.destroy(); throw error; }
  finally { clearTimeout(timer); }
}
export async function extractPages(bytes, mime, pdf, signal) {
  if (mime === 'text/plain') return validatePages([{ number: 1, text: new TextDecoder('utf-8', { fatal: true }).decode(bytes) }]);
  if (mime !== 'application/pdf' || !pdf) throw new Error('no_text');
  if (pdf.numPages > 100) throw new Error('too_large');
  const pages = []; let total = 0;
  for (let number = 1; number <= pdf.numPages; number++) {
    signal?.throwIfAborted();
    const page = await pdf.getPage(number), content = await page.getTextContent();
    // Preserve this extraction unchanged from here on: evidence uses its UTF-16 offsets/quotes.
    const text = content.items.map(item => item.str === undefined ? '' : item.str + (item.hasEOL ? '\n' : ' ')).join('');
    total += text.length;
    if (text.length > 100000 || total > 250000) throw new Error('too_large');
    pages.push({ number, text }); page.cleanup();
  }
  return validatePages(pages);
}
