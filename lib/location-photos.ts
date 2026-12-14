import {protectedMediaKey} from './protected-media';
export type LocationPhoto = {reference:string;locked:boolean};
export type LocationPhotoRequest = {id:string;name:string|null;context:string;status:'pending'|'approved'|'rejected'|'revoked'|'expired';revision:number;createdAt:string};
export type LocationPhotoState = {photos:LocationPhoto[];editor:boolean;requests:LocationPhotoRequest[];hasPrivate:boolean};
export function privateLocationPhotos(metadata:unknown):string[]{
 const value=metadata&&typeof metadata==='object'&&!Array.isArray(metadata)?(metadata as Record<string,unknown>).private_photos:undefined;
 return Array.isArray(value)?[...new Set(value.filter((x):x is string=>typeof x==='string'))]:[];
}
export function privatePhotoSelection(value:unknown,images:string[]):string[]|null{
 if(!Array.isArray(value)||value.length>30||value.some(x=>typeof x!=='string'||!protectedMediaKey(x)||x.includes('?')||!images.slice(1).includes(x)))return null;
 return [...new Set(value as string[])].sort();
}
/** A replacement keeps its privacy choice; reordering preserves identity. The main photo is public. */
export function reconcilePhotoChoices(before:string[],after:string[],selected:string[]):string[]{
 const removed=before.filter(x=>!after.includes(x)),added=after.filter(x=>!before.includes(x));
 const result=new Set(selected.filter(x=>after.includes(x)));
 if(before.length===after.length&&removed.length===1&&added.length===1&&selected.includes(removed[0]))result.add(added[0]);
 result.delete(after[0]);return [...result];
}
export function publicLocationPhotos(id:string,main:string,extra:string[],metadata:unknown):LocationPhoto[]{
 const protectedRefs=new Set(privateLocationPhotos(metadata));
 return [main,...extra].map((reference,index)=>({reference:protectedRefs.has(reference)?`/api/locations/${id}/photos/preview?photo=${index+1}`:reference,locked:protectedRefs.has(reference)})).filter(x=>!!x.reference);
}
