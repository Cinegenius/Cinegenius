import {appUuid,validateAppContent,type AppContent} from './app-catalog';
import {mergeFormDraft} from './form-draft';

type AppDraft = {id:string;revision:number;content:AppContent};
/** Preserve explicit union choices and changing platform keys, then validate the complete app. */
export function mergeAppCatalogDraft(defaults:AppDraft,saved:Record<string,unknown>):AppDraft {
 const merged=mergeFormDraft(defaults,saved);
 const content=saved.content;
 if(!content||typeof content!=='object'||Array.isArray(content))throw new Error('invalid');
 const source=content as Record<string,unknown>;
 const parsed=validateAppContent({...merged.content,profileLinks:source.profileLinks,links:source.links??merged.content.links,profileAssociation:source.profileAssociation??null});
 if(!parsed.content||!appUuid(merged.id)||!Number.isSafeInteger(merged.revision)||merged.revision<0)throw new Error('invalid');
 return {id:merged.id,revision:merged.revision,content:parsed.content};
}
