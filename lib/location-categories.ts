import { MEDICAL_LOCATION_CATEGORIES } from "./medical-offer-catalog";
/** Shared stable location values; no reclassification of existing offers. */
export const LOCATION_CATEGORIES = [
  {
    "value": "Wohnen",
    "messageKey": "locLiving"
  },
  {
    "value": "Villa",
    "messageKey": "locVilla"
  },
  {
    "value": "Büro",
    "messageKey": "locOffice"
  },
  {
    "value": "Industrie",
    "messageKey": "locIndustry"
  },
  {
    "value": "Natur",
    "messageKey": "locNature"
  },
  {
    "value": "Gastronomie",
    "messageKey": "locGastronomy"
  },
  {
    "value": "Studio",
    "messageKey": "locFilmStudio"
  },
  {
    "value": "Fotostudio",
    "messageKey": "locPhotoStudio"
  },
  {
    "value": "Speziallocation",
    "messageKey": "locSpecial"
  },
  {
    "value": "Hotel",
    "messageKey": "locationTypes.hotel"
  },
  {
    "value": "Historisch",
    "messageKey": "locationTypes.historic"
  },
  {
    "value": "Kultur",
    "messageKey": "locationTypes.culture"
  },
  {
    "value": "Bildung",
    "messageKey": "locationTypes.education"
  },
  {
    "value": "Medizin",
    "messageKey": "locationTypes.medical"
  },
  {
    "value": "Sport",
    "messageKey": "locationTypes.sports"
  },
  {
    "value": "Handel",
    "messageKey": "locationTypes.retail"
  },
  {
    "value": "Verkehr",
    "messageKey": "locationTypes.transport"
  },
  {
    "value": "Landwirtschaft",
    "messageKey": "locationTypes.farm"
  },
  {
    "value": "Strand",
    "messageKey": "locationTypes.water"
  },
  {
    "value": "Wald",
    "messageKey": "locationTypes.forest"
  },
  {
    "value": "Gebirge",
    "messageKey": "locationTypes.mountain"
  },
  {
    "value": "Wüste",
    "messageKey": "locationTypes.desert"
  },
  {
    "value": "Dachterrasse",
    "messageKey": "locationTypes.rooftop"
  },
  {
    "value": "Leerstand",
    "messageKey": "locationTypes.vacant"
  },
  ...MEDICAL_LOCATION_CATEGORIES,
] as const;

export const ADDITIONAL_LOCATION_CATEGORIES = LOCATION_CATEGORIES.slice(9);
