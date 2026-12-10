import {parseTeamDocumentJSON} from './work-team-document-json';

/** Browser project content. Membership, revision and media authority are checked
 * separately by the current project API; importing a board grants no rights. */
export type WorkspaceMoodboardCardBase = {id: string; span: 1 | 2};
export type WorkspaceMoodboardNote = WorkspaceMoodboardCardBase & {
  kind: 'note'; text: string; tone: 'plain' | 'accent';
};
export type WorkspaceMoodboardImage = WorkspaceMoodboardCardBase & {
  kind: 'image'; assetId: string; alt: string; caption: string;
};
export type WorkspaceMoodboardLink = WorkspaceMoodboardCardBase & {
  kind: 'link'; url: string; title: string; description: string;
};
export type WorkspaceMoodboardCard = WorkspaceMoodboardNote | WorkspaceMoodboardImage | WorkspaceMoodboardLink;
export type WorkspaceMoodboard = {
  format: 'cinegenius.workspace.moodboard'; version: 1; id: string;
  title: string; description: string; cards: WorkspaceMoodboardCard[];
};
export type WorkspaceMoodboardCardInput =
  | Omit<WorkspaceMoodboardNote, 'id' | 'span'> & {span?: 1 | 2}
  | Omit<WorkspaceMoodboardImage, 'id' | 'span'> & {span?: 1 | 2}
  | Omit<WorkspaceMoodboardLink, 'id' | 'span'> & {span?: 1 | 2};
export const WORKSPACE_MOODBOARD_LIMIT = 1024 * 1024;
export const WORKSPACE_MOODBOARD_CARD_LIMIT = 200;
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
function card(value: unknown): WorkspaceMoodboardCard {
  const row = record(value);
  const common = ['id', 'span', 'kind'];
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
  } else return fail();
  uuid(row.id);
  if (row.span !== 1 && row.span !== 2) return fail('bounds');
  return row as WorkspaceMoodboardCard;
}

/** Returns a detached, validated content snapshot. No mutation retains caller
 * references, and all output is ordinary JSON without executable properties. */
export function validateWorkspaceMoodboard(value: unknown): WorkspaceMoodboard {
  const row = record(value);
  keys(row, ['format', 'version', 'id', 'title', 'description', 'cards']);
  if (row.format !== 'cinegenius.workspace.moodboard' || row.version !== 1) return fail();
  uuid(row.id); text(row.title, 100, true); text(row.description, 2000, false, true);
  if (!Array.isArray(row.cards) || row.cards.length > WORKSPACE_MOODBOARD_CARD_LIMIT) return fail('limit');
  if (Object.getPrototypeOf(row.cards) !== Array.prototype || Reflect.ownKeys(row.cards).length !== row.cards.length + 1 || Object.keys(row.cards).some((key, index) => key !== String(index)) || Object.keys(row.cards).length !== row.cards.length || Object.keys(row.cards).some(key => !('value' in Object.getOwnPropertyDescriptor(row.cards, key)!))) return fail();
  const ids = new Set<string>();
  for (const item of row.cards) {
    const checked = card(item), key = checked.id.toLowerCase();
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
export function createWorkspaceMoodboard(title: string, id: string = crypto.randomUUID()): WorkspaceMoodboard {
  return validateWorkspaceMoodboard({format: 'cinegenius.workspace.moodboard', version: 1, id, title, description: '', cards: []});
}
export function updateWorkspaceMoodboard(board: WorkspaceMoodboard, patch: {title?: string; description?: string}): WorkspaceMoodboard {
  const next = validateWorkspaceMoodboard(board);
  record(patch);
  if (Reflect.ownKeys(patch).some(key => key !== 'title' && key !== 'description')) return fail();
  return validateWorkspaceMoodboard({...next, ...patch});
}
export function addWorkspaceMoodboardCard(board: WorkspaceMoodboard, input: WorkspaceMoodboardCardInput, id: string = crypto.randomUUID()): WorkspaceMoodboard {
  const next = validateWorkspaceMoodboard(board);
  record(input);
  if (Object.hasOwn(input, 'id')) return fail();
  return validateWorkspaceMoodboard({...next, cards: [...next.cards, {...input, span: input.span === undefined ? 1 : input.span, id}]});
}
export function updateWorkspaceMoodboardCard(board: WorkspaceMoodboard, id: string, patch: Partial<Omit<WorkspaceMoodboardCard, 'id' | 'kind'>> & {text?: string; tone?: 'plain' | 'accent'; assetId?: string; alt?: string; caption?: string; url?: string; title?: string; description?: string}): WorkspaceMoodboard {
  const next = validateWorkspaceMoodboard(board), match = uuid(id).toLowerCase();
  record(patch);
  if (Object.hasOwn(patch, 'id') || Object.hasOwn(patch, 'kind')) return fail();
  const index = next.cards.findIndex(item => item.id.toLowerCase() === match);
  if (index < 0) return fail('missing');
  next.cards[index] = {...next.cards[index], ...patch} as WorkspaceMoodboardCard;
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
