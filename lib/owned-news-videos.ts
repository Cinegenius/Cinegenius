/** Deliberately public CineGenius films, approved for these own news entries only.
 * This is not a member-upload path or a permission change for protected media.
 * Hiding an article does not revoke previously published static film bytes.
 */
const PUBLISHER = "1ee54b7e-58d8-4b7a-bc8d-598059034fdf";

export type OwnedNewsVideoData = {
  src: string;
  duration: number;
  music: { title: string; artist: string; source: string };
  destinations: readonly { href: string; label: "locations" | "marketplace" | "news" | "organizations" | "schools" }[];
  photo?: { creator: string; title: string; source: string; license: string; changes: string };
};

export const ownedVideoCredits = {
  format: "MP4",
  musicLicense: "Mixkit Stock Music Free License",
  photoLicense: "CC BY-SA 4.0",
};

const videos: Record<string, OwnedNewsVideoData> = {
  "3af449b7-8c0c-5625-b5cf-82414704f96b": {
    src: "/editorial-videos/locations-27d74b93.mp4",
    duration: 27,
    music: { title: "Close Up", artist: "Michael Ramir C.", source: "https://mixkit.co/free-stock-music/corporate-music/" },
    destinations: [{ href: "/locations", label: "locations" }],
  },
  "eaa21d8b-2cfb-5a07-9b1e-3f5e8ea2bc0a": {
    src: "/editorial-videos/marketplace-1f56edca.mp4",
    duration: 20,
    music: { title: "Cat Walk", artist: "Arulo", source: "https://mixkit.co/free-stock-music/tag/technology/" },
    destinations: [{ href: "/props", label: "marketplace" }],
  },
  "cfa12df1-2533-5345-9943-1975e6d5285e": {
    src: "/editorial-videos/discover-e60f2521.mp4",
    duration: 34,
    music: { title: "Cat Walk", artist: "Arulo", source: "https://mixkit.co/free-stock-music/tag/technology/" },
    destinations: [{ href: "/news", label: "news" }, { href: "/organizations", label: "organizations" }, { href: "/schools", label: "schools" }],
    photo: {
      creator: "Harald Krichel / WikiPortraits",
      title: "Wim Wenders at the 2026 Berlin International Film Festival-60630.jpg",
      source: "https://commons.wikimedia.org/wiki/File:Wim_Wenders_at_the_2026_Berlin_International_Film_Festival-60630.jpg",
      license: "https://creativecommons.org/licenses/by-sa/4.0/",
      changes: "WebP conversion, resizing, blurred/darkened background, text and graphic layout. Photo-derived material retains CC BY-SA 4.0. Archival illustration; no endorsement or partnership implied.",
    },
  },
};

export function ownedNewsVideo(organizationId: string, entryId: string) {
  if (organizationId !== PUBLISHER || !Object.hasOwn(videos, entryId)) return null;
  return videos[entryId];
}
