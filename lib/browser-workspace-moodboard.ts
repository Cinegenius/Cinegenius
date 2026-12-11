import {parseTeamDocumentJSON} from './work-team-document-json';
import {WORKSPACE_MOODBOARD_SHAPES, type WorkspaceMoodboardShapeName, type WorkspaceMoodboardShapeStyle} from './workspace-moodboard-shapes';
export {WORKSPACE_MOODBOARD_SHAPES} from './workspace-moodboard-shapes';
export type {WorkspaceMoodboardShapeName, WorkspaceMoodboardShapeStyle} from './workspace-moodboard-shapes';

/** Browser project content. Membership, revision and media authority are checked
 * separately by the current project API; importing a board grants no rights. */
export const WORKSPACE_MOODBOARD_CATEGORIES = ['look', 'light', 'camera', 'art', 'mood'] as const;
export type WorkspaceMoodboardCategory = typeof WORKSPACE_MOODBOARD_CATEGORIES[number];
/** Attribution records provenance only. It never asserts a licence or access. */
export type WorkspaceMoodboardSource = {label: string; url: string};
export type WorkspaceBoardPlacement = {x:number;y:number;width:number;height:number;rotation:number;locked:boolean;layer:number};
export type WorkspaceBoardFilm = {framing:string;angle:string;movement:string;lens:string;lighting:string};
export type WorkspaceMoodboardGroup = {id: string; title: string; present?:boolean; placement?:WorkspaceBoardPlacement};
export type WorkspaceBoardAnnotation = {id:string;kind:'arrow'|'circle';x:number;y:number;x2:number;y2:number;color:string};
export type WorkspaceBoardFeedback = {id:string;text:string;resolved:boolean};
export type WorkspaceMoodboardCardBase = {
  id: string; span: 1 | 2; placement?:WorkspaceBoardPlacement; favorite?:boolean; film?:WorkspaceBoardFilm; purpose?:string; feedback?:WorkspaceBoardFeedback[];
  bundleId?: string; groupId?: string; category?: WorkspaceMoodboardCategory; source?: WorkspaceMoodboardSource;
};
export type WorkspaceMoodboardNote = WorkspaceMoodboardCardBase & {
  kind: 'note'; text: string; tone: 'plain' | 'accent';
};
export type WorkspaceMoodboardImage = WorkspaceMoodboardCardBase & {
  annotations?:WorkspaceBoardAnnotation[]; kind: 'image'; assetId: string; alt: string; caption: string; crop?:{x:number;y:number;fit:'cover'|'contain';aspect:'free'|'16:9'|'9:16'|'4:3'|'2.39:1'};
};
export type WorkspaceMoodboardLink = WorkspaceMoodboardCardBase & {
  kind: 'link'; url: string; title: string; description: string;
};
export type WorkspaceMoodboardColor = WorkspaceMoodboardCardBase & {
  kind: 'color'; value: string; label: string; description: string;
};
export type WorkspaceMoodboardShape = WorkspaceMoodboardCardBase & {kind:'shape';shape:WorkspaceMoodboardShapeName;color:string;text:string;style?:WorkspaceMoodboardShapeStyle};
export type WorkspaceMoodboardDrawingPoint = {x:number;y:number;pressure:number};
export type WorkspaceMoodboardDrawingStroke = {points:WorkspaceMoodboardDrawingPoint[];color:string;width:number;opacity:number};
export type WorkspaceMoodboardDrawing = WorkspaceMoodboardCardBase & {kind:'drawing';strokes:WorkspaceMoodboardDrawingStroke[]};
export type WorkspaceMoodboardConnector = WorkspaceMoodboardCardBase & {kind:'connector';from:string;to:string;label:string};
export type WorkspaceMoodboardReference = WorkspaceMoodboardCardBase & {kind:'reference';referenceId:string;note:string};
export type WorkspaceMoodboardMedia = WorkspaceMoodboardCardBase & ({kind:'video'}|{kind:'audio'}) & {assetId:string;caption:string;start:number;end:number|null};
export type WorkspaceMoodboardCard = WorkspaceMoodboardDrawing | WorkspaceMoodboardMedia | WorkspaceMoodboardShape | WorkspaceMoodboardConnector | WorkspaceMoodboardReference | WorkspaceMoodboardNote | WorkspaceMoodboardImage | WorkspaceMoodboardLink | WorkspaceMoodboardColor;
export type WorkspaceMoodboard = {
  format: 'cinegenius.workspace.moodboard'; version: 1 | 2 | 3 | 4 | 5; id: string;
  title: string; description: string; cards: WorkspaceMoodboardCard[];
  /** Required in v2; forbidden in v1. Never added while reading old bytes. */
  groups?: WorkspaceMoodboardGroup[];
};
export type WorkspaceMoodboardCardInput =
  | Omit<WorkspaceMoodboardNote, 'id' | 'span'> & {span?: 1 | 2}
  | Omit<WorkspaceMoodboardImage, 'id' | 'span'> & {span?: 1 | 2}
  | Omit<WorkspaceMoodboardLink, 'id' | 'span'> & {span?: 1 | 2};
export type WorkspaceMoodboardCardV2Input = Omit<WorkspaceMoodboardMedia,'id'|'span'> & {span?:1|2} | WorkspaceMoodboardCardInput
  | Omit<WorkspaceMoodboardColor, 'id' | 'span'> & {span?: 1 | 2}
  | Omit<WorkspaceMoodboardDrawing, 'id' | 'span'> & {span?: 1 | 2}
  | Omit<WorkspaceMoodboardShape, 'id' | 'span'> & {span?: 1 | 2}
  | Omit<WorkspaceMoodboardConnector, 'id' | 'span'> & {span?: 1 | 2}
  | Omit<WorkspaceMoodboardReference, 'id' | 'span'> & {span?: 1 | 2};
export const WORKSPACE_MOODBOARD_LIMIT = 1024 * 1024;
export const WORKSPACE_MOODBOARD_CARD_LIMIT = 200;
export const WORKSPACE_MOODBOARD_GROUP_LIMIT = 32;
export const WORKSPACE_MOODBOARD_DRAWING_STROKE_LIMIT = 64;
export const WORKSPACE_MOODBOARD_DRAWING_POINT_LIMIT = 512;
export class WorkspaceMoodboardError extends Error {
  readonly reason: 'invalid' | 'bounds' | 'limit' | 'missing';
  constructor(reason: WorkspaceMoodboardError['reason']) {super(reason); this.reason = reason;}
}

const segments = new Intl.Segmenter(undefined, {granularity: 'grapheme'});
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function fail(reason: WorkspaceMoodboardError['reason'] = 'invalid'): never {throw new WorkspaceMoodboardError(reason);}
function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return fail();
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) return fail();
  for (const key of Reflect.ownKeys(value)) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key)!;
    if (typeof key !== 'string' || !descriptor.enumerable || !('value' in descriptor)) return fail();
  }
  return value as Record<string, unknown>;
}
function keys(value: Record<string, unknown>, expected: readonly string[]): void {
  const actual = Reflect.ownKeys(value);
  if (actual.length !== expected.length || actual.some(key => typeof key !== 'string' || !expected.includes(key))) fail();
  if (actual.some(key => !Object.getOwnPropertyDescriptor(value, key)?.enumerable || !('value' in Object.getOwnPropertyDescriptor(value, key)!))) fail();
}
function jsonArray(value: unknown, maximum: number): unknown[] {
  if (!Array.isArray(value) || value.length > maximum) return fail('limit');
  if (Object.getPrototypeOf(value) !== Array.prototype || Reflect.ownKeys(value).length !== value.length + 1 || Object.keys(value).some((key, index) => key !== String(index)) || Object.keys(value).length !== value.length || Object.keys(value).some(key => !('value' in Object.getOwnPropertyDescriptor(value, key)!))) return fail();
  return value;
}
function uuid(value: unknown): string {
  if (typeof value !== 'string' || !uuidPattern.test(value)) return fail();
  return value;
}
function text(value: unknown, max: number, required = false, multiline = false): string {
  if (typeof value !== 'string' || value.length > max * 32 || (required && !value.trim())) return fail('bounds');
  if (/[\uD800-\uDFFF]/u.test(value) || /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/u.test(value) || (!multiline && /[\t\n\r\u2028\u2029]/u.test(value))) return fail('bounds');
  let count = 0;
  for (const part of segments.segment(value)) {void part; if (++count > max) return fail('bounds');}
  return value;
}
/** External links are never fetched or rendered as HTML. Credentials, relative
 * paths, protocol handlers and hidden whitespace are not accepted as links. */
function link(value: unknown): string {
  const raw = text(value, 2048, true);
  if (raw !== raw.trim() || /\s|\\/u.test(raw) || !/^https?:\/\//i.test(raw)) return fail('bounds');
  let parsed: URL;
  try {parsed = new URL(raw);} catch {return fail('bounds');}
  if (!['http:', 'https:'].includes(parsed.protocol) || !parsed.hostname || parsed.username || parsed.password) return fail('bounds');
  return raw;
}
function card(value: unknown, version: 1 | 2 | 3 | 4 | 5, groups: ReadonlySet<string>): WorkspaceMoodboardCard {
  const row = record(value);
  const common = ['id', 'span', 'kind'];
  if (version >= 2) {
    for (const field of ['groupId', 'category', 'source']) if (Object.hasOwn(row, field)) common.push(field);
    if (Object.hasOwn(row, 'groupId') && !groups.has(uuid(row.groupId).toLowerCase())) return fail('missing');
    if (Object.hasOwn(row, 'category') && !WORKSPACE_MOODBOARD_CATEGORIES.includes(row.category as WorkspaceMoodboardCategory)) return fail();
    if (Object.hasOwn(row, 'source')) {
      const source = record(row.source); keys(source, ['label', 'url']);
      text(source.label, 300); text(source.url, 2048);
      if (source.url !== '') link(source.url);
      if (!(source.label as string).trim() && source.url === '') return fail('bounds');
    }
  }
  if(version>=3){
    if(Object.hasOwn(row,'placement')){common.push('placement');placement(row.placement);}
    if(Object.hasOwn(row,'favorite')){common.push('favorite');if(typeof row.favorite!=='boolean')fail();}
    if(Object.hasOwn(row,'film')){common.push('film');const f=record(row.film);keys(f,['framing','angle','movement','lens','lighting']);for(const v of Object.values(f))text(v,300);}
    if(row.kind==='image'&&Object.hasOwn(row,'crop')){common.push('crop');const c=record(row.crop);keys(c,['x','y','fit','aspect']);if(!['cover','contain'].includes(String(c.fit))||!['free','16:9','9:16','4:3','2.39:1'].includes(String(c.aspect)))fail();finite(c.x,0,100);finite(c.y,0,100);}
  }
  if(version>=4){
    if(Object.hasOwn(row,'purpose')){common.push('purpose');text(row.purpose,2000,false,true);}
    if(Object.hasOwn(row,'feedback')){common.push('feedback');const ids=new Set<string>();for(const item of jsonArray(row.feedback,32)){const f=record(item);keys(f,['id','text','resolved']);const id=uuid(f.id).toLowerCase();if(ids.has(id)||typeof f.resolved!=='boolean')fail();ids.add(id);text(f.text,2000,true,true);}}
    if(row.kind==='image'&&Object.hasOwn(row,'annotations')){common.push('annotations');const ids=new Set<string>();for(const item of jsonArray(row.annotations,64)){const a=record(item);keys(a,['id','kind','x','y','x2','y2','color']);const id=uuid(a.id).toLowerCase();if(ids.has(id)||!['arrow','circle'].includes(String(a.kind))||typeof a.color!=='string'||!/^#[0-9a-f]{6}$/i.test(a.color))fail();ids.add(id);for(const k of ['x','y','x2','y2'])finite(a[k],0,100);}}
  }
  if(version>=5&&Object.hasOwn(row,'bundleId')){common.push('bundleId');uuid(row.bundleId);}
  if((row.kind==='video'||row.kind==='audio')&&version>=4){keys(row,[...common,'assetId','caption','start','end']);uuid(row.assetId);text(row.caption,2000,false,true);finite(row.start,0,86400);if(row.end!==null){finite(row.end,0,86400);if(Number(row.end)<=Number(row.start))fail('bounds');}}
  else if(row.kind==='shape'&&version>=3){
    if(version>=5&&Object.hasOwn(row,'style')){
      common.push('style');const style=record(row.style);keys(style,['fill','stroke','strokeWidth','opacity']);
      if((style.fill!=='solid'&&style.fill!=='none')||typeof style.stroke!=='string'||!/^#[0-9a-f]{6}$/i.test(style.stroke))fail();
      finite(style.strokeWidth,0,40);finite(style.opacity,0,1);
    }
    keys(row,[...common,'shape','color','text']);
    const shapes:readonly string[]=version>=5?WORKSPACE_MOODBOARD_SHAPES:['rectangle','ellipse'];
    if(typeof row.shape!=='string'||!shapes.includes(row.shape)||typeof row.color!=='string'||!/^#[0-9a-f]{6}$/i.test(row.color))fail();text(row.text,2000,false,true);
  }
  else if(row.kind==='drawing'&&version>=5){
    keys(row,[...common,'strokes']);
    for(const item of jsonArray(row.strokes,WORKSPACE_MOODBOARD_DRAWING_STROKE_LIMIT)){
      const stroke=record(item);keys(stroke,['points','color','width','opacity']);
      if(typeof stroke.color!=='string'||!/^#[0-9a-f]{6}$/i.test(stroke.color))fail();
      finite(stroke.width,0,40);finite(stroke.opacity,0,1);
      const points=jsonArray(stroke.points,WORKSPACE_MOODBOARD_DRAWING_POINT_LIMIT);if(!points.length)fail('bounds');
      for(const item of points){const point=record(item);keys(point,['x','y','pressure']);finite(point.x,0,1);finite(point.y,0,1);finite(point.pressure,0,1);}
    }
  }
  else if(row.kind==='connector'&&version>=3){keys(row,[...common,'from','to','label']);uuid(row.from);uuid(row.to);if(row.from===row.to)fail();text(row.label,200);}
  else if(row.kind==='reference'&&version>=3){keys(row,[...common,'referenceId','note']);uuid(row.referenceId);text(row.note,2000,false,true);}
  else if (row.kind === 'note') {
    keys(row, [...common, 'text', 'tone']);
    if (row.tone !== 'plain' && row.tone !== 'accent') return fail();
    text(row.text, 10_000, false, true);
  } else if (row.kind === 'image') {
    keys(row, [...common, 'assetId', 'alt', 'caption']);
    uuid(row.assetId); text(row.alt, 300); text(row.caption, 2000, false, true);
  } else if (row.kind === 'link') {
    keys(row, [...common, 'url', 'title', 'description']);
    link(row.url); text(row.title, 200); text(row.description, 2000, false, true);
  } else if (row.kind === 'color' && version >= 2) {
    keys(row, [...common, 'value', 'label', 'description']);
    if (typeof row.value !== 'string' || !/^#[0-9a-f]{6}$/i.test(row.value)) return fail('bounds');
    text(row.label, 100); text(row.description, 2000, false, true);
  } else return fail();
  uuid(row.id);
  if (row.span !== 1 && row.span !== 2) return fail('bounds');
  return row as WorkspaceMoodboardCard;
}

/** Returns a detached, validated content snapshot. No mutation retains caller
 * references, and all output is ordinary JSON without executable properties. */
function finite(value:unknown,min:number,max:number){if(typeof value!=='number'||!Number.isFinite(value)||value<min||value>max)fail('bounds');}
function placement(value:unknown){const p=record(value);keys(p,['x','y','width','height','rotation','locked','layer']);finite(p.x,-20000,20000);finite(p.y,-20000,20000);finite(p.width,80,6000);finite(p.height,60,6000);finite(p.rotation,-360,360);finite(p.layer,-10000,10000);if(typeof p.locked!=='boolean')fail();}
export function validateWorkspaceMoodboard(value: unknown): WorkspaceMoodboard {
  const row = record(value);
  if (row.format !== 'cinegenius.workspace.moodboard' || (row.version !== 1 && row.version !== 2 && row.version !== 3 && row.version !== 4 && row.version !== 5)) return fail();
  keys(row, ['format', 'version', 'id', 'title', 'description', 'cards', ...(Number(row.version) >= 2 ? ['groups'] : [])]);
  uuid(row.id); text(row.title, 100, true); text(row.description, 2000, false, true);
  const groups = new Set<string>();
  if (Number(row.version) >= 2) for (const item of jsonArray(row.groups, WORKSPACE_MOODBOARD_GROUP_LIMIT)) {
    const group = record(item); keys(group, ['id', 'title',...(Number(row.version)>=4&&Object.hasOwn(group,'present')?['present']:[]),...(Number(row.version)>=3&&Object.hasOwn(group,'placement')?['placement']:[])]);if(Object.hasOwn(group,'placement'))placement(group.placement);if(Object.hasOwn(group,'present')&&typeof group.present!=='boolean')fail();
    const key = uuid(group.id).toLowerCase(); text(group.title, 100, true);
    if (groups.has(key)) return fail(); groups.add(key);
  }
  const ids = new Set<string>();
  for (const item of jsonArray(row.cards, WORKSPACE_MOODBOARD_CARD_LIMIT)) {
    const checked = card(item, row.version, groups), key = checked.id.toLowerCase();
    if (ids.has(key)) return fail();
    ids.add(key);
  }
  for(const item of row.cards as WorkspaceMoodboardCard[])if(item.kind==='connector'&&(!ids.has(item.from.toLowerCase())||!ids.has(item.to.toLowerCase())||(row.cards as WorkspaceMoodboardCard[]).some(c=>c.kind==='connector'&&[item.from.toLowerCase(),item.to.toLowerCase()].includes(c.id.toLowerCase()))))fail('missing');
  const encoded = JSON.stringify(row);
  if (new TextEncoder().encode(encoded).length > WORKSPACE_MOODBOARD_LIMIT) return fail('limit');
  return JSON.parse(encoded) as WorkspaceMoodboard;
}
export function decodeWorkspaceMoodboard(bytes: Uint8Array): WorkspaceMoodboard {
  let raw: unknown;
  try {raw = parseTeamDocumentJSON(bytes, {maxBytes: WORKSPACE_MOODBOARD_LIMIT, maxDepth: 12, maxKeys: 24});}
  catch {return fail();}
  return validateWorkspaceMoodboard(raw);
}
export function encodeWorkspaceMoodboard(board: WorkspaceMoodboard): Uint8Array {
  return new TextEncoder().encode(JSON.stringify(validateWorkspaceMoodboard(board)));
}
export function createWorkspaceMoodboard(title: string, id: string = crypto.randomUUID(), version: 1 | 2 | 3 | 4 | 5 = 2): WorkspaceMoodboard {
  return validateWorkspaceMoodboard({format: 'cinegenius.workspace.moodboard', version, id, title, description: '', cards: [], ...(version >= 2 ? {groups: []} : {})});
}
/** Explicit opt-in before the first v2 feature; reading/editing v1 never calls this. */
export function upgradeWorkspaceMoodboard(board: WorkspaceMoodboard): WorkspaceMoodboard {
  const next = validateWorkspaceMoodboard(board);
  return next.version >= 2 ? next : validateWorkspaceMoodboard({...next, version: 2, groups: []});
}
/** Explicit opt-in for v5 shapes/styles/bundles; never called by a reader. */
export function upgradeWorkspaceMoodboardV5(board: WorkspaceMoodboard): WorkspaceMoodboard {
  const next=validateWorkspaceMoodboard(board);
  return validateWorkspaceMoodboard({...next,version:5,groups:next.groups??[]});
}
export function updateWorkspaceMoodboard(board: WorkspaceMoodboard, patch: {title?: string; description?: string}): WorkspaceMoodboard {
  const next = validateWorkspaceMoodboard(board);
  record(patch);
  if (Reflect.ownKeys(patch).some(key => key !== 'title' && key !== 'description')) return fail();
  return validateWorkspaceMoodboard({...next, ...patch});
}
export function addWorkspaceMoodboardCard(board: WorkspaceMoodboard, input: WorkspaceMoodboardCardV2Input, id: string = crypto.randomUUID()): WorkspaceMoodboard {
  const next = validateWorkspaceMoodboard(board);
  record(input);
  if (Object.hasOwn(input, 'id')) return fail();
  return validateWorkspaceMoodboard({...next, cards: [...next.cards, {...input, span: input.span === undefined ? 1 : input.span, id}]});
}
export function updateWorkspaceMoodboardCard(board: WorkspaceMoodboard, id: string, patch: Partial<Omit<WorkspaceMoodboardCard, 'id' | 'kind'>> & {strokes?:WorkspaceMoodboardDrawingStroke[];shape?:WorkspaceMoodboardShapeName;style?:WorkspaceMoodboardShapeStyle;color?:string;text?: string; tone?: 'plain' | 'accent'; assetId?: string; alt?: string; caption?: string; url?: string; title?: string; description?: string; value?: string; label?: string}): WorkspaceMoodboard {
  const next = validateWorkspaceMoodboard(board), match = uuid(id).toLowerCase();
  record(patch);
  if (Object.hasOwn(patch, 'id') || Object.hasOwn(patch, 'kind')) return fail();
  const index = next.cards.findIndex(item => item.id.toLowerCase() === match);
  if (index < 0) return fail('missing');
  next.cards[index] = {...next.cards[index], ...patch} as WorkspaceMoodboardCard;
  return validateWorkspaceMoodboard(next);
}
/** Removes optional presentation metadata explicitly; null/undefined are not wire values. */
export function clearWorkspaceMoodboardCardMetadata(board: WorkspaceMoodboard, id: string, fields: ('groupId' | 'category' | 'source')[]): WorkspaceMoodboard {
  const next = validateWorkspaceMoodboard(board), match = uuid(id).toLowerCase();
  const selected = jsonArray(fields, 3);
  if (new Set(selected).size !== selected.length || selected.some(field => field !== 'groupId' && field !== 'category' && field !== 'source')) return fail();
  const item = next.cards.find(item => item.id.toLowerCase() === match);
  if (!item) return fail('missing');
  for (const field of fields) delete item[field];
  return validateWorkspaceMoodboard(next);
}
function groupedBoard(board: WorkspaceMoodboard): WorkspaceMoodboard & {groups: WorkspaceMoodboardGroup[]} {
  const next = validateWorkspaceMoodboard(board);
  if (next.version < 2) return fail();
  return next as WorkspaceMoodboard & {groups: WorkspaceMoodboardGroup[]};
}
export function addWorkspaceMoodboardGroup(board: WorkspaceMoodboard, title: string, id: string = crypto.randomUUID()): WorkspaceMoodboard {
  const next = groupedBoard(board);
  next.groups.push({id, title}); return validateWorkspaceMoodboard(next);
}
export function updateWorkspaceMoodboardGroup(board: WorkspaceMoodboard, id: string, title: string): WorkspaceMoodboard {
  const next = groupedBoard(board), match = uuid(id).toLowerCase();
  const group = next.groups.find(group => group.id.toLowerCase() === match);
  if (!group) return fail('missing'); group.title = title;
  return validateWorkspaceMoodboard(next);
}
export function removeWorkspaceMoodboardGroup(board: WorkspaceMoodboard, id: string): WorkspaceMoodboard {
  const next = groupedBoard(board), match = uuid(id).toLowerCase();
  const index = next.groups.findIndex(group => group.id.toLowerCase() === match);
  if (index < 0) return fail('missing');
  if (next.groups[index].placement?.locked) return board;
  next.groups.splice(index, 1);
  for (const item of next.cards) if (item.groupId?.toLowerCase() === match) delete item.groupId;
  return validateWorkspaceMoodboard(next);
}
export function moveWorkspaceMoodboardGroup(board: WorkspaceMoodboard, id: string, destination: number): WorkspaceMoodboard {
  const next = groupedBoard(board), match = uuid(id).toLowerCase();
  if (!Number.isInteger(destination) || destination < 0 || destination >= next.groups.length) return fail('bounds');
  const index = next.groups.findIndex(group => group.id.toLowerCase() === match);
  if (index < 0) return fail('missing');
  const [group] = next.groups.splice(index, 1); next.groups.splice(destination, 0, group);
  return validateWorkspaceMoodboard(next);
}
export function removeWorkspaceMoodboardCard(board: WorkspaceMoodboard, id: string): WorkspaceMoodboard {
  const next = validateWorkspaceMoodboard(board), match = uuid(id).toLowerCase();
  const index = next.cards.findIndex(item => item.id.toLowerCase() === match);
  if (index < 0) return fail('missing');
  next.cards.splice(index, 1);
  next.cards=next.cards.filter(c=>c.kind!=='connector'||c.from.toLowerCase()!==match&&c.to.toLowerCase()!==match);
  return next;
}
/** Array order is visual order at every screen size; move never changes content. */
export function moveWorkspaceMoodboardCard(board: WorkspaceMoodboard, id: string, destination: number): WorkspaceMoodboard {
  const next = validateWorkspaceMoodboard(board), match = uuid(id).toLowerCase();
  if (!Number.isInteger(destination) || destination < 0 || destination >= next.cards.length) return fail('bounds');
  const index = next.cards.findIndex(item => item.id.toLowerCase() === match);
  if (index < 0) return fail('missing');
  const [item] = next.cards.splice(index, 1); next.cards.splice(destination, 0, item);
  return next;
}
export function workspaceMoodboardAssetIds(board: WorkspaceMoodboard): string[] {
  const next = validateWorkspaceMoodboard(board);
  return [...new Set(next.cards.filter((item): item is WorkspaceMoodboardImage => item.kind === 'image').map(item => item.assetId.toLowerCase()))].sort();
}
