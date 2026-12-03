export const SHOT_ASPECTS = ["original", "16:9", "9:16", "4:3", "3:4", "1:1"] as const;
export type ShotAspect = typeof SHOT_ASPECTS[number];
export type ShotCrop = { aspect: ShotAspect; x: number; y: number; zoom: number };
export const originalShotCrop = (): ShotCrop => ({ aspect: "original", x: .5, y: .5, zoom: 1 });
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

/** One source-pixel rectangle for both the interactive viewport and the exported JPEG. */
export function shotCropRect(width: number, height: number, crop: ShotCrop) {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width < 1 || height < 1
      || !SHOT_ASPECTS.includes(crop.aspect) || ![crop.x, crop.y, crop.zoom].every(Number.isFinite)) throw new Error("invalid_crop");
  const ratio = crop.aspect === "original" ? width / height : Number(crop.aspect.split(":")[0]) / Number(crop.aspect.split(":")[1]);
  const zoom = clamp(crop.zoom, 1, 4);
  const w = Math.min(width, height * ratio) / zoom, h = w / ratio;
  const x = clamp(crop.x * width - w / 2, 0, width - w), y = clamp(crop.y * height - h / 2, 0, height - h);
  return { x, y, width: w, height: h, zoom };
}

export function constrainShotCrop(width: number, height: number, crop: ShotCrop): ShotCrop {
  const rect = shotCropRect(width, height, crop);
  return { aspect: crop.aspect, x: (rect.x + rect.width / 2) / width, y: (rect.y + rect.height / 2) / height, zoom: rect.zoom };
}

export function shotCropKey(crop: ShotCrop) { return `${crop.aspect}:${crop.x}:${crop.y}:${crop.zoom}`; }

/** Moving the photograph right reveals pixels further left in the original. */
export function moveShotCrop(width: number, height: number, crop: ShotCrop, dx: number, dy: number, viewportWidth: number) {
  if (!(viewportWidth > 0)) return crop;
  const rect = shotCropRect(width, height, crop), scale = rect.width / viewportWidth;
  return constrainShotCrop(width, height, { ...crop, x: crop.x - dx * scale / width, y: crop.y - dy * scale / height });
}
