export const COMPANY_LOGO_BACKGROUNDS = ["auto", "light", "dark", "none"] as const;
export type CompanyLogoBackground = typeof COMPANY_LOGO_BACKGROUNDS[number];
export type CompanyLogoSurface = Exclude<CompanyLogoBackground, "auto"> | "neutral";

export function isCompanyLogoBackground(value: unknown): value is CompanyLogoBackground {
  return typeof value === "string" && COMPANY_LOGO_BACKGROUNDS.some(option => option === value);
}
export function companyLogoBackground(value: unknown): CompanyLogoBackground {
  return isCompanyLogoBackground(value) ? value : "auto";
}
function luminance(r: number, g: number, b: number) {
  const linear = (channel: number) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}
/** Small, transient sample of the displayed image. Opaque images keep their own canvas. */
export function companyLogoSurface(pixels: ArrayLike<number>): CompanyLogoSurface {
  if (!pixels.length || pixels.length % 4) return "neutral";
  let transparent = 0, weight = 0, lightScore = 0, darkScore = 0;
  const light = luminance(243, 244, 246), dark = luminance(23, 27, 36);
  for (let i = 0; i < pixels.length; i += 4) {
    const alpha = pixels[i + 3] / 255;
    if (alpha < 0.98) transparent++;
    if (alpha < 0.125) continue;
    const ink = luminance(pixels[i], pixels[i + 1], pixels[i + 2]);
    const contrast = (surface: number) => {
      const composite = ink * alpha + surface * (1 - alpha);
      return (Math.max(composite, surface) + 0.05) / (Math.min(composite, surface) + 0.05);
    };
    lightScore += alpha * Math.log(contrast(light));
    darkScore += alpha * Math.log(contrast(dark));
    weight += alpha;
  }
  if (!weight) return "neutral";
  if (transparent / (pixels.length / 4) < 0.01) return "none";
  return lightScore >= darkScore ? "light" : "dark";
}
/** No new image, fetch, CORS change, stored pixels or server request. */
export function loadedCompanyLogoSurface(image: HTMLImageElement): CompanyLogoSurface {
  if (!image.complete || !image.naturalWidth || !image.naturalHeight) return "neutral";
  try {
    const scale = Math.min(1, 64 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) return "neutral";
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return companyLogoSurface(context.getImageData(0, 0, canvas.width, canvas.height).data);
  } catch {
    // Cross-origin or unsupported images remain visible on a neutral backing.
    return "neutral";
  }
}
