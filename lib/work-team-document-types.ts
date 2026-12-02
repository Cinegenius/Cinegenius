import {TEAM_FILE_MAX_BYTES} from './work-team-files';

/** Opt-in portable originals, never generic JSON/ZIP or local account archives. */
export const TEAM_DOCUMENT_FORMATS = [
 {kind:'floorplan',formatVersion:1,extension:'cgplan',mime:'application/vnd.cinegenius.floorplan+json',maxBytes:TEAM_FILE_MAX_BYTES},
 {kind:'shotmaker',formatVersion:1,extension:'cgshot',mime:'application/vnd.cinegenius.shotmaker+json',maxBytes:TEAM_FILE_MAX_BYTES},
] as const;
export type TeamDocumentKind = typeof TEAM_DOCUMENT_FORMATS[number]['kind'];
export function teamDocumentFormat(name:string,mime?:string) {
 const extension=name.split('.').at(-1)?.toLowerCase();
 return TEAM_DOCUMENT_FORMATS.find(format=>format.extension===extension&&(mime===undefined||format.mime===mime));
}
export function teamDocumentMime(mime:unknown) {return TEAM_DOCUMENT_FORMATS.some(format=>format.mime===mime);}
