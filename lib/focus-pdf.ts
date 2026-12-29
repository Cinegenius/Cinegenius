import type { PDFParse } from "pdf-parse";

// Only inspect document metadata. Never render, extract or log the script.
export async function validFocusPdf(bytes: Uint8Array): Promise<boolean> {
  const raw = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString("latin1");
  if (!/^%PDF-(?:1\.[0-7]|2\.0)[\r\n]/.test(raw) ||
      !/startxref\s+\d+\s+%%EOF\s*$/.test(raw.slice(-1024))) return false;
  // Reject explicit active content in addition to serving as a sandboxed attachment.
  if (/\/(?:Encrypt|JavaScript|JS|Launch|EmbeddedFile|RichMedia|XFA)\b/.test(raw)) return false;
  let parser: PDFParse | undefined;
  try {
    // Include the matching PDF.js worker in the server bundle. The default
    // relative URL does not exist next to the generated Next.js chunks.
    await import("pdfjs-dist/legacy/build/pdf.worker.min.mjs");
    const { PDFParse: Parser } = await import("pdf-parse");
    // The parser can transfer ownership of its input buffer. Keep the original for storage.
    parser = new Parser({ data: bytes.slice(), isEvalSupported: false, stopAtErrors: true, verbosity: 0 });
    const info = await parser.getInfo();
    return Number.isSafeInteger(info.total) && info.total > 0;
  } catch {
    return false;
  } finally {
    await parser?.destroy().catch(() => {});
  }
}
