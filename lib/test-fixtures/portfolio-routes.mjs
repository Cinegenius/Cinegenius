import * as profileImages from "../profile-image-sources.ts";
import * as videos from "../company-video.ts";
import * as links from "../profile-links.ts";
import * as reels from "../profile-reels.ts";
import * as locations from "../profile-locations-server.ts";
import * as career from "../career-stage.ts";

// These older route fixtures use strict module registries. Exercise the real
// parsers, and fail on any unexpected access to the protected storage ledger.
export const portfolioDependencies = {
  "@/lib/profile-image-sources": profileImages,
  "@/lib/company-video": videos,
  "@/lib/profile-reels": reels,
  "@/lib/company-video-server": {
    canPersistCompanyVideos() { throw Error("Unexpected company video write"); },
    canPersistProfileVideos() { throw Error("Unexpected profile video write"); },
  },
};
export const profileRouteDependencies = {
  ...portfolioDependencies,
  "@/lib/profile-links": links,
  "@/lib/profile-locations-server": locations,
  "@/lib/career-stage": career,
};
