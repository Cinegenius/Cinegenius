import 'server-only';
import {auth} from '@clerk/nextjs/server';
import {canEditListing} from './listing-access';
import {publicListingIds} from './profile-privacy-server';

export type ListingPresentationMode = {preview:boolean;viewerId:string|null};
export type ListingPresentationParams = {params:Promise<{slug:string}>;searchParams?:Promise<{preview?:string|string[]}>};
/** Normal links always represent the public view, including for their owner. */
export async function listingPresentationMode(searchParams:ListingPresentationParams['searchParams']):Promise<ListingPresentationMode>{
 const preview=(await searchParams)?.preview==='true';
 return{preview,viewerId:preview?(await auth()).userId:null};
}
export async function canReadListingPresentation(row:{id:string;user_id:string|null;company_id:string|null},mode:ListingPresentationMode){
 if(mode.preview)return !!mode.viewerId&&await canEditListing(mode.viewerId,row);
 return(await publicListingIds([row.id])).has(row.id);
}
