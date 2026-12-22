import { createHash } from "node:crypto";
import type { ArtJob } from "./profile-art-refill-contract";

export const LEGACY_AVATAR_STYLE_VERSION = "cg-drawn-20261219";
export const AVATAR_STYLE_VERSION = "cg-sketch-20261222";
export const LEGACY_COVER_STYLE_VERSION = "cg-panorama-20261219";
export const COVER_STYLE_VERSION = "cg-panorama-20261222";
export const HUMAN_AVATAR_STYLES = [
  {
    number: 34, id: "torn-paper",
    direction: "A collage of torn vermilion, lapis, ochre and faded pink paper. Build the face from two misaligned scraps, a raised paper brow and a crooked stroke for a grin. Expose stray fibres and uneven glue marks",
    legacyDirection: "Torn colored-paper collage, few overlapping ochre, navy and vermilion scraps, torn fibres, two or three lively pen marks for features",
  },
  {
    number: 35, id: "pen-doodle",
    direction: "A hurried looping reed-pen doodle in indigo ink on lemon paper. Restless ink tangles form the hair. Two hasty lines for a sleepy expression, a peach crayon swipe far outside the line, most of the page untouched",
    legacyDirection: "Spontaneous fountain pen doodle, wobbly doubled lines, flyaway hair, a loose crayon blush going outside the outlines, lemon paper",
  },
  {
    number: 36, id: "dry-gouache",
    direction: "A thumb-sized gouache colour study. Four chunky strokes of jade, burnt orange, ochre and plum. A single bristly shadow crosses one eye, a dry swipe hints at a mouth. Let the paper show through the nearly empty brush",
    legacyDirection: "French midcentury gouache poster portrait, angular shapes in four broad dry bristle strokes of vermilion, oat, ink and jade",
  },
  {
    number: 37, id: "watercolor",
    direction: "Wet-on-wet indigo and apricot watercolour on warm rag paper. Let hair pigment run into the cheek. Lost edges and tide marks around two curved pencil strokes suggesting a contented expression",
    legacyDirection: "Loose watercolor study on warm paper, translucent pigment blooms outside an unfinished pencil outline, sparse freckles, a candid expression",
  },
  {
    number: 38, id: "wax-pastel",
    direction: "Scrubby wax pastel on coarse kraft paper, thick ultramarine loops over rusty red scumbles. Scratch two playful arcs through the wax for an expression. Leave most features in one patch of colour",
    legacyDirection: "Naive blocky oil pastel study, rust, navy and ochre with real overlapping wax scribbles and scratched highlights",
  },
  {
    number: 40, id: "pen-noir",
    direction: "Wild broken charcoal and thick black brush ink on buff paper. A single arched eyelid and a short smile emerging from deep shadow. Two lemon-yellow strokes pick out a collar edge and a sliver of cheek. Leave the jaw unfinished",
    legacyDirection: "Midcentury fashion croquis, angular black shadows, loose fine nib hatching and one rough lemon gouache shape, open edges",
  },
  {
    number: 42, id: "woodcut",
    direction: "Rough hand-printed woodcut on mustard paper. A brow and a half-smile carved into a wedge of deep blue ink. Chipped edges, broken grain, coarse gouge marks and a small rust-red overprint out of register",
    legacyDirection: "Hand-cut woodblock profile, bold irregular gouge marks, chipped blue-black ink, mustard paper, strong negative space",
  },
  {
    number: 43, id: "night-comic",
    direction: "Original 1990s night-comic vigilante in a high plum collar with tousled hair. Dry black ink pools over the face with a single petrol glint. Burgundy sky, uneven halftone and off-register shadows. No emblems, capes, animal ears, weapons or franchise designs",
    legacyDirection: "Dark 1990s hand-inked animated noir comic. Invent an original masked night guardian, visible hair, small angular eye mask, high collar, black shadow, muted petrol light and a deep burgundy sky. No emblems, capes, animal ears, weapons or franchise characters",
  },
  {
    number: 44, id: "pencil",
    direction: "A loose coloured-pencil notebook drawing. Huge crooked glasses with rubbed-out cobalt lenses hiding the eyes. A sly lopsided smile, scratchy red construction lines and flecked bare paper",
    legacyDirection: "Picture-book colored pencil thumbnail, oversized wonky spectacles, unsteady bright contour, loose crosshatching and bare flecked paper",
  },
] as const;
export const ANIMAL_AVATAR_STYLES = [
  {
    number: 33, id: "panda-pastel", subject: "panda",
    direction: "A soft, lopsided panda made of rubbed charcoal and broken chalk on sage paper. Lumpy ears and two smudged patches sinking into a single shadow. A bright coral scarf, a powdery unfinished edge",
    legacyDirection: "A shy, round panda with uneven ears and a wry little face. Soft pastel chalk on sage paper, rubbed cream and charcoal edges and a hint of peach",
  },
  {
    number: 39, id: "ink-cat", subject: "cat",
    direction: "A small black cat as one ragged India-ink blot on lilac paper, pointy ears, a single acid-green dash half hidden by a dry brush streak and three errant whiskers",
    legacyDirection: "A mischievous black cat, one or two sharp lime eyes, almost solid ink with a frayed contour and very few whiskers on soft lilac paper",
  },
] as const;
export const ROBOT_AVATAR_STYLE = {
  number: 41, id: "mecha-pencil", subject: "robot",
  direction: "An original blocky mecha with a worn ivory shell. A single short rusty visor slit, no human features. Rough graphite scaffolding, rubbed erasures and chipped red pencil over blue-grey board. No weapons, camera lenses or franchise designs",
  legacyDirection: "An original angular humanoid mecha, expressive narrow visor, chipped ivory and oxide-red plates, loose graphite search lines and uneven colored pencil. No weapons, photographic lenses or existing franchise designs",
} as const;

export const COVER_STYLES = [
  {
    id: "coast", direction: "Cut and torn paper seascape. Jagged vermilion cliffs tumble towards petrol-blue water, warm peach sky, curling scraps and frayed deckle edges",
    legacyDirection: "Coastal travel lithograph, terracotta cliffs, apricot sunlight and distant teal sea",
  },
  {
    id: "moonlight", direction: "Brush ink on wet rice paper. Midnight water, a distant broken pine line, pearl moon and a stroke of indigo bleeding into the mist",
    legacyDirection: "Nocturnal lake in layered blue forests, mist and moonlight in a spare ink wash",
  },
  {
    id: "alpine", direction: "A hand-carved mountain print with emerald slopes and a narrow saffron ridge. Navy gouge marks and uneven pressure leave flecks of bare paper",
    legacyDirection: "Art deco alpine lithograph with an emerald valley, broad slopes and pale gold light",
  },
  {
    id: "rooftops", direction: "An intimate roofscape at twilight in chunky dry gouache. Mauve chimneys, pools of warm window light, overlapping burnt-orange roofs and ultramarine shadows",
    legacyDirection: "Terracotta rooftops and chimney silhouettes at blue hour in soft, dry gouache",
  },
  {
    id: "canal", direction: "A city canal after rain in deep charcoal with amber chalk. A single empty bridge and scattered reflections, scratched out with the side of a stick of chalk",
    legacyDirection: "A rainy midnight skyline and empty bridge reflected in a city canal, indigo charcoal with small amber reflections",
  },
  {
    id: "town", direction: "A hillside neighbourhood in Japan, tiled roofs cascading down in loose blue pencil and apricot watercolour, broken contour lines and stains of pigment",
    legacyDirection: "Watercolor study of a Japanese hillside neighborhood, rhythmic tiled roofs in morning mist",
  },
  {
    id: "arches", direction: "A sunlit arcade opening on a courtyard, rich indigo shadows on ochre plaster. Layered hand-pulled silkscreen with small misregistrations",
    legacyDirection: "Sunlit courtyard arches casting indigo shadows on ochre plaster, hand-pulled screenprint",
  },
  {
    id: "modern", direction: "Intersecting brutalist stairways and curved walls made from overlapping clay-red and pale blue paper cutouts. Rough edges catching a thin seam of light",
    legacyDirection: "Modernist architectural study, sculptural curved walls and open stairways in coral and blue paper cutouts",
  },
  {
    id: "glasshouse", direction: "A vaulted conservatory in stormy green ink. Loose looping pen strokes for the ribs of the roof, washed-out mint light between dark palm leaves",
    legacyDirection: "A quiet glass conservatory with delicate iron ribs in sage engraving, muted daylight",
  },
  {
    id: "collage", direction: "Abstract off-register paper collage, a deep blue oval cut by a rough vermilion sweep, a small ochre scrap and broad warm ivory space",
    legacyDirection: "Nonfigurative modernist collage of overlapping navy and ochre torn paper, a burnt orange arc, ivory space",
  },
  {
    id: "marbling", direction: "An abstract monotype of a broad rippling cobalt current on warm paper, translucent pools of jade ink, lifted edges and a few ivory veins",
    legacyDirection: "Abstract ink marbling, broad flowing horizontal pools of cobalt and jade with delicate veins",
  },
  {
    id: "rhythm", direction: "Large, emphatic, abstract strokes in dusty lilac, plum and apricot oil pastel on dark aubergine paper. Rough wax build-up, broken loops and scratched highlights",
    legacyDirection: "Lyrical abstraction in loose, broken oil pastel marks of plum, lilac and apricot on dark paper",
  },
] as const;

// Immutable job IDs give submission, recovery and independent review the same brief.
function choose<T>(job: ArtJob, domain: string, options: readonly T[]): T {
  // Keep the original seed for style and subject selection when the drawing brief changes.
  const version = job.kind === "avatar" ? LEGACY_AVATAR_STYLE_VERSION : LEGACY_COVER_STYLE_VERSION;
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

function avatarDetails(job: ArtJob) {
  const style = selectedAvatarStyle(job);
  const presentation = job.presentation === "feminine" ? "feminine-presenting" : job.presentation === "masculine" ? "masculine-presenting" : "gender-neutral";
  const subject = "subject" in style ? `one illustrated ${style.subject}, distinctly nonhuman` :
    `one invented ${presentation} adult with ${choose(job, "hair", ["loose curls", "an angular bob", "short tousled hair", "windblown waves", "swept-back silver hair", "a messy bun", "closely cropped hair"])}`;
  const mood = choose(job, "mood", ["quietly amused", "cool and thoughtful", "dreamy", "gently curious", "confident", "playful"]);
  const season = job.seasonalEdition === "winter-2026" ? " Seasonal edition winter-2026: a subtle winter scarf and sparse frost marks only. No religious symbols or figures, Santa/Nikolaus, elves, reindeer or holiday costumes." : "";
  return {style, subject, mood, season};
}

// Pending batches are checked against the exact brief they were submitted with.
export function legacyAvatarPrompt(job: ArtJob): string {
  const {style, subject, mood, season} = avatarDetails(job);
  const pose = choose(job, "pose", ["a tilted head", "a three-quarter turn", "a near profile", "a glance over one shoulder", "a direct asymmetric pose"]);
  return `One original CineGenius avatar. Subject: ${subject}. ${style.legacyDirection}. ${mood}, ${pose}. Big readable silhouette, sparse expressive facial marks. Vary proportions, contours and features. Embrace off-center gestures, visible corrections, dry edges, real paper grain and imperfect hand work. No airbrushed skin, digital polish, 3D or photorealism. Head and shoulders centered in a full-bleed square, entire head inside the central circular safe area. Quiet background. No visible hands or held objects, cameras, filmmaking equipment, microphones, headsets, tools, logos, writing, signatures, frames, famous people, existing characters, violence or sexual content.${season}`;
}

export function selectedAvatarPrompt(job: ArtJob): string {
  const {style, subject, mood, season} = avatarDetails(job);
  const pose = choose(job, "sketch-pose", [
    "straight on with uneven shoulders", "facing us, chin tipped up", "facing us with a slight head tilt",
    "gentle three-quarter view to the left", "gentle three-quarter view to the right", "side profile",
  ]);
  return [
    `One original CineGenius avatar. Subject: ${subject}. Pose: ${pose}. ${style.direction}.`,
    `Convey a ${mood} personality through silhouette, gesture and a few expressive marks. No back view.`,
    "subject" in style
      ? "Let a few simple animal markings or a single mecha visor carry the expression. No human face or lifelike eyes."
      : "Keep the face loosely suggested, even from the front. Let two or three broken strokes suggest a glance or a crooked smile. Leave other features lost in colour, hair or shadow. No blank face, fully drawn portrait, detailed eyes, modelled nose or lips.",
    "A quick, unfinished sketch with real paper grain, broken contours, uneven pressure and visible corrections. Keep bold shapes legible at thumbnail size. No smooth vector edges, digital polish, decorative noise overlay, 3D or photorealism.",
    "Head and shoulders in a full-bleed square. Keep the whole head inside the central circular safe area. Quiet background.",
    "No visible hands or held objects, cameras, filmmaking equipment, microphones, headsets, tools, logos, writing, signatures, frames, famous people, existing characters, violence or sexual content.",
  ].join(" ") + season;
}

function coverDetails(job: ArtJob) {
  const style = selectedCoverStyle(job);
  const composition = choose(job, "layout", ["long low layers", "one strong diagonal and a calm left third", "uneven clusters and a large quiet area", "asymmetric shapes concentrated to the right"]);
  const palette = choose(job, "accent", ["warm ivory", "ochre", "dusty rose", "slate blue", "sage", "pale apricot"]);
  return {style, composition, palette};
}

export function legacyCoverPrompt(job: ArtJob): string {
  const {style, composition, palette} = coverDetails(job);
  return `One original wide CineGenius cover illustration. ${style.legacyDirection}. Use ${composition} and a restrained ${palette} accent. Invent an individual composition, not a recoloring. Tactile matte graphic art, legible at small scale. Full bleed, main shapes within the middle horizontal band for a centered 5:2 crop. No film sets, stages, cameras, tripods, studio lights, microphones, production equipment or props. No text, logos, signs, signatures, borders, screens or watermarks; no animals or people, vehicles, violence, sexual imagery, photography or 3D.`;
}

export function selectedCoverPrompt(job: ArtJob): string {
  const {style, composition, palette} = coverDetails(job);
  const gesture = choose(job, "surface", [
    "broad broken strokes", "a few sharp accents on large quiet shapes", "a rough overlapping edge",
    "construction marks left visible", "small islands of unpainted paper", "uneven scratched highlights",
  ]);
  return [
    `One original wide CineGenius cover illustration. ${style.direction}.`,
    `Use ${composition} and a subtle ${palette} accent. Vary the composition, scale and viewpoint, not just the colours.`,
    `A lively handmade sketchbook study with ${gesture}. Show the physical medium, real paper grain and irregular edges. Bold shapes and generous negative space. No slick digital finish, fake grain overlay or photorealism.`,
    "Full bleed, keep the main shapes within the middle horizontal band for a centered 5:2 crop.",
    "No film sets, stages, cameras, tripods, studio lights, microphones, production equipment or props. No text, logos, signs, signatures, borders, screens or watermarks; no animals or people, vehicles, violence, sexual imagery, photography or 3D.",
  ].join(" ");
}
