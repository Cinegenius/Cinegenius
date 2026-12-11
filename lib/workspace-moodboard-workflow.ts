import {validateWorkspaceMoodboard,type WorkspaceMoodboard,type WorkspaceMoodboardCard} from './browser-workspace-moodboard';
import {spatialBoard} from './workspace-moodboard-layout';

export const MOODBOARD_MEDIA_TYPES=['video/mp4','video/webm','audio/mpeg','audio/wav'] as const;
export const moodboardMediaKind=(mime:string)=>mime.startsWith('image/')?'image':MOODBOARD_MEDIA_TYPES.includes(mime as typeof MOODBOARD_MEDIA_TYPES[number])?mime.startsWith('video/')?'video':'audio':null;
export function workflowBoard(board:WorkspaceMoodboard):WorkspaceMoodboard{return {...spatialBoard(board),version:board.version>=4?board.version:4};}
/** A detached subset, keeping IDs and only connectors with both endpoints present.
 * Callers must verify the full saved revision before exporting this projection. */
export function projectMoodboard(board:WorkspaceMoodboard,ids?:string[]):WorkspaceMoodboard{
 const checked=validateWorkspaceMoodboard(board);if(!ids)return checked;
 const selected=new Set(ids.map(id=>id.toLowerCase()));const cards=checked.cards.filter(c=>c.kind==='connector'?selected.has(c.from.toLowerCase())&&selected.has(c.to.toLowerCase()):selected.has(c.id.toLowerCase()));
 return validateWorkspaceMoodboard({...checked,cards,...(checked.groups?{groups:checked.groups.filter(g=>cards.some(c=>c.groupId?.toLowerCase()===g.id.toLowerCase()))}:{})});
}
export function boardMediaAssetIds(board:WorkspaceMoodboard){return [...new Set(validateWorkspaceMoodboard(board).cards.filter((c):c is Extract<WorkspaceMoodboardCard,{kind:'video'|'audio'}>=>c.kind==='video'||c.kind==='audio').map(c=>c.assetId.toLowerCase()))].sort();}
export function clipSeconds(value:number){const whole=Math.floor(value);return `${Math.floor(whole/60)}:${String(whole%60).padStart(2,'0')}`;}
