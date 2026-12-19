import { createHash } from "node:crypto";
import type { ArtJob } from "./profile-art-refill-contract";

export const AVATAR_STYLE_VERSION = "cg-drawn-20261219";
export const COVER_STYLE_VERSION = "cg-panorama-20261219";
export const HUMAN_AVATAR_STYLES = [
  { number: 34, id: "torn-paper", direction: "Torn colored-paper collage, few overlapping ochre, navy and vermilion scraps, torn fibres, two or three lively pen marks for features" },
  { number: 35, id: "pen-doodle", direction: "Spontaneous fountain pen doodle, wobbly doubled lines, flyaway hair, a loose crayon blush going outside the outlines, lemon paper" },
  { number: 36, id: "dry-gouache", direction: "French midcentury gouache poster portrait, angular shapes in four broad dry bristle strokes of vermilion, oat, ink and jade" },
  { number: 37, id: "watercolor", direction: "Loose watercolor study on warm paper, translucent pigment blooms outside an unfinished pencil outline, sparse freckles, a candid expression" },
  { number: 38, id: "wax-pastel", direction: "Naive blocky oil pastel study, rust, navy and ochre with real overlapping wax scribbles and scratched highlights" },
  { number: 40, id: "pen-noir", direction: "Midcentury fashion croquis, angular black shadows, loose fine nib hatching and one rough lemon gouache shape, open edges" },
  { number: 42, id: "woodcut", direction: "Hand-cut woodblock profile, bold irregular gouge marks, chipped blue-black ink, mustard paper, strong negative space" },
  { number: 43, id: "night-comic", direction: "Dark 1990s hand-inked animated noir comic. Invent an original masked night guardian, visible hair, small angular eye mask, high collar, black shadow, muted petrol light and a deep burgundy sky. No emblems, capes, animal ears, weapons or franchise characters" },
  { number: 44, id: "pencil", direction: "Picture-book colored pencil thumbnail, oversized wonky spectacles, unsteady bright contour, loose crosshatching and bare flecked paper" },
] as const;
export const ANIMAL_AVATAR_STYLES = [
  { number: 33, id: "panda-pastel", subject: "panda", direction: "A shy, round panda with uneven ears and a wry little face. Soft pastel chalk on sage paper, rubbed cream and charcoal edges and a hint of peach" },
  { number: 39, id: "ink-cat", subject: "cat", direction: "A mischievous black cat, one or two sharp lime eyes, almost solid ink with a frayed contour and very few whiskers on soft lilac paper" },
] as const;
export const ROBOT_AVATAR_STYLE = {
  number: 41, id: "mecha-pencil", subject: "robot", direction: "An original angular humanoid mecha, expressive narrow visor, chipped ivory and oxide-red plates, loose graphite search lines and uneven colored pencil. No weapons, photographic lenses or existing franchise designs",
} as const;

export const COVER_STYLES = [
  { id: "coast", direction: "Coastal travel lithograph, terracotta cliffs, apricot sunlight and distant teal sea" },
  { id: "moonlight", direction: "Nocturnal lake in layered blue forests, mist and moonlight in a spare ink wash" },
  { id: "alpine", direction: "Art deco alpine lithograph with an emerald valley, broad slopes and pale gold light" },
  { id: "rooftops", direction: "Terracotta rooftops and chimney silhouettes at blue hour in soft, dry gouache" },
  { id: "canal", direction: "A rainy midnight skyline and empty bridge reflected in a city canal, indigo charcoal with small amber reflections" },
  { id: "town", direction: "Watercolor study of a Japanese hillside neighborhood, rhythmic tiled roofs in morning mist" },
  { id: "arches", direction: "Sunlit courtyard arches casting indigo shadows on ochre plaster, hand-pulled screenprint" },
  { id: "modern", direction: "Modernist architectural study, sculptural curved walls and open stairways in coral and blue paper cutouts" },
  { id: "glasshouse", direction: "A quiet glass conservatory with delicate iron ribs in sage engraving, muted daylight" },
  { id: "collage", direction: "Nonfigurative modernist collage of overlapping navy and ochre torn paper, a burnt orange arc, ivory space" },
  { id: "marbling", direction: "Abstract ink marbling, broad flowing horizontal pools of cobalt and jade with delicate veins" },
  { id: "rhythm", direction: "Lyrical abstraction in loose, broken oil pastel marks of plum, lilac and apricot on dark paper" },
] as const;

// Immutable job IDs give submission, recovery and independent review the same brief.
function choose<T>(job: ArtJob, domain: string, options: readonly T[]): T {
  const version = job.kind === "avatar" ? AVATAR_STYLE_VERSION : COVER_STYLE_VERSION;
  const index = createHash("sha256").update(`${version}:${job.id}:${domain}`).digest().readUInt32BE(0);
  return options[index % options.length];
}

export function selectedAvatarStyle(job: ArtJob) {
  // Three equally sized presentation pools. One of four neutral draws is human,
  // two animal and one mecha, giving an expected 9:2:1 across the whole reserve.
  if (job.presentation === "neutral") {
    const special = choose(job, "subject", [...ANIMAL_AVATAR_STYLES, ROBOT_AVATAR_STYLE, null]);
    if (special) return special;
  }
  return choose(job, "style", HUMAN_AVATAR_STYLES);
}

export function selectedCoverStyle(job: ArtJob) {
  return choose(job, "style", COVER_STYLES);
}

export function selectedAvatarPrompt(job: ArtJob): string {
  const style = selectedAvatarStyle(job);
  const presentation = job.presentation === "feminine" ? "feminine-presenting" : job.presentation === "masculine" ? "masculine-presenting" : "gender-neutral";
  const subject = "subject" in style ? `one illustrated ${style.subject}, distinctly nonhuman` :
    `one invented ${presentation} adult with ${choose(job, "hair", ["loose curls", "an angular bob", "short tousled hair", "windblown waves", "swept-back silver hair", "a messy bun", "closely cropped hair"])}`;
  const pose = choose(job, "pose", ["a tilted head", "a three-quarter turn", "a near profile", "a glance over one shoulder", "a direct asymmetric pose"]);
  const mood = choose(job, "mood", ["quietly amused", "cool and thoughtful", "dreamy", "gently curious", "confident", "playful"]);
  const season = job.seasonalEdition === "winter-2026" ? " Seasonal edition winter-2026: a subtle winter scarf and sparse frost marks only. No religious symbols or figures, Santa/Nikolaus, elves, reindeer or holiday costumes." : "";
  return `One original CineGenius avatar. Subject: ${subject}. ${style.direction}. ${mood}, ${pose}. Big readable silhouette, sparse expressive facial marks. Vary proportions, contours and features. Embrace off-center gestures, visible corrections, dry edges, real paper grain and imperfect hand work. No airbrushed skin, digital polish, 3D or photorealism. Head and shoulders centered in a full-bleed square, entire head inside the central circular safe area. Quiet background. No visible hands or held objects, cameras, filmmaking equipment, microphones, headsets, tools, logos, writing, signatures, frames, famous people, existing characters, violence or sexual content.${season}`;
}

export function selectedCoverPrompt(job: ArtJob): string {
  const style = selectedCoverStyle(job);
  const composition = choose(job, "layout", ["long low layers", "one strong diagonal and a calm left third", "uneven clusters and a large quiet area", "asymmetric shapes concentrated to the right"]);
  const palette = choose(job, "accent", ["warm ivory", "ochre", "dusty rose", "slate blue", "sage", "pale apricot"]);
  return `One original wide CineGenius cover illustration. ${style.direction}. Use ${composition} and a restrained ${palette} accent. Invent an individual composition, not a recoloring. Tactile matte graphic art, legible at small scale. Full bleed, main shapes within the middle horizontal band for a centered 5:2 crop. No film sets, stages, cameras, tripods, studio lights, microphones, production equipment or props. No text, logos, signs, signatures, borders, screens or watermarks; no animals or people, vehicles, violence, sexual imagery, photography or 3D.`;
}
