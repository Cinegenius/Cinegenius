import {parseTeamDocumentJSON} from './work-team-document-json';

/** Browser project content. Membership, revision and media authority are checked
 * separately by the current project API; importing a board grants no rights. */
export const WORKSPACE_MOODBOARD_CATEGORIES = ['look', 'light', 'camera', 'art', 'mood'] as const;
export type WorkspaceMoodboardCategory = typeof WORKSPACE_MOODBOARD_CATEGORIES[number];
/** Attribution records provenance only. It never asserts a licence or access. */
export type WorkspaceMoodboardSource = {label: string; url: string};
export type WorkspaceMoodboardGroup = {id: string; title: string};
export type WorkspaceMoodboardCardBase = {
  id: string; span: 1 | 2;
  groupId?: string; category?: WorkspaceMoodboardCategory; source?: WorkspaceMoodboardSource;
};
export type WorkspaceMoodboardNote = WorkspaceMoodboardCardBase & {
  kind: 'note'; text: string; tone: 'plain' | 'accent';
};
export type WorkspaceMoodboardImage = WorkspaceMoodboardCardBase & {
  kind: 'image'; assetId: string; alt: string; caption: string;
};
export type WorkspaceMoodboardLink = WorkspaceMoodboardCardBase & {
  kind: 'link'; url: string; title: string; description: string;
};
export type WorkspaceMoodboardColor = WorkspaceMoodboardCardBase & {
  kind: 'color'; value: string; label: string; description: string;
};
export type WorkspaceMoodboardCard = WorkspaceMoodboardNote | WorkspaceMoodboardImage | WorkspaceMoodboardLink | WorkspaceMoodboardColor;
export type WorkspaceMoodboard = {
  format: 'cinegenius.workspace.moodboard'; version: 1 | 2; id: string;
  title: string; description: string; cards: WorkspaceMoodboardCard[];
  /** Required in v2; forbidden in v1. Never added while reading old bytes. */
  groups?: WorkspaceMoodboardGroup[];
};
export type WorkspaceMoodboardCardInput =
  | Omit<WorkspaceMoodboardNote, 'id' | 'span'> & {span?: 1 | 2}
  | Omit<WorkspaceMoodboardImage, 'id' | 'span'> & {span?: 1 | 2}
  | Omit<WorkspaceMoodboardLink, 'id' | 'span'> & {span?: 1 | 2};
export type WorkspaceMoodboardCardV2Input = WorkspaceMoodboardCardInput
  | Omit<WorkspaceMoodboardColor, 'id' | 'span'> & {span?: 1 | 2};
export const WORKSPACE_MOODBOARD_LIMIT = 1024 * 1024;
export const WORKSPACE_MOODBOARD_CARD_LIMIT = 200;
export const WORKSPACE_MOODBOARD_GROUP_LIMIT = 32;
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
function card(value: unknown, version: 1 | 2, groups: ReadonlySet<string>): WorkspaceMoodboardCard {
  const row = record(value);
  const common = ['id', 'span', 'kind'];
  if (version === 2) {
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
  if (row.kind === 'note') {
    keys(row, [...common, 'text', 'tone']);
    if (row.tone !== 'plain' && row.tone !== 'accent') return fail();
    text(row.text, 10_000, false, true);
  } else if (row.kind === 'image') {
    keys(row, [...common, 'assetId', 'alt', 'caption']);
    uuid(row.assetId); text(row.alt, 300); text(row.caption, 2000, false, true);
  } else if (row.kind === 'link') {
    keys(row, [...common, 'url', 'title', 'description']);
    link(row.url); text(row.title, 200); text(row.description, 2000, false, true);
  } else if (row.kind === 'color' && version === 2) {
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
export function validateWorkspaceMoodboard(value: unknown): WorkspaceMoodboard {
  const row = record(value);
  if (row.format !== 'cinegenius.workspace.moodboard' || (row.version !== 1 && row.version !== 2)) return fail();
  keys(row, ['format', 'version', 'id', 'title', 'description', 'cards', ...(row.version === 2 ? ['groups'] : [])]);
  uuid(row.id); text(row.title, 100, true); text(row.description, 2000, false, true);
  const groups = new Set<string>();
  if (row.version === 2) for (const item of jsonArray(row.groups, WORKSPACE_MOODBOARD_GROUP_LIMIT)) {
    const group = record(item); keys(group, ['id', 'title']);
    const key = uuid(group.id).toLowerCase(); text(group.title, 100, true);
    if (groups.has(key)) return fail(); groups.add(key);
  }
  const ids = new Set<string>();
  for (const item of jsonArray(row.cards, WORKSPACE_MOODBOARD_CARD_LIMIT)) {
    const checked = card(item, row.version, groups), key = checked.id.toLowerCase();
    if (ids.has(key)) return fail();
    ids.add(key);
  }
  const encoded = JSON.stringify(row);
  if (new TextEncoder().encode(encoded).length > WORKSPACE_MOODBOARD_LIMIT) return fail('limit');
  return JSON.parse(encoded) as WorkspaceMoodboard;
}
export function decodeWorkspaceMoodboard(bytes: Uint8Array): WorkspaceMoodboard {
  let raw: unknown;
  try {raw = parseTeamDocumentJSON(bytes, {maxBytes: WORKSPACE_MOODBOARD_LIMIT, maxDepth: 8, maxKeys: 12});}
  catch {return fail();}
  return validateWorkspaceMoodboard(raw);
}
export function encodeWorkspaceMoodboard(board: WorkspaceMoodboard): Uint8Array {
  return new TextEncoder().encode(JSON.stringify(validateWorkspaceMoodboard(board)));
}
export function createWorkspaceMoodboard(title: string, id: string = crypto.randomUUID(), version: 1 | 2 = 2): WorkspaceMoodboard {
  return validateWorkspaceMoodboard({format: 'cinegenius.workspace.moodboard', version, id, title, description: '', cards: [], ...(version === 2 ? {groups: []} : {})});
}
/** Explicit opt-in before the first v2 feature; reading/editing v1 never calls this. */
export function upgradeWorkspaceMoodboard(board: WorkspaceMoodboard): WorkspaceMoodboard {
  const next = validateWorkspaceMoodboard(board);
  return next.version === 2 ? next : validateWorkspaceMoodboard({...next, version: 2, groups: []});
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
export function updateWorkspaceMoodboardCard(board: WorkspaceMoodboard, id: string, patch: Partial<Omit<WorkspaceMoodboardCard, 'id' | 'kind'>> & {text?: string; tone?: 'plain' | 'accent'; assetId?: string; alt?: string; caption?: string; url?: string; title?: string; description?: string; value?: string; label?: string}): WorkspaceMoodboard {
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
  if (next.version !== 2) return fail();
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
