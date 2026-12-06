import {createHash} from 'node:crypto';
import originalBytes from './work-team-document-photometry-data.json' with {type:'json'};

export const TEAM_PHOTOMETRY_FEATURE='lighting-photometry-v1';
// Exact native32 index and profile bytes, not a hash of reserialized numbers.
export const TEAM_PHOTOMETRY_INDEX_SHA256='e9f8f8cacfd039da656b2d1b0fc3308c3bbceba7d65ed097621c765d6d7bd780';
type Row=Record<string,unknown>;
type Originals={indexUTF8:string;profilesUTF8:readonly string[]};
const sha=(text:string)=>createHash('sha256').update(text,'utf8').digest('hex');
const invalid=():never=>{throw new Error('photometry_registry_invalid');};

/** Static, pinned resources only. Never resolve a client URL or file name. */
export function createTeamPhotometryRegistry(originals:Originals) {
 if(sha(originals.indexUTF8)!==TEAM_PHOTOMETRY_INDEX_SHA256)invalid();
 const index=JSON.parse(originals.indexUTF8) as {profiles:{id:string;file:string;sha256:string}[]};
 if(index.profiles.length!==587||originals.profilesUTF8.length!==index.profiles.length)invalid();
 const profiles=new Map<string,{sha256:string;fixtureID:string;configuration:Row}>();
 for(const [i,entry] of index.profiles.entries()){
  const bytes=originals.profilesUTF8[i];
  if(sha(bytes)!==entry.sha256||entry.file!==entry.id+'.json'||profiles.has(entry.id))invalid();
  const profile=JSON.parse(bytes) as {id:string;fixtureID:string;configuration:Row};
  if(profile.id!==entry.id)invalid();
  profiles.set(entry.id,{sha256:entry.sha256,fixtureID:profile.fixtureID,configuration:profile.configuration});
 }
 return Object.freeze({matches(lamp:Row):boolean {
  const reference=lamp.photometry as Row;
  const profile=profiles.get(String(reference.profileID));
  if(!profile||reference.profileSHA256!==profile.sha256)return false;
  const c=profile.configuration;
  return lamp.fixtureID===profile.fixtureID
   && ['technology','form','modifier','modifierID','kelvin','beamDegrees'].every(key=>lamp[key]===c[key])
   && (c.sourceWatts===undefined||lamp.sourceWatts===c.sourceWatts);
 }});
}

// The original UTF-8 strings are bundled statically by Next. All records are
// verified once before capability discovery or an upload can use the registry.
export const teamPhotometryRegistry=createTeamPhotometryRegistry(originalBytes);
