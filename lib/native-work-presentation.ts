import {nativeWorkBrowserContainer} from './native-work-browser-container';
export const WORK_TOOL_IDS=['moodboard','plans','shotmaker','continuity'] as const;
export type WorkToolID=typeof WORK_TOOL_IDS[number];
export type WorkPresentation=Readonly<{version:1;surface:'tools';tool:WorkToolID|null}>;
export function readWorkPresentation(value:unknown):WorkPresentation|null{
 if(!value||typeof value!=='object'||Array.isArray(value))return null;
 const row=value as Record<string,unknown>;
 if(Object.keys(row).length!==3||!['version','surface','tool'].every(k=>Object.hasOwn(row,k))||row.version!==1||row.surface!=='tools'||row.tool!==null&&!WORK_TOOL_IDS.includes(row.tool as WorkToolID))return null;
 return value as WorkPresentation;
}
export function nativeWorkPresentation():WorkPresentation|null{
 if(typeof window==='undefined'||!nativeWorkBrowserContainer())return null;
 return readWorkPresentation((window as unknown as {__cgNativeWorkPresentation?:unknown}).__cgNativeWorkPresentation);
}
