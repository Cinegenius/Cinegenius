import {
  WorkspaceEditError, createWorkspaceObject, workspaceNumber, workspaceRecord,
  workspaceUUID, type WorkspaceEnvelope, type WorkspaceFloor,
  type WorkspaceObject, type WorkspacePoint, type WorkspaceRecord,
} from './browser-workspace-document';

/** These operations edit the complete portable tree. They never recreate a
 * document from its drawing, prune unused bases, change an owner, or write a
 * storage destination. The caller must validate the original and each save. */
export type WorkspaceSetup = WorkspaceRecord & {id: string; title: string; cameras: WorkspaceObject[]; baseID?: string};
export type WorkspaceShot = WorkspaceRecord & {
  id: string; setupID: string; number: string; episode: string; scene: string;
  description: string; cameraName: string; size: string; movement: string; notes: string;
};
export type WorkspaceLight = WorkspaceRecord & {
  object: WorkspaceObject; role: string; enabled: boolean; heightMetres: number;
  verticalSizeMetres: number; lamp?: WorkspaceRecord;
};
export type SetupPatch = {title?: string; baseID?: string | null};
export type ShotPatch = Partial<Pick<WorkspaceShot, 'number' | 'episode' | 'scene' | 'description' | 'cameraName' | 'size' | 'movement' | 'notes'>> & {
  setupID?: string; cameraObjectID?: string | null; cameraProfileID?: string | null;
  rig?: string | null; movementPreset?: string | null; focalLengthMM?: number | null;
};
export type CameraPatch = {
  label?: string; note?: string; center?: WorkspacePoint; rotation?: number;
  width?: number; depth?: number; fieldOfView?: number; isHidden?: boolean;
  focalLengthMM?: number | null; profileID?: string | null;
};
export type LightPatch = Omit<CameraPatch, 'fieldOfView' | 'focalLengthMM' | 'profileID'> & {
  enabled?: boolean; heightMetres?: number; verticalSizeMetres?: number;
  dimmer?: number; kelvin?: number; beamDegrees?: number; tiltDegrees?: number;
  diffusionStops?: number; relativeOutput?: number; inputWatts?: number | null;
};

const COLORS = ['blue', 'green', 'red', 'orange', 'purple', 'yellow', 'cyan', 'white'];
const RIGS = ['tripod', 'dolly', 'steadicam', 'gimbal', 'handheld', 'shoulder', 'crane', 'drone', 'slider', 'other'];
const MOVES = ['lockedOff', 'panLeft', 'panRight', 'tiltUp', 'tiltDown', 'pushIn', 'pullOut', 'truckLeft', 'truckRight', 'arc', 'follow', 'other'];
const PHOTOMETRY = 'lighting-photometry-v1';
const CAMERA_KINDS = new Set(['camera', 'cameraCrane', 'steadicam', 'gimbal', 'drone', 'cameraTripod', 'shoulderRig']);
const SETUP_CAMERA_KINDS = new Set([...CAMERA_KINDS, 'dollyStraight', 'dollyCurved', 'cameraMonitor', 'cameraDolly', 'cameraSlider']);
const segmenter = new Intl.Segmenter('und', {granularity: 'grapheme'});
const control = /[\p{Cc}\p{Cf}]/u;
const present = (value: unknown) => value !== undefined && value !== null;
const sameID = (a: unknown, b: unknown) => typeof a === 'string' && typeof b === 'string' && a.toUpperCase() === b.toUpperCase();
const invalid = (): never => {throw new WorkspaceEditError('invalid');};
const referenced = (): never => {throw new WorkspaceEditError('referenced');};
const limit = (): never => {throw new WorkspaceEditError('limit');};

function rows(value: unknown): WorkspaceRecord[] {
  if (!Array.isArray(value)) return invalid();
  return value.map(workspaceRecord);
}
function optionalRows(value: unknown): WorkspaceRecord[] {return value === undefined ? [] : rows(value);}
function text(value: unknown, maximum: number, required = false, multiline = true): string {
  if (typeof value !== 'string' || (required && !value.trim()) || control.test(multiline ? value.replace(/[\n\t]/g, '') : value)) throw new WorkspaceEditError('bounds');
  let count = 0;
  for (const _ of segmenter.segment(value)) {void _; if (++count > maximum) throw new WorkspaceEditError('bounds');}
  return value;
}
function boolean(value: unknown): boolean {if (typeof value !== 'boolean') return invalid(); return value;}
function number(value: unknown, minimum: number, maximum: number): number {
  if (typeof value !== 'number') throw new WorkspaceEditError('bounds');
  return workspaceNumber(value, minimum, maximum);
}
function point(value: unknown): WorkspacePoint {
  const p = workspaceRecord(value);
  if (Object.keys(p).some(key => key !== 'x' && key !== 'z')) return invalid();
  return {x: number(p.x, -10000, 10000), z: number(p.z, -10000, 10000)};
}
function keys(value: object, allowed: readonly string[]) {
  if (Object.keys(value).some(key => !allowed.includes(key))) return invalid();
}
function choice(value: unknown, choices: readonly string[]): string {
  if (typeof value !== 'string' || !choices.includes(value)) return invalid();
  return value;
}
function document(envelope: WorkspaceEnvelope): WorkspaceRecord {
  if (envelope.format !== 'cinegenius.shotmaker' || envelope.version !== 1) return invalid();
  const doc = workspaceRecord(envelope.document);
  rows(doc.setups); rows(doc.shots); rows(doc.bases);
  return doc;
}
function editable(envelope: WorkspaceEnvelope): WorkspaceRecord {
  const doc = document(envelope);
  return {...doc, setups: [...rows(doc.setups)], shots: [...rows(doc.shots)], bases: [...rows(doc.bases)]};
}
function select(values: WorkspaceRecord[], id: string): number {
  const index = values.findIndex(value => sameID(value.id, id));
  if (index < 0) return invalid();
  return index;
}
function setup(doc: WorkspaceRecord, id: string): WorkspaceSetup {
  const values = rows(doc.setups), index = select(values, id), source = values[index];
  const value = {...source, cameras: [...rows(source.cameras)]} as WorkspaceSetup;
  (doc.setups as WorkspaceRecord[])[index] = value;
  return value;
}
function shots(doc: WorkspaceRecord): WorkspaceShot[] {return rows(doc.shots) as WorkspaceShot[];}
function profile(doc: WorkspaceRecord, id: string): WorkspaceRecord {
  const values = optionalRows(doc.cameraProfiles);
  return values[select(values, id)];
}
function groups(doc: WorkspaceRecord) {
  const values = shots(doc), counts = new Map<string, number>();
  for (const shot of values) if (typeof shot.simultaneousGroupID === 'string') {
    const id = shot.simultaneousGroupID.toUpperCase(); counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  doc.shots = values.map(shot => {
    if (typeof shot.simultaneousGroupID !== 'string' || (counts.get(shot.simultaneousGroupID.toUpperCase()) ?? 0) !== 1) return shot;
    const next = {...shot}; delete next.simultaneousGroupID; return next;
  });
}
function requireUniqueShotNumbers(doc: WorkspaceRecord) {
  const seen = new Set<string>();
  for (const shot of shots(doc)) {
    const key = JSON.stringify([shot.episode, shot.scene, shot.number]);
    if (seen.has(key)) return referenced();
    seen.add(key);
  }
}
function hasBody(object: WorkspaceRecord): boolean {
  return present((object.filmEquipment as WorkspaceRecord | undefined)?.camera && ((object.filmEquipment as WorkspaceRecord).camera as WorkspaceRecord).body);
}
function floorObjects(base: WorkspaceRecord): WorkspaceRecord[] {return optionalRows(workspaceRecord(base.snapshot).objects);}

/** Mirrors the native content-derived outer union. Inner floor feature order,
 * complete base snapshots and every original asset are left untouched. */
export function workspaceShotmakerFeatures(envelope: WorkspaceEnvelope): string[] {
  const doc = document(envelope), features = new Set<string>(['shotmaker-v1']);
  for (const base of rows(doc.bases)) {
    const snapshot = workspaceRecord(base.snapshot);
    features.add('floorplan-v1');
    if (snapshot.requiredFeatures !== undefined) {
      if (!Array.isArray(snapshot.requiredFeatures) || snapshot.requiredFeatures.some(value => typeof value !== 'string')) return invalid();
      for (const value of snapshot.requiredFeatures as string[]) features.add(value);
    }
    const objects = floorObjects(base);
    if (objects.some(hasBody)) features.add('camera-bodies-v1');
    if (present((snapshot.editorState as WorkspaceRecord | undefined)?.mapReference)) features.add('floorplan-map-reference-v1');
    if (objects.some(value => present(value.environment))) features.add('floorplan-light-environment-v1');
    if (objects.some(value => present(value.sketchOpening))) features.add('floorplan-sketch-openings-v1');
    if (objects.some(value => present((((value.environment as WorkspaceRecord | undefined)?.practical as WorkspaceRecord | undefined)?.lamp as WorkspaceRecord | undefined)?.photometry))) features.add(PHOTOMETRY);
  }
  for (const value of rows(doc.setups)) {
    const cameras = rows(value.cameras);
    if (cameras.some(hasBody)) features.add('camera-bodies-v1');
    if (cameras.some(camera => present(camera.environment))) features.add('floorplan-light-environment-v1');
    if (value.lighting !== undefined) {
      features.add('shotmaker-lighting-v1');
      for (const element of rows(workspaceRecord(value.lighting).elements)) {
        const marker = workspaceRecord(element.object), grip = element.grip as WorkspaceRecord | undefined;
        if (present(marker.environment)) features.add('floorplan-light-environment-v1');
        if (present(grip?.materialID) || present(grip?.gridDegrees)) features.add('shotmaker-lighting-materials-v1');
        if (present(element.support)) features.add('shotmaker-lighting-supports-v1');
        if (present((element.lamp as WorkspaceRecord | undefined)?.photometry)) features.add(PHOTOMETRY);
      }
    }
  }
  const profiles = optionalRows(doc.cameraProfiles);
  if (profiles.length) features.add('camera-profiles-v1');
  if (profiles.some(value => present((value.defaultSettings as WorkspaceRecord | undefined)?.body))) features.add('camera-bodies-v1');
  for (const shot of shots(doc)) {
    if (present(shot.simultaneousGroupID)) features.add('simultaneous-shots-v1');
    if (present(shot.movementPath)) features.add('movement-paths-v1');
    if (present((shot.cameraSettings as WorkspaceRecord | undefined)?.body)) features.add('camera-bodies-v1');
  }
  return [...features].sort();
}
function finish(envelope: WorkspaceEnvelope, doc: WorkspaceRecord): WorkspaceEnvelope {
  const next = {...envelope, document: doc};
  requireUniqueShotNumbers(doc);
  return {...next, requiredFeatures: workspaceShotmakerFeatures(next)};
}

export function createWorkspaceShotmaker(title: string, setupTitle: string): WorkspaceEnvelope {
  text(title, 100, true); text(setupTitle, 100, true);
  return {format: 'cinegenius.shotmaker', version: 1, requiredFeatures: ['shotmaker-v1'], document: {
    id: workspaceUUID(), createdAt: Date.now() / 1000 - 978307200, title,
    bases: [], setups: [{id: workspaceUUID(), title: setupTitle, cameras: []}], shots: [],
  }};
}
export function addSetup(envelope: WorkspaceEnvelope, title: string, base?: WorkspaceFloor): WorkspaceEnvelope {
  text(title, 100, true); const doc = editable(envelope), values = doc.setups as WorkspaceRecord[];
  if (values.length >= 1000) return limit();
  const value: WorkspaceRecord = {id: workspaceUUID(), title, cameras: []};
  if (base) {
    if (typeof base.id !== 'string') return invalid();
    const bases = doc.bases as WorkspaceRecord[], existing = bases.find(row => sameID(row.id, base.id));
    if (existing && JSON.stringify(existing.snapshot) !== JSON.stringify(base)) return referenced();
    if (!existing) {if (bases.length >= 200) return limit(); bases.push({id: base.id, snapshot: base});}
    value.baseID = base.id;
  }
  values.push(value); return finish(envelope, doc);
}
export function updateSetup(envelope: WorkspaceEnvelope, id: string, patch: SetupPatch): WorkspaceEnvelope {
  keys(patch, ['title', 'baseID']); if (!Object.keys(patch).length) return envelope;
  const doc = editable(envelope), value = setup(doc, id);
  if (patch.title !== undefined) value.title = text(patch.title, 100, true);
  if (patch.baseID !== undefined && !sameID(value.baseID, patch.baseID)) {
    const hasGeometry = value.cameras.length || optionalRows((value.lighting as WorkspaceRecord | undefined)?.elements).length
      || shots(doc).some(shot => sameID(shot.setupID, id) && present(shot.movementPath));
    if (hasGeometry) throw new WorkspaceEditError('linkedGeometry');
    if (patch.baseID === null) delete value.baseID;
    else {const bases = rows(doc.bases); value.baseID = String(bases[select(bases, patch.baseID)].id);}
  }
  return finish(envelope, doc);
}
export function deleteSetup(envelope: WorkspaceEnvelope, id: string, includingShots = false): WorkspaceEnvelope {
  const doc = editable(envelope), values = rows(doc.setups), index = select(values, id);
  if (values.length <= 1 || (!includingShots && shots(doc).some(shot => sameID(shot.setupID, id)))) return referenced();
  doc.setups = values.filter((_, i) => i !== index);
  if (includingShots) doc.shots = shots(doc).filter(shot => !sameID(shot.setupID, id));
  // Unused bases may be meaningful originals. Deleting a setup never prunes them.
  groups(doc); return finish(envelope, doc);
}

function nextNumber(doc: WorkspaceRecord): string {
  const used = new Set(shots(doc).map(shot => shot.number)); let value = 1;
  while (used.has(String(value))) value++;
  return String(value);
}
export function addShot(envelope: WorkspaceEnvelope, setupID: string, patch: ShotPatch = {}): WorkspaceEnvelope {
  const doc = editable(envelope), values = shots(doc);
  if (values.length >= 10000) return limit();
  const setups = rows(doc.setups); const selected = setups[select(setups, setupID)];
  const value: WorkspaceShot = {id: workspaceUUID(), setupID: String(selected.id), number: nextNumber(doc), episode: '', scene: '', description: '', cameraName: '', size: '', movement: '', notes: ''};
  doc.shots = [...values, value];
  return updateShot(finish(envelope, doc), value.id, patch);
}
export function updateShot(envelope: WorkspaceEnvelope, id: string, patch: ShotPatch): WorkspaceEnvelope {
  keys(patch, ['number', 'episode', 'scene', 'description', 'cameraName', 'size', 'movement', 'notes', 'setupID', 'cameraObjectID', 'cameraProfileID', 'rig', 'movementPreset', 'focalLengthMM']);
  if (!Object.keys(patch).length) return envelope;
  const doc = editable(envelope), values = shots(doc), index = select(values, id), source = values[index], value = {...source};
  for (const key of ['number', 'episode', 'scene', 'cameraName', 'size', 'movement', 'description', 'notes'] as const) {
    if (patch[key] !== undefined) value[key] = text(patch[key], key === 'number' ? 40 : key === 'description' ? 500 : key === 'notes' ? 2000 : 100, key === 'number');
  }
  if (patch.setupID !== undefined && !sameID(patch.setupID, source.setupID)) {
    // Moving a placed/path-bound shot to unrelated geometry needs an explicit
    // placement operation, not a metadata edit that discards the old geometry.
    if (present(source.movementPath) || present(source.cameraObjectID)) throw new WorkspaceEditError('linkedGeometry');
    const setups = rows(doc.setups); value.setupID = String(setups[select(setups, patch.setupID)].id);
    delete value.simultaneousGroupID;
  }
  const currentSetup = rows(doc.setups).find(row => sameID(row.id, value.setupID))!;
  for (const key of ['cameraObjectID', 'cameraProfileID'] as const) {
    if (patch[key] === undefined) continue;
    if (patch[key] === null) {delete value[key]; continue;}
    if (key === 'cameraProfileID') value[key] = String(profile(doc, patch[key]!).id);
    else {
      const cameras = rows(currentSetup.cameras), camera = cameras[select(cameras, patch[key]!)];
      if (!CAMERA_KINDS.has(String(camera.kind))) return invalid();
      value[key] = String(camera.id);
    }
  }
  if (present(value.cameraObjectID) && present(value.cameraProfileID)) {
    const assignment = optionalRows(currentSetup.cameraAssignments).find(row => sameID(row.cameraObjectID, value.cameraObjectID));
    if (assignment && !sameID(assignment.cameraProfileID, value.cameraProfileID)) return referenced();
  }
  for (const key of ['rig', 'movementPreset'] as const) {
    if (patch[key] === undefined) continue;
    if (patch[key] === null) delete value[key];
    else value[key] = choice(patch[key], key === 'rig' ? RIGS : MOVES);
  }
  if (patch.focalLengthMM !== undefined) value.cameraSettings = changedFocal(value.cameraSettings as WorkspaceRecord | undefined, patch.focalLengthMM);
  (doc.shots as WorkspaceRecord[])[index] = value;
  groups(doc); return finish(envelope, doc);
}
export function deleteShot(envelope: WorkspaceEnvelope, id: string): WorkspaceEnvelope {
  const doc = editable(envelope), values = shots(doc), index = select(values, id);
  doc.shots = values.filter((_, i) => i !== index); groups(doc); return finish(envelope, doc);
}
export function moveShot(envelope: WorkspaceEnvelope, id: string, offset: -1 | 1): WorkspaceEnvelope {
  if (offset !== -1 && offset !== 1) return invalid();
  const doc = editable(envelope), values = shots(doc), index = select(values, id), target = index + offset;
  if (target < 0 || target >= values.length) throw new WorkspaceEditError('bounds');
  const next = [...values]; [next[index], next[target]] = [next[target], next[index]]; doc.shots = next;
  return finish(envelope, doc);
}

export function addCameraProfile(envelope: WorkspaceEnvelope, name: string, color = 'blue'): WorkspaceEnvelope {
  text(name, 100, true, false); choice(color, COLORS);
  const doc = editable(envelope), values = optionalRows(doc.cameraProfiles);
  if (values.length >= 64) return limit();
  if (values.some(value => String(value.name).trim().toLowerCase() === name.trim().toLowerCase())) return referenced();
  doc.cameraProfiles = [...values, {id: workspaceUUID(), name, color}]; return finish(envelope, doc);
}
export function updateCameraProfile(envelope: WorkspaceEnvelope, id: string, patch: {name?: string; color?: string}): WorkspaceEnvelope {
  keys(patch, ['name', 'color']); const doc = editable(envelope), values = optionalRows(doc.cameraProfiles), index = select(values, id), value = {...values[index]};
  if (patch.name !== undefined) {
    value.name = text(patch.name, 100, true, false);
    if (values.some((other, i) => i !== index && String(other.name).trim().toLowerCase() === patch.name!.trim().toLowerCase())) return referenced();
  }
  if (patch.color !== undefined) value.color = choice(patch.color, COLORS);
  doc.cameraProfiles = values.map((other, i) => i === index ? value : other);
  return finish(envelope, doc);
}
export function deleteCameraProfile(envelope: WorkspaceEnvelope, id: string): WorkspaceEnvelope {
  const doc = editable(envelope), values = optionalRows(doc.cameraProfiles), index = select(values, id);
  if (shots(doc).some(shot => sameID(shot.cameraProfileID, id)) || rows(doc.setups).some(value => optionalRows(value.cameraAssignments).some(row => sameID(row.cameraProfileID, id)))) return referenced();
  const next = values.filter((_, i) => i !== index);
  if (next.length) doc.cameraProfiles = next; else delete doc.cameraProfiles;
  return finish(envelope, doc);
}

function changedFocal(original: WorkspaceRecord | undefined, focal: number | null): WorkspaceRecord {
  const settings = {...(original ?? {})};
  if (focal === null) {
    if (settings.fovMode === 'calculated') throw new WorkspaceEditError('linkedGeometry');
    delete settings.focalLengthMM;
  } else settings.focalLengthMM = number(focal, 1, 2000);
  // A freely edited focal length is an own entry, never a verified catalog lens.
  delete settings.catalogID;
  return settings;
}
function changedMarker(original: WorkspaceObject, patch: CameraPatch): WorkspaceObject {
  const value = {...original};
  const geometryEdit = ['center', 'rotation', 'width', 'depth'].some(key => Object.prototype.hasOwnProperty.call(patch, key));
  if (geometryEdit && (present(original.geometry) || present(original.sourceID) || present(original.sketchOpening))) throw new WorkspaceEditError('linkedGeometry');
  if (patch.center !== undefined) value.center = point(patch.center);
  if (patch.rotation !== undefined) value.rotation = number(patch.rotation, -36000, 36000);
  if (patch.width !== undefined) value.width = number(patch.width, .05, 100);
  if (patch.depth !== undefined) value.depth = number(patch.depth, .05, 100);
  if (patch.label !== undefined) value.label = text(patch.label, 100);
  if (patch.note !== undefined) value.note = text(patch.note, 500);
  if (patch.isHidden !== undefined) value.isHidden = boolean(patch.isHidden);
  if (patch.fieldOfView !== undefined) {
    value.fieldOfView = number(patch.fieldOfView, 1, 179);
    if (original.filmEquipment) {
      const equipment = {...workspaceRecord(original.filmEquipment)};
      if (equipment.camera) {const settings = {...workspaceRecord(equipment.camera)}; delete settings.fovMode; equipment.camera = settings;}
      value.filmEquipment = equipment;
    }
  }
  if (patch.focalLengthMM !== undefined) {
    const equipment = {...(value.filmEquipment ? workspaceRecord(value.filmEquipment) : {version: 1})};
    equipment.camera = changedFocal(equipment.camera as WorkspaceRecord | undefined, patch.focalLengthMM);
    value.filmEquipment = equipment;
  }
  return value;
}
function requireCapacity(doc: WorkspaceRecord, value: WorkspaceSetup, adding: number) {
  const base = rows(doc.bases).find(row => sameID(row.id, value.baseID));
  const shared = base ? floorObjects(base).filter(object => !SETUP_CAMERA_KINDS.has(String(object.kind))) : [];
  const count = shared.length + value.cameras.length + optionalRows((value.lighting as WorkspaceRecord | undefined)?.elements).length;
  if (count + adding > 200 || (count + adding >= 200 && shots(doc).some(shot => sameID(shot.setupID, value.id) && present(shot.movementPath)))) return limit();
}
function assignProfile(doc: WorkspaceRecord, value: WorkspaceSetup, cameraID: string, profileID: string | null) {
  if (profileID !== null) profile(doc, profileID);
  if (shots(doc).some(shot => sameID(shot.setupID, value.id) && sameID(shot.cameraObjectID, cameraID) && present(shot.cameraProfileID) && !sameID(shot.cameraProfileID, profileID))) return referenced();
  const assignments = optionalRows(value.cameraAssignments).filter(row => !sameID(row.cameraObjectID, cameraID));
  if (profileID !== null) assignments.push({cameraObjectID: cameraID, cameraProfileID: String(profile(doc, profileID).id)});
  if (assignments.length) value.cameraAssignments = assignments; else delete value.cameraAssignments;
}
export function addCamera(envelope: WorkspaceEnvelope, setupID: string, label: string, center: WorkspacePoint = {x: 0, z: 0}, profileID?: string): WorkspaceEnvelope {
  text(label, 100); point(center); const doc = editable(envelope), value = setup(doc, setupID);
  requireCapacity(doc, value, 1);
  const marker: WorkspaceObject = {...createWorkspaceObject('camera', '', center), label};
  const settings = profileID ? profile(doc, profileID).defaultSettings : undefined;
  marker.filmEquipment = {version: 1, camera: settings ? {...workspaceRecord(settings)} : {focalLengthMM: 35}};
  value.cameras.push(marker);
  if (profileID) assignProfile(doc, value, marker.id, profileID);
  return finish(envelope, doc);
}
export function updateCamera(envelope: WorkspaceEnvelope, setupID: string, cameraID: string, patch: CameraPatch): WorkspaceEnvelope {
  keys(patch, ['label', 'note', 'center', 'rotation', 'width', 'depth', 'fieldOfView', 'isHidden', 'focalLengthMM', 'profileID']);
  if (!Object.keys(patch).length) return envelope;
  const doc = editable(envelope), value = setup(doc, setupID), index = select(value.cameras, cameraID);
  if (!CAMERA_KINDS.has(String(value.cameras[index].kind))
    && ['profileID', 'focalLengthMM', 'fieldOfView'].some(key => Object.prototype.hasOwnProperty.call(patch, key))) return invalid();
  value.cameras[index] = changedMarker(value.cameras[index], patch);
  if (patch.profileID !== undefined) {
    if (!CAMERA_KINDS.has(String(value.cameras[index].kind))) return invalid();
    assignProfile(doc, value, cameraID, patch.profileID);
  }
  return finish(envelope, doc);
}
export function deleteCamera(envelope: WorkspaceEnvelope, setupID: string, cameraID: string, detachShots = false): WorkspaceEnvelope {
  const doc = editable(envelope), value = setup(doc, setupID), index = select(value.cameras, cameraID), marker = value.cameras[index];
  const linked = shots(doc).filter(shot => sameID(shot.setupID, setupID) && sameID(shot.cameraObjectID, cameraID));
  if (linked.length && !detachShots) return referenced();
  const assignment = optionalRows(value.cameraAssignments).find(row => sameID(row.cameraObjectID, cameraID));
  if (detachShots) doc.shots = shots(doc).map(shot => {
    if (!sameID(shot.setupID, setupID) || !sameID(shot.cameraObjectID, cameraID)) return shot;
    const next = {...shot};
    if (!present(next.cameraSettings) && (marker.filmEquipment as WorkspaceRecord | undefined)?.camera) next.cameraSettings = (marker.filmEquipment as WorkspaceRecord).camera;
    if (!present(next.cameraProfileID) && assignment) next.cameraProfileID = assignment.cameraProfileID;
    delete next.cameraObjectID; return next;
  });
  value.cameras = value.cameras.filter((_, i) => i !== index);
  if (value.cameraAssignments !== undefined) {
    const next = rows(value.cameraAssignments).filter(row => !sameID(row.cameraObjectID, cameraID));
    if (next.length) value.cameraAssignments = next; else delete value.cameraAssignments;
  }
  return finish(envelope, doc);
}

function lighting(value: WorkspaceSetup): WorkspaceRecord {
  const source = value.lighting === undefined ? {version: 1, elements: [], groundElevationMetres: 0, groundSlopeX: 0, groundSlopeZ: 0} : workspaceRecord(value.lighting);
  const next = {...source, elements: [...rows(source.elements)]}; value.lighting = next; return next;
}
function rigFeatures(rig: WorkspaceRecord) {
  if (rows(rig.elements).some(element => present((element.lamp as WorkspaceRecord | undefined)?.photometry))) rig.requiredFeatures = [PHOTOMETRY];
  else delete rig.requiredFeatures;
}
export function addLight(envelope: WorkspaceEnvelope, setupID: string, label: string, center: WorkspacePoint = {x: 0, z: 0}): WorkspaceEnvelope {
  text(label, 100); point(center); const doc = editable(envelope), value = setup(doc, setupID);
  requireCapacity(doc, value, 1); const rig = lighting(value), values = rows(rig.elements);
  if (values.length >= 64 || values.filter(row => row.role === 'light').length >= 16) return limit();
  values.push({object: {...createWorkspaceObject('filmLight', '', center), label}, role: 'light', heightMetres: 2, enabled: true, verticalSizeMetres: 2,
    lamp: {technology: 'ledDaylight', form: 'openFace', modifier: 'none', relativeOutput: 1, dimmer: 1, kelvin: 5600, beamDegrees: 60, tiltDegrees: 0, diffusionStops: 0}});
  rig.elements = values; rigFeatures(rig); return finish(envelope, doc);
}
export function updateLight(envelope: WorkspaceEnvelope, setupID: string, lightID: string, patch: LightPatch): WorkspaceEnvelope {
  keys(patch, ['label', 'note', 'center', 'rotation', 'width', 'depth', 'isHidden', 'enabled', 'heightMetres', 'verticalSizeMetres', 'dimmer', 'kelvin', 'beamDegrees', 'tiltDegrees', 'diffusionStops', 'relativeOutput', 'inputWatts']);
  if (!Object.keys(patch).length) return envelope;
  const doc = editable(envelope), value = setup(doc, setupID), rig = lighting(value), values = rows(rig.elements), index = values.findIndex(row => sameID(workspaceRecord(row.object).id, lightID));
  if (index < 0) return invalid();
  const source = values[index], next = {...source};
  next.object = changedMarker(workspaceRecord(source.object) as WorkspaceObject, patch);
  if (patch.enabled !== undefined) next.enabled = boolean(patch.enabled);
  if (patch.heightMetres !== undefined) next.heightMetres = number(patch.heightMetres, 0, 1000);
  if (patch.verticalSizeMetres !== undefined) next.verticalSizeMetres = number(patch.verticalSizeMetres, .05, 100);
  const lampKeys = ['dimmer', 'kelvin', 'beamDegrees', 'tiltDegrees', 'diffusionStops', 'relativeOutput', 'inputWatts'] as const;
  if (lampKeys.some(key => patch[key] !== undefined)) {
    if (source.role !== 'light' || !source.lamp) return invalid();
    const lamp = {...workspaceRecord(source.lamp)};
    if (patch.dimmer !== undefined) lamp.dimmer = number(patch.dimmer, 0, 1);
    if (patch.kelvin !== undefined) lamp.kelvin = number(patch.kelvin, 1000, 25000);
    if (patch.beamDegrees !== undefined) lamp.beamDegrees = number(patch.beamDegrees, 1, 179);
    if (patch.tiltDegrees !== undefined) lamp.tiltDegrees = number(patch.tiltDegrees, -90, 90);
    if (patch.diffusionStops !== undefined) lamp.diffusionStops = number(patch.diffusionStops, 0, 16);
    if (patch.relativeOutput !== undefined) lamp.relativeOutput = number(patch.relativeOutput, 0, 1000);
    if (patch.inputWatts === null) delete lamp.inputWatts;
    else if (patch.inputWatts !== undefined) lamp.inputWatts = number(patch.inputWatts, 0, 1000000);
    // Configuration edits detach a measured optical reference. Dimming, pose,
    // diffusion and electrical planning keep it, exactly as the native model.
    if ((patch.kelvin !== undefined && patch.kelvin !== (source.lamp as WorkspaceRecord).kelvin)
      || (patch.beamDegrees !== undefined && patch.beamDegrees !== (source.lamp as WorkspaceRecord).beamDegrees)) delete lamp.photometry;
    next.lamp = lamp;
  }
  values[index] = next; rig.elements = values; rigFeatures(rig); return finish(envelope, doc);
}
export function deleteLight(envelope: WorkspaceEnvelope, setupID: string, lightID: string): WorkspaceEnvelope {
  const doc = editable(envelope), value = setup(doc, setupID), rig = lighting(value), values = rows(rig.elements), index = values.findIndex(row => sameID(workspaceRecord(row.object).id, lightID));
  if (index < 0) return invalid();
  rig.elements = values.filter((_, i) => i !== index); rigFeatures(rig);
  return finish(envelope, doc);
}

/** Native calculated optics affect the displayed angle only. The stored manual
 * fieldOfView remains untouched. No sensor/lens/body is inferred from a name. */
export function workspaceCameraFieldOfView(camera: WorkspaceObject, override?: WorkspaceRecord): number {
  const settings = override ?? (camera.filmEquipment as WorkspaceRecord | undefined)?.camera as WorkspaceRecord | undefined;
  if (settings?.fovMode === 'calculated' && ['prime', 'zoom'].includes(String(settings.lensType))) {
    const sensor = settings.sensor as WorkspaceRecord | undefined, focal = settings.focalLengthMM;
    if (sensor && typeof sensor.widthMM === 'number' && typeof focal === 'number' && Number.isFinite(sensor.widthMM) && Number.isFinite(focal) && sensor.widthMM >= .1 && sensor.widthMM <= 100 && focal >= 1 && focal <= 2000) return 2 * Math.atan(sensor.widthMM / (2 * focal)) * 180 / Math.PI;
  }
  return typeof camera.fieldOfView === 'number' ? camera.fieldOfView : 60;
}

// Explicitly named aliases keep callers readable beside floor operations.
export {addSetup as addWorkspaceSetup, updateSetup as updateWorkspaceSetup, deleteSetup as deleteWorkspaceSetup,
  addShot as addWorkspaceShot, updateShot as updateWorkspaceShot, deleteShot as deleteWorkspaceShot,
  addCamera as addWorkspaceCamera, updateCamera as updateWorkspaceCamera, deleteCamera as deleteWorkspaceCamera,
  addLight as addWorkspaceLight, updateLight as updateWorkspaceLight, deleteLight as deleteWorkspaceLight};
