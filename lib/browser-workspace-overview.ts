import {WorkspaceEditError, workspaceRecord, type WorkspaceEnvelope, type WorkspaceRecord} from './browser-workspace-document';

/** Read-only projections of validated portable documents. No new document kind,
 * saved data or manufacturing/photometry assumptions are introduced here. */
export type WorkspaceSceneSummary = {
  episode: string; scene: string; shotIDs: string[]; setupIDs: string[];
  cameraViewCount: number; logicalShotCount: number;
};
export type WorkspacePackCategory = 'camera' | 'light' | 'grip' | 'support';
export type WorkspacePackItem = {
  key: string; category: WorkspacePackCategory; kind: string; label: string;
  configuration: WorkspaceRecord; perSetup: {setupID: string; count: number}[];
  maximumPerSetup: number; placedCount: number;
};
export type WorkspaceSetupSummary = {
  id: string; title: string; shotIDs: string[]; cameraCount: number;
  lightCount: number; enabledLightCount: number;
  enabledKnownInputWatts: number; enabledUnknownInputWattsCount: number;
};
export type WorkspaceProductionOverview = {
  scenes: WorkspaceSceneSummary[]; setups: WorkspaceSetupSummary[];
  packItems: WorkspacePackItem[]; cameraViewCount: number; logicalShotCount: number;
};

const rows = (value: unknown): WorkspaceRecord[] => {
  if (!Array.isArray(value)) throw new WorkspaceEditError('invalid');
  return value.map(workspaceRecord);
};
const value = (text: unknown): string => typeof text === 'string' ? text : '';
const id = (input: unknown): string => value(input).toUpperCase();
function source(envelope: WorkspaceEnvelope): WorkspaceRecord {
  if (envelope.format !== 'cinegenius.shotmaker' || envelope.version !== 1) throw new WorkspaceEditError('unsupported');
  const doc = workspaceRecord(envelope.document);
  rows(doc.setups); rows(doc.shots); return doc;
}
// Key order must not split identical stored configurations into separate rows.
function stable(input: unknown): string {
  if (input === null || typeof input !== 'object') return JSON.stringify(input) ?? 'null';
  if (Array.isArray(input)) return '[' + input.map(stable).join(',') + ']';
  return '{' + Object.keys(input).sort().map(key => JSON.stringify(key) + ':' + stable((input as WorkspaceRecord)[key])).join(',') + '}';
}
function logicalCount(shots: WorkspaceRecord[]): number {
  return new Set(shots.map(shot => typeof shot.simultaneousGroupID === 'string'
    ? 'group:' + id(shot.simultaneousGroupID) : 'shot:' + id(shot.id))).size;
}
function cameraConfiguration(marker: WorkspaceRecord): WorkspaceRecord {
  const equipment = marker.filmEquipment === undefined ? {} : workspaceRecord(marker.filmEquipment);
  // A recorded camera/lens/body snapshot distinguishes actual equipment. Pose,
  // labels and manual view angles do not create additional packing variants.
  return equipment.camera === undefined ? {} : workspaceRecord(equipment.camera);
}

/** Material quantities are maxima for sequential setups, not a claim that every
 * shot must be equipped simultaneously. placedCount is separately named. Hidden
 * or disabled placed equipment is retained in the packing plan. */
export function workspaceProductionOverview(envelope: WorkspaceEnvelope): WorkspaceProductionOverview {
  const doc = source(envelope), shots = rows(doc.shots), setups = rows(doc.setups);
  const scenes = new Map<string, WorkspaceSceneSummary>(), pack = new Map<string, WorkspacePackItem>();
  const add = (category: WorkspacePackCategory, kind: string, label: string, configuration: WorkspaceRecord, setupID: string, count = 1) => {
    const key = stable([category, kind, configuration]);
    let item = pack.get(key);
    if (!item) {item = {key, category, kind, label, configuration, perSetup: [], maximumPerSetup: 0, placedCount: 0}; pack.set(key, item);}
    let placement = item.perSetup.find(row => row.setupID === setupID);
    if (!placement) {placement = {setupID, count: 0}; item.perSetup.push(placement);}
    placement.count += count; item.placedCount += count;
    item.maximumPerSetup = Math.max(item.maximumPerSetup, placement.count);
  };
  for (const shot of shots) {
    const episode = value(shot.episode), scene = value(shot.scene), key = stable([episode, scene]);
    let summary = scenes.get(key);
    if (!summary) {summary = {episode, scene, shotIDs: [], setupIDs: [], cameraViewCount: 0, logicalShotCount: 0}; scenes.set(key, summary);}
    summary.shotIDs.push(value(shot.id)); summary.cameraViewCount++;
    if (!summary.setupIDs.includes(value(shot.setupID))) summary.setupIDs.push(value(shot.setupID));
  }
  for (const summary of scenes.values()) {
    const selected = new Set(summary.shotIDs.map(id));
    summary.logicalShotCount = logicalCount(shots.filter(shot => selected.has(id(shot.id))));
  }
  const setupSummaries = setups.map(setup => {
    const setupID = value(setup.id), cameras = rows(setup.cameras);
    const elements = setup.lighting === undefined ? [] : rows(workspaceRecord(setup.lighting).elements);
    const summary: WorkspaceSetupSummary = {id: setupID, title: value(setup.title), shotIDs: shots.filter(shot => id(shot.setupID) === id(setupID)).map(shot => value(shot.id)), cameraCount: cameras.filter(marker=>marker.kind==='camera').length,
      lightCount: 0, enabledLightCount: 0, enabledKnownInputWatts: 0, enabledUnknownInputWattsCount: 0};
    for (const marker of cameras) add('camera', value(marker.kind), value(marker.label), cameraConfiguration(marker), setupID);
    for (const element of elements) {
      const marker = workspaceRecord(element.object), kind = value(marker.kind), role = value(element.role);
      if (role === 'light') {
        const lamp = workspaceRecord(element.lamp), configuration: WorkspaceRecord = {};
        // These fields describe the physical unit and fitted optics. CCT,
        // dimmer, position and exposure are instructions, not extra units.
        for (const key of ['fixtureID','technology','form','modifier','modifierID','sourceWatts','gridDegrees','filling']) if (lamp[key] !== undefined) configuration[key] = lamp[key];
        if (typeof lamp.fixtureID !== 'string') {configuration.ownLabel = value(marker.label); configuration.width = marker.width; configuration.depth = marker.depth;}
        add('light', kind, value(marker.label), configuration, setupID);
        summary.lightCount++;
        if (element.enabled === true) {
          summary.enabledLightCount++;
          if (typeof lamp.inputWatts === 'number' && Number.isFinite(lamp.inputWatts) && lamp.inputWatts >= 0) summary.enabledKnownInputWatts += lamp.inputWatts;
          else summary.enabledUnknownInputWattsCount++;
        }
      } else if (!['wall','tree'].includes(role)) {
        const configuration: WorkspaceRecord = {role, width: marker.width, depth: marker.depth, verticalSizeMetres: element.verticalSizeMetres};
        if (element.grip !== undefined) configuration.grip = element.grip;
        add('grip', kind, value(marker.label), configuration, setupID);
      }
      if (element.support !== undefined) {
        const support = workspaceRecord(element.support);
        if (typeof support.count !== 'number' || !Number.isInteger(support.count) || support.count < 1 || support.count > 4) throw new WorkspaceEditError('invalid');
        add('support', value(support.kind), '', {kind: support.kind}, setupID, support.count);
      }
    }
    return summary;
  });
  return {scenes: [...scenes.values()], setups: setupSummaries, packItems: [...pack.values()], cameraViewCount: shots.length, logicalShotCount: logicalCount(shots)};
}

/** CSV headers are supplied by the translated UI. Every cell is escaped,
 * including spreadsheet-formula prefixes after whitespace/control characters. */
export function workspaceCSV(rows: readonly (readonly unknown[])[]): string {
  const cell = (input: unknown): string => {
    let text = input === undefined || input === null ? '' : String(input);
    if (/^[\s\u0000-\u001f\u007f-\u009f]*[=+\-@]/u.test(text)) text = "'" + text;
    return '"' + text.replaceAll('"', '""') + '"';
  };
  return '\uFEFF' + rows.map(row => row.map(cell).join(',')).join('\r\n') + '\r\n';
}
export function workspaceShotRows(envelope: WorkspaceEnvelope): string[][] {
  const doc = source(envelope), setups = rows(doc.setups);
  return rows(doc.shots).map(shot => [value(shot.episode), value(shot.scene), value(shot.number), value(shot.description),
    value(setups.find(setup => id(setup.id) === id(shot.setupID))?.title), value(shot.cameraName), value(shot.size), value(shot.movement), value(shot.notes)]);
}
