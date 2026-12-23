/** Bounded, self-contained MP4 inspection. Never fetch external tracks or transcode on the server. */
export const SHOT_VIDEO_MAX_BYTES = 3 * 1024 * 1024;
export const SHOT_VIDEO_MAX_SECONDS = 60;
export const SHOT_VIDEO_MAX_SIDE = 1600;
type Box = { type: string; start: number; end: number; body: number };
export function inspectShotVideo(bytes: Uint8Array, maxSide = SHOT_VIDEO_MAX_SIDE): { width: number; height: number; seconds: number } {
  if (!Number.isSafeInteger(maxSide) || maxSide < 1 || maxSide > 1920) throw new Error('invalid_video');
  if (bytes.byteLength < 128 || bytes.byteLength > SHOT_VIDEO_MAX_BYTES) throw new Error('invalid_video');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const text = (offset: number, length: number) => String.fromCharCode(...bytes.subarray(offset, offset + length));
  let count = 0;
  const boxes = (start: number, end: number): Box[] => {
    const result: Box[] = [];
    for (let pos = start; pos < end;) {
      if (++count > 2048 || end - pos < 8) throw new Error('invalid_video');
      const size = view.getUint32(pos), type = text(pos + 4, 4);
      // No extended, open-ended, fragmented or external media in this small-upload contract.
      if (size < 8 || pos + size > end) throw new Error('invalid_video');
      result.push({ type, start: pos, body: pos + 8, end: pos + size }); pos += size;
    }
    return result;
  };
  const one = (items: Box[], type: string) => {
    const found = items.filter(item => item.type === type);
    if (found.length !== 1) throw new Error('invalid_video');
    return found[0];
  };
  const children = (box: Box) => boxes(box.body, box.end);
  const requireBytes = (box: Box, length: number) => { if (box.end - box.body < length) throw new Error('invalid_video'); };
  const top = boxes(0, bytes.byteLength);
  if (top.some(box => !['ftyp', 'moov', 'mdat', 'free', 'wide'].includes(box.type))) throw new Error('invalid_video');
  const ftyp = one(top, 'ftyp'); requireBytes(ftyp, 8);
  if (!['isom', 'iso2', 'mp41', 'mp42', 'avc1', 'M4V '].includes(text(ftyp.body, 4))) throw new Error('invalid_video');
  requireBytes(one(top, 'mdat'), 1);
  const movie = children(one(top, 'moov')), mvhd = one(movie, 'mvhd'); requireBytes(mvhd, 20);
  // Version0 is sufficient for clips <=60 seconds; rejecting other layouts avoids unchecked offsets.
  if (view.getUint8(mvhd.body) !== 0) throw new Error('invalid_video');
  const timescale = view.getUint32(mvhd.body + 12), duration = view.getUint32(mvhd.body + 16);
  const seconds = duration / timescale;
  if (!timescale || !duration || !Number.isFinite(seconds) || seconds > SHOT_VIDEO_MAX_SECONDS) throw new Error('invalid_video');
  const tracks = movie.filter(box => box.type === 'trak');
  if (!tracks.length || tracks.length > 2 || movie.some(box => ['mvex', 'cmov', 'pssh'].includes(box.type))) throw new Error('invalid_video');
  let dimensions: { width: number; height: number } | null = null;
  for (const track of tracks) {
    const media = children(one(children(track), 'mdia')), handler = one(media, 'hdlr'); requireBytes(handler, 12);
    const type = text(handler.body + 8, 4);
    if (type !== 'vide' && type !== 'soun') throw new Error('invalid_video');
    const minf = children(one(media, 'minf'));
    const dref = one(children(one(minf, 'dinf')), 'dref'); requireBytes(dref, 8);
    const refs = boxes(dref.body + 8, dref.end);
    if (view.getUint32(dref.body + 4) !== 1 || refs.length !== 1 || refs[0].type !== 'url ') throw new Error('invalid_video');
    requireBytes(refs[0], 4);
    if (view.getUint32(refs[0].body) !== 1 || refs[0].end - refs[0].body !== 4) throw new Error('invalid_video');
    const stsd = one(children(one(minf, 'stbl')), 'stsd'); requireBytes(stsd, 8);
    const entries = boxes(stsd.body + 8, stsd.end);
    if (entries.length !== 1 || view.getUint32(stsd.body + 4) !== 1) throw new Error('invalid_video');
    const entry = entries[0]; requireBytes(entry, type === 'vide' ? 78 : 28);
    if (view.getUint16(entry.body + 6) !== 1) throw new Error('invalid_video');
    if (type === 'soun') { if (entry.type !== 'mp4a') throw new Error('invalid_video'); continue; }
    if (dimensions || entry.type !== 'avc1') throw new Error('invalid_video');
    const width = view.getUint16(entry.body + 24), height = view.getUint16(entry.body + 26);
    if (!width || !height || Math.max(width, height) > maxSide) throw new Error('invalid_video');
    const config = one(boxes(entry.body + 78, entry.end), 'avcC'); requireBytes(config, 7);
    if (view.getUint8(config.body) !== 1) throw new Error('invalid_video');
    dimensions = { width, height };
  }
  if (!dimensions) throw new Error('invalid_video');
  return { ...dimensions, seconds };
}

/** Remove user metadata in place without changing media offsets or decoding/re-encoding the clip. */
export function normalizeShotVideo(input: Uint8Array, maxSide = SHOT_VIDEO_MAX_SIDE): Uint8Array {
  inspectShotVideo(input, maxSide);
  const bytes = Uint8Array.from(input), view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const containers = new Set(['moov', 'trak', 'mdia', 'minf', 'stbl', 'dinf', 'edts']);
  function scrub(start: number, end: number) {
    for (let pos = start; pos < end;) {
      if (end - pos < 8) throw new Error('invalid_video');
      const size = view.getUint32(pos), type = String.fromCharCode(...bytes.subarray(pos + 4, pos + 8));
      if (size < 8 || pos + size > end) throw new Error('invalid_video');
      if (['udta', 'meta', 'uuid', 'free', 'wide'].includes(type)) {
        bytes.set([102, 114, 101, 101], pos + 4);
        bytes.fill(0, pos + 8, pos + size);
      } else if (containers.has(type)) scrub(pos + 8, pos + size);
      else if (['mvhd', 'tkhd', 'mdhd'].includes(type)) {
        const version = bytes[pos + 8], length = version === 0 ? 8 : version === 1 ? 16 : 0;
        if (!length || size < length + 12) throw new Error('invalid_video');
        bytes.fill(0, pos + 12, pos + 12 + length);
      }
      pos += size;
    }
  }
  scrub(0, bytes.length);
  inspectShotVideo(bytes, maxSide);
  return bytes;
}
