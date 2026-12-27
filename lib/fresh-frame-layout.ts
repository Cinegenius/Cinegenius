export type FrameDimensions = { width: number; height: number };

export const FRESH_FRAME_GAP = 8;
export const FRESH_FRAME_MIN_WIDTH = 128;

function portraitRatio(dimensions: FrameDimensions | undefined) {
  if (!dimensions || !Number.isFinite(dimensions.width) || !Number.isFinite(dimensions.height) ||
    dimensions.width <= 0 || dimensions.height <= dimensions.width) return null;
  return dimensions.width / dimensions.height;
}

/** Use only dimensions from previews already loaded by the existing feature/rail. */
export function selectPortraitFrames<T extends { poster: string; photo?: string }>(
  works: readonly T[], active: T, dimensions: Readonly<Record<string, FrameDimensions>>,
  screen: { width: number; height: number },
): T[] {
  const selected = [active];
  const ratio = portraitRatio(dimensions[active.poster]);
  const start = works.findIndex(item => item.poster === active.poster);
  if (!active.photo || ratio === null || start < 0 ||
    !Number.isFinite(screen.width) || !Number.isFinite(screen.height) || screen.width <= 0 || screen.height <= 0) return selected;

  let usedWidth = Math.max(FRESH_FRAME_MIN_WIDTH, screen.height * ratio);
  const seen = new Set([active.poster]);
  for (let step = 1; step < works.length && selected.length < 3; step++) {
    const item = works[(start + step) % works.length];
    const nextRatio = portraitRatio(dimensions[item.poster]);
    if (!item.photo || seen.has(item.poster) || nextRatio === null) continue;
    const nextWidth = Math.max(FRESH_FRAME_MIN_WIDTH, screen.height * nextRatio) + FRESH_FRAME_GAP;
    if (usedWidth + nextWidth > screen.width) continue;
    selected.push(item);
    seen.add(item.poster);
    usedWidth += nextWidth;
  }
  return selected;
}
