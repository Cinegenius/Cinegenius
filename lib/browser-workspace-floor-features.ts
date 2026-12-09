import catalog from './work-team-document-catalog.json' with {type:'json'};
import type {WorkspaceEnvelope,WorkspaceFloor,WorkspaceRecord} from './browser-workspace-document';

const order=['floorplan-map-reference-v1','floorplan-sketch-openings-v1','floorplan-light-environment-v1','lighting-photometry-v1','floor-catalog-v2','cable-color-v1','outdoor-geometry-v1','film-equipment-v1','camera-sensor-v1','film-production-planning-v1','film-stunt-planning-v1','shot-lists-v1','rooms-v1','unscaled-room-group-v1','solar-world-anchor-v1'];
const catalogV2=new Set(catalog.PlanObjectKind.slice(catalog.PlanObjectKind.indexOf('roundTable')));
const planning=new Set(['filmProductionMotorhome','filmCateringTruck','filmBaseTruck','filmGripTruck','filmLightingTruck','filmCameraTruck','filmSoundVehicle','filmArtTruck','filmPropsVehicle','filmCastTrailer','filmCrewMinibus','filmSFXVehicle','filmSafetyArea']);
const stunts=new Set(['filmCrashMarker','filmLandingMat','filmExplosionMarker','filmFireMarker','filmSmokeMarker','filmRainMarker','filmAssemblyPoint']);
const record=(value:unknown)=>(value??{}) as WorkspaceRecord;
/** Feature tags are content requirements, not a user-editable checkbox. Keep
 * accepted newer features unchanged when their preserved fields are untouched. */
export function refreshWorkspaceFloorFeatures(envelope: WorkspaceEnvelope,floor: WorkspaceFloor): WorkspaceEnvelope {
  const needed=new Set<string>(),state=floor.editorState;
  let body=false;
  if(state?.mapReference)needed.add('floorplan-map-reference-v1');
  for(const object of floor.objects??[]) {
    const equipment=record(object.filmEquipment),camera=record(equipment.camera),environment=record(object.environment);
    if(object.sketchOpening)needed.add('floorplan-sketch-openings-v1');
    if(object.environment)needed.add('floorplan-light-environment-v1');
    if(record(record(environment.practical).lamp).photometry)needed.add('lighting-photometry-v1');
    if(catalogV2.has(object.kind))needed.add('floor-catalog-v2');
    if(object.geometry)needed.add('outdoor-geometry-v1');
    if(object.filmEquipment)needed.add('film-equipment-v1');
    if(record(equipment.cable).color)needed.add('cable-color-v1');
    if(camera.sensor||camera.fovMode)needed.add('camera-sensor-v1');
    if(camera.body)body=true;
    if(planning.has(object.kind))needed.add('film-production-planning-v1');
    if(stunts.has(object.kind)||object.kind==='filmSafetyArea'&&object.geometry)needed.add('film-stunt-planning-v1');
  }
  if((state?.shotLists as unknown[]|undefined)?.length||state?.shots.some(s=>s.listID))needed.add('shot-lists-v1');
  if(state?.rooms?.length)needed.add('rooms-v1');
  if(state?.sketchGroup)needed.add('unscaled-room-group-v1');
  if(record(state?.sun).anchor||record(state?.sun).sketchAnchor)needed.add('solar-world-anchor-v1');
  const unknown=(floor.requiredFeatures??[]).filter(feature=>!order.includes(feature));
  const features=[...order.filter(feature=>needed.has(feature)),...unknown];
  const next={...floor,schemaVersion:state?.sketchGroup?6:features.length?5:Math.min(4,floor.schemaVersion),requiredFeatures:features};
  // Older portable writers omit an empty feature field; preserve that choice.
  if(!features.length&&!Object.hasOwn(floor,'requiredFeatures'))delete (next as WorkspaceFloor).requiredFeatures;
  return {...envelope,document:next,requiredFeatures:[...new Set(['floorplan-v1',...features,...(body?['camera-bodies-v1']:[])])].sort()};
}
