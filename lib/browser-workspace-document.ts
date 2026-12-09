import {parseTeamDocumentJSON} from './work-team-document-json';

/** Portable content only. Account, team and revision authority stays in the
 * storage receipt, never in an imported document. Unknown content is retained. */
export type WorkspaceRecord = Record<string, unknown>;
export type WorkspacePoint = {x: number; z: number};
export type WorkspaceObject = WorkspaceRecord & {
  id: string; kind: string; label: string; note: string;
  center: WorkspacePoint; width: number; depth: number; rotation: number;
  isHidden?: boolean; fieldOfView?: number;
};
export type WorkspaceRoom = WorkspaceRecord & {
  id: string; name: string; kind: string; points: WorkspacePoint[];
};
export type WorkspaceFloor = WorkspaceRecord & {
  id: string; name: string; schemaVersion: number; revision?: number;
  requiredFeatures?: string[]; objects?: WorkspaceObject[];
  plan: {source: string; segments: (WorkspaceRecord & {
    id: string; kind: string; start: WorkspacePoint; end: WorkspacePoint;
  })[]};
  editorState?: WorkspaceRecord & {
    templates: WorkspaceRecord[]; shots: WorkspaceRecord[];
    rooms?: WorkspaceRoom[];
    sketchGroup?: WorkspaceRecord & {
      id: string; version: number; rooms: WorkspaceRoom[];
      calibration?: {version: number; origin: string; metresPerDrawingUnit: number; pivot: WorkspacePoint};
    };
  };
};
export type WorkspaceEnvelope = {
  format: 'cinegenius.floorplan' | 'cinegenius.shotmaker';
  version: 1; requiredFeatures: string[]; document: WorkspaceRecord;
};
export type WorkspaceSource = {bytes: Uint8Array; envelope: WorkspaceEnvelope};
export type WorkspaceFormat = {kind: string; features: readonly string[]};
export const WORKSPACE_DOCUMENT_LIMIT = 25 * 1024 * 1024;
// A newer server cannot silently opt this editor into unknown semantics.
const floorFeatures = ['floorplan-v1','floorplan-map-reference-v1','floorplan-sketch-openings-v1','floorplan-light-environment-v1','lighting-photometry-v1','floor-catalog-v2','cable-color-v1','outdoor-geometry-v1','film-equipment-v1','camera-sensor-v1','camera-bodies-v1','film-production-planning-v1','film-stunt-planning-v1','shot-lists-v1','rooms-v1','unscaled-room-group-v1','solar-world-anchor-v1'];
const shotFeatures = [...floorFeatures,'shotmaker-v1','camera-profiles-v1','simultaneous-shots-v1','movement-paths-v1','shotmaker-lighting-v1','shotmaker-lighting-materials-v1','shotmaker-lighting-supports-v1'];
const textSegments = new Intl.Segmenter(undefined, {granularity:'grapheme'});

export class WorkspaceEditError extends Error {
  readonly reason: 'invalid' | 'unsupported' | 'bounds' | 'linkedGeometry' | 'limit' | 'referenced';
  constructor(reason: WorkspaceEditError['reason']) {super(reason); this.reason = reason;}
}
export function workspaceRecord(value: unknown): WorkspaceRecord {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new WorkspaceEditError('invalid');
  return value as WorkspaceRecord;
}
export function workspaceUUID(): string {return crypto.randomUUID().toUpperCase();}
export function workspaceNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value) || value < min || value > max) throw new WorkspaceEditError('bounds');
  return value;
}
export function workspaceText(value: string, max: number, required = false): string {
  if (typeof value !== 'string' || (required && !value.trim()) || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value)) throw new WorkspaceEditError('bounds');
  let count=0;for(const segment of textSegments.segment(value)){void segment;if(++count>max)throw new WorkspaceEditError('bounds');}
  return value;
}

/** Framing and advertised feature negotiation. A server content validation is
 * additionally required before an imported file enters any save destination. */
export function decodeWorkspaceDocument(bytes: Uint8Array, formats: readonly WorkspaceFormat[]): WorkspaceSource {
  const raw = workspaceRecord(parseTeamDocumentJSON(bytes, {maxBytes: WORKSPACE_DOCUMENT_LIMIT, maxDepth: 32, maxKeys: 128}));
  const kind = raw.format === 'cinegenius.floorplan' ? 'floorplan' : raw.format === 'cinegenius.shotmaker' ? 'shotmaker' : null;
  if (!kind || raw.version !== 1 || Object.keys(raw).some(key => !['format', 'version', 'requiredFeatures', 'document'].includes(key))) throw new WorkspaceEditError('unsupported');
  const features = raw.requiredFeatures;
  const format = formats.find(candidate => candidate.kind === kind);
  const supported = kind==='floorplan'?floorFeatures:shotFeatures;
  if (!format || !Array.isArray(features) || features.length > 32 || !features.includes(kind + '-v1') || features.some(feature => typeof feature !== 'string' || !format.features.includes(feature) || !supported.includes(feature)) || new Set(features).size !== features.length || JSON.stringify(features) !== JSON.stringify([...features].sort())) throw new WorkspaceEditError('unsupported');
  workspaceRecord(raw.document);
  return {bytes: Uint8Array.from(bytes), envelope: raw as WorkspaceEnvelope};
}

/** Opening/exporting without an edit returns the exact original bytes. An edit
 * serializes the complete envelope, including every untouched base and asset. */
export function encodeWorkspaceDocument(source: WorkspaceSource | null, envelope: WorkspaceEnvelope): Uint8Array {
  const encoded = JSON.stringify(envelope);
  if (source && encoded === JSON.stringify(source.envelope)) return Uint8Array.from(source.bytes);
  const bytes = new TextEncoder().encode(encoded);
  if (bytes.length > WORKSPACE_DOCUMENT_LIMIT) throw new WorkspaceEditError('limit');
  return bytes;
}
export function workspaceDocumentName(envelope: WorkspaceEnvelope): string {
  return String(envelope.document[envelope.format === 'cinegenius.floorplan' ? 'name' : 'title'] ?? '');
}
export function renameWorkspaceDocument(envelope: WorkspaceEnvelope, name: string): WorkspaceEnvelope {
  workspaceText(name, 100, true);
  return {...envelope, document: {...envelope.document, [envelope.format === 'cinegenius.floorplan' ? 'name' : 'title']: name}};
}
export function workspaceMime(envelope: WorkspaceEnvelope): string {return `application/vnd.${envelope.format}+json`;}
export function workspaceExtension(envelope: WorkspaceEnvelope): string {return envelope.format === 'cinegenius.floorplan' ? '.cgplan' : '.cgshot';}

export function createWorkspaceFloor(name: string, roomName: string): WorkspaceEnvelope {
  workspaceText(name, 100, true); workspaceText(roomName, 100, true);
  return {format: 'cinegenius.floorplan', version: 1, requiredFeatures: ['floorplan-v1', 'unscaled-room-group-v1'], document: {
    id: workspaceUUID(), schemaVersion: 6, createdAt: Date.now() / 1000 - 978307200,
    name, localProject: '', revision: 0, rotationDegrees: 0, locationType: 'unspecified',
    documentDetails: {author: '', eventDate: '', eventTime: '', locationName: '', notes: ''},
    plan: {source: 'manual', segments: []}, objects: [], requiredFeatures: ['unscaled-room-group-v1'],
    editorState: {shots: [], templates: [], sketchGroup: {version: 1, id: workspaceUUID(), rooms: [
      {id: workspaceUUID(), name: roomName, kind: 'indoor', points: [{x: 0, z: 0}, {x: 5, z: 0}, {x: 5, z: 4}, {x: 0, z: 4}]}
    ]}}
  }};
}

export function createWorkspaceObject(kind: 'camera' | 'filmLight' | 'table' | 'chair', label: string, center: WorkspacePoint): WorkspaceObject {
  workspaceText(label, 100); workspaceNumber(center.x, -10000, 10000); workspaceNumber(center.z, -10000, 10000);
  return {id: workspaceUUID(), kind, label, note: '', center: {...center}, width: kind === 'table' ? 1.5 : .6, depth: kind === 'table' ? .8 : .6, rotation: 0, fieldOfView: 60, isHidden: false, openingReversed: false, openingStyle: 'unspecified'};
}
