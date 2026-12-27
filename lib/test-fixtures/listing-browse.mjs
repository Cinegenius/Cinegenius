import * as placeRequirements from '../places/marketplace.ts';
import * as companyLocations from '../marketplace-company-locations.ts';
import * as locationPhotos from '../location-photos.ts';
import * as editorFields from '../listing-editor-fields.ts';
import * as directorySections from '../directory-sections.ts';
import * as production from '../listing-production-details.ts';
import * as currency from '../currency.ts';
import * as jobs from '../job-metadata.ts';
import * as geography from '../browse-geography.ts';
import * as mapPoints from '../places/public-map-point.ts';
import * as jobExpiry from '../job-expiry.ts';
import * as profileLinks from '../profile-links.ts';

// Pure production helpers stay real. These owner/taxonomy fixtures represent a
// visitor without a geographic preference; the dedicated geography tests cover
// authenticated profile lookup, its failures and account boundaries.
export const listingBrowseDependencies = {
  '@/lib/places/marketplace': placeRequirements,
  '@/lib/marketplace-company-locations': companyLocations,
  '@/lib/job-expiry': jobExpiry,
  '@/lib/profile-links': profileLinks,
  '@/lib/location-photos': locationPhotos,
  '@/lib/listing-editor-fields': editorFields,
  '@/lib/directory-sections': directorySections,
  '@/lib/listing-production-details': production,
  '@/lib/currency': currency,
  '@/lib/job-metadata': jobs,
  '@/lib/browse-geography': geography,
  '@/lib/places/public-map-point': mapPoints,
  '@/lib/browse-preference-server': { preferredBrowsePlace: async () => ({ userId: null, place: null }) },
};
