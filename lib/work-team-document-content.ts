import catalog from './work-team-document-catalog.json' with {type:'json'};
import lightingCatalog from './work-team-document-lighting-catalog.json' with {type:'json'};
import cameraBodyCatalog from './work-team-document-camera-body-catalog.json' with {type:'json'};
import {teamDocumentFormat} from './work-team-document-types';
import {parseTeamDocumentJSON} from './work-team-document-json';
import {TEAM_PHOTOMETRY_FEATURE,teamPhotometryRegistry} from './work-team-document-photometry';

type Row=Record<string,unknown>;
type Check=(value:unknown)=>void;
type Point={x:number;z:number};
const fail=():never=>{throw new Error('invalid');};
const requireValue=(condition:unknown):void=>{if(!condition)fail();};
const row=(value:unknown):Row=>{if(!value||typeof value!=='object'||Array.isArray(value))return fail();return value as Row;};
const rows=(value:unknown)=>(value??[]) as Row[];
const absent=(value:unknown)=>value===undefined||value===null;
const maybe=(check:Check):Check=>value=>{if(!absent(value))check(value);};
// Newly supported portable fields must survive the native typed roundtrip:
// optional values are omitted, never represented by an explicit JSON null.
const optional=(check:Check):Check=>value=>{if(value!==undefined)check(value);};
const num=(min=-Number.MAX_VALUE,max=Number.MAX_VALUE):Check=>value=>requireValue(typeof value==='number'&&Number.isFinite(value)&&value>=min&&value<=max);
const integer=(min:number,max=Number.MAX_SAFE_INTEGER):Check=>value=>{num(min,max)(value);requireValue(Number.isSafeInteger(value));};
const choice=(values:readonly unknown[]):Check=>value=>requireValue(values.includes(value));
const bool:Check=value=>requireValue(typeof value==='boolean');
const uuid:Check=value=>requireValue(typeof value==='string'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value));
const id=(value:unknown)=>String(value).toLowerCase();
const segmenter=new Intl.Segmenter('und',{granularity:'grapheme'});
const boundedGraphemes=(value:string,max:number)=>{
 let count=0;const segments=segmenter.segment(value)[Symbol.iterator]();while(!segments.next().done){if(++count>max)fail();}
};
const text=(max:number,min=0,clean=false):Check=>value=>{
 requireValue(typeof value==='string');const s=value as string;
 boundedGraphemes(s,max);requireValue(!min||s.trim().length>=min);
 if(clean)requireValue(s===s.trim()&&!/[\u0000-\u001f\u007f-\u009f]/.test(s));
};
const list=(check:Check,max:number,min=0):Check=>value=>{requireValue(Array.isArray(value)&&(value as unknown[]).length>=min&&(value as unknown[]).length<=max);for(const item of value as unknown[])check(item);};
const shape=(fields:Record<string,Check>,after?:(value:Row)=>void):Check=>value=>{
 const object=row(value);requireValue(Object.keys(object).every(key=>Object.hasOwn(fields,key)));
 for(const [key,check] of Object.entries(fields))check(object[key]);after?.(object);
};
const unique=(values:Row[],key='id')=>{const ids=values.map(v=>id(v[key]));requireValue(new Set(ids).size===ids.length);return new Set(ids);};
const angle:Check=value=>{num(0,360)(value);requireValue(value!==360);};
const point=shape({x:num(-10_000,10_000),z:num(-10_000,10_000)});
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
const cross=(a:Point,b:Point,c:Point)=>(b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x);

/** Small bounded polygons only; reject crossed edges and degenerate contours. */
function contour(points:Point[],polygon:boolean,epsilon:number,metric=false) {
 const on=(a:Point,b:Point,p:Point)=>Math.abs(cross(a,b,p))<=epsilon&&p.x>=Math.min(a.x,b.x)-epsilon&&p.x<=Math.max(a.x,b.x)+epsilon&&p.z>=Math.min(a.z,b.z)-epsilon&&p.z<=Math.max(a.z,b.z)+epsilon;
 const intersects=(a:Point,b:Point,c:Point,d:Point)=>{
  const x=cross(a,b,c),y=cross(a,b,d),z=cross(c,d,a),w=cross(c,d,b);
  return (x>epsilon&&y< -epsilon||x< -epsilon&&y>epsilon)&&(z>epsilon&&w< -epsilon||z< -epsilon&&w>epsilon)||on(a,b,c)||on(a,b,d)||on(c,d,a)||on(c,d,b);
 };
 const count=polygon?points.length:points.length-1;let area=0;
 for(let i=0;i<count;i++){
  const a=points[i],b=points[(i+1)%points.length],length=distance(a,b);
  requireValue(metric?length>=0.05-epsilon&&length<=100+epsilon:length>epsilon);
  if(!polygon)continue;
  const c=points[(i+2)%points.length];area+=(a.x-points[0].x)*(b.z-points[0].z)-(b.x-points[0].x)*(a.z-points[0].z);
  if(Math.abs(cross(a,b,c))<=epsilon)requireValue((a.x-b.x)*(c.x-b.x)+(a.z-b.z)*(c.z-b.z)<=epsilon);
  for(let j=i+1;j<count;j++){if(j===i+1||i===0&&j===count-1)continue;requireValue(!intersects(a,b,points[j],points[(j+1)%points.length]));}
 }
 if(polygon)requireValue(Math.abs(area)>epsilon);
 if(metric){const xs=points.map(p=>p.x),zs=points.map(p=>p.z),w=Math.max(...xs)-Math.min(...xs),h=Math.max(...zs)-Math.min(...zs);requireValue(w>=0.05-epsilon&&h>=0.05-epsilon&&w<=100+epsilon&&h<=100+epsilon);}
}
function data(value:unknown,max:number):Buffer {
 requireValue(typeof value==='string'&&value.length>0&&value.length<=4*Math.ceil(max/3));
 const s=value as string;requireValue(s.length%4===0&&/^[A-Za-z0-9+/]*={0,2}$/.test(s));
 const bytes=Buffer.from(s,'base64');requireValue(bytes.length>0&&bytes.length<=max&&bytes.toString('base64')===s);return bytes;
}
function templateBytes(value:unknown,isPDF:boolean) {
 const bytes=data(value,12_000_000);
 if(isPDF){requireValue(bytes.subarray(0,5).toString('ascii')==='%PDF-');return bytes.length;}
 // Preserve the selected Apple-readable original. These are container checks;
 // the native importer must additionally decode the asset before persisting.
 const hex=bytes.subarray(0,12).toString('hex'),ascii=bytes.subarray(0,16).toString('latin1');
 requireValue(hex.startsWith('89504e470d0a1a0a')||hex.startsWith('ffd8ff')||/^GIF8[79]a/.test(ascii)||hex.startsWith('49492a00')||hex.startsWith('4d4d002a')||ascii.startsWith('BM')||ascii.startsWith('RIFF')&&ascii.slice(8,12)==='WEBP'||ascii.slice(4,8)==='ftyp'&&/^(heic|heix|hevc|hevx|mif1|msf1|avif|avis)$/.test(ascii.slice(8,12))||hex.startsWith('0000000c6a5020200d0a870a'));
 return bytes.length;
}

const boundedID:Check=value=>requireValue(typeof value==='string'&&/^[a-z0-9][a-z0-9-]{0,99}$/.test(value));
const bodyText:Check=value=>{
 text(100,1,true)(value);requireValue(!/\p{Cf}/u.test(value as string));
};
const cameraBody=shape({type:choice(cameraBodyCatalog.types),manufacturer:optional(bodyText),model:optional(bodyText),catalogID:optional(boundedID)},v=>{
 requireValue(v.model===undefined||v.manufacturer!==undefined);
 requireValue(v.catalogID===undefined||v.manufacturer!==undefined&&v.model!==undefined);
 const known=cameraBodyCatalog.bodies.find(body=>body.id===v.catalogID);
 if(known)requireValue(v.type===known.type&&v.manufacturer===known.manufacturer&&v.model===known.model);
});
const sensor=shape({cameraID:maybe(boundedID),modeID:maybe(boundedID),revision:maybe(boundedID),cameraModel:maybe(text(100,1,true)),recordingMode:maybe(text(100,1,true)),widthMM:num(0.1,100),heightMM:num(0.1,100)},v=>{
 const ids=[v.cameraID,v.modeID,v.revision];requireValue(ids.every(absent)||ids.every(x=>!absent(x)));
});
const camera=shape({catalogID:maybe(boundedID),manufacturer:maybe(text(100,1,true)),series:maybe(text(100,1,true)),focalLengthMM:maybe(num(1,2000)),lensType:maybe(choice(catalog.FilmPlanLensType)),sensor:maybe(sensor),fovMode:maybe(choice(catalog.FilmPlanFOVMode)),body:optional(cameraBody)},v=>{
 requireValue(absent(v.series)||!absent(v.manufacturer));requireValue(absent(v.catalogID)||!absent(v.manufacturer)&&!absent(v.series));
 requireValue(absent(v.fovMode)||!absent(v.sensor)&&!absent(v.focalLengthMM)&&['prime','zoom'].includes(String(v.lensType)));
 const lens=catalog.lenses.find(lens=>lens.id===v.catalogID);if(lens)requireValue(v.manufacturer===lens.manufacturer&&v.series===lens.title&&(absent(v.focalLengthMM)||lens.focalLengthsMM.includes(Number(v.focalLengthMM)))&&(absent(v.lensType)||v.lensType==='prime'));
 if(!absent(v.fovMode)){const fov=2*Math.atan(Number(row(v.sensor).widthMM)/(2*Number(v.focalLengthMM)))*180/Math.PI;num(1,179)(fov);}
});
const cable=shape({type:maybe(choice(catalog.FilmPlanCableType)),customType:maybe(text(100,1,true)),connector:maybe(choice(catalog.FilmPlanConnector)),customConnector:maybe(text(100,1,true)),currentAmps:maybe(choice(catalog.FilmPlanCurrent)),voltage:maybe(choice(catalog.FilmPlanVoltage)),color:maybe(choice(catalog.FilmPlanCableColor))},v=>{
 requireValue((v.type==='custom')===!absent(v.customType));requireValue((v.connector==='custom')===!absent(v.customConnector));
});
const equipment=shape({version:choice([1]),cable:maybe(cable),camera:maybe(camera),craneArmLengthMetres:maybe(num(0.1,100))});
const lightText:Check=value=>{
 requireValue(typeof value==='string');const s=value as string;
 requireValue(s.length>0&&!/[\p{Cc}\p{Cf}]/u.test(s));
 boundedGraphemes(s,100);
};
const photometry=shape({version:choice([1]),profileID:value=>requireValue(typeof value==='string'&&value===value.trim()&&/^[a-z0-9][a-z0-9-]{0,95}$/.test(value)),profileSHA256:value=>requireValue(typeof value==='string'&&value.length===64&&/^[0-9a-f]{64}$/.test(value))});
const lamp=shape({fixtureID:optional(lightText),modifierID:optional(lightText),photometry:optional(photometry),technology:choice(lightingCatalog.technology),form:choice(lightingCatalog.form),modifier:choice(lightingCatalog.modifier),sourceWatts:optional(num(0,1_000_000)),inputWatts:optional(num(0,1_000_000)),relativeOutput:num(0,1000),dimmer:num(0,1),kelvin:num(1000,25000),beamDegrees:num(1,179),tiltDegrees:num(-90,90),gridDegrees:optional(num(1,179)),diffusionStops:num(0,16),filling:optional(choice(lightingCatalog.filling))},v=>{
 requireValue(v.filling===undefined||['balloon','mattress','lantern'].includes(String(v.form)));
 if(v.photometry!==undefined)requireValue(teamPhotometryRegistry.matches(v));
});
const aperture=shape({state:choice(['open','closed','glazed']),bottomMetres:num(0,100),heightMetres:num(0.05,100),transmission:num(0,1)},v=>{
 requireValue(Number(v.bottomMetres)+Number(v.heightMetres)<=100&&(v.state!=='open'||v.transmission===1)&&(v.state!=='closed'||v.transmission===0));
});
const environment=shape({version:choice([1]),aperture:optional(aperture),obstacle:optional(shape({heightMetres:num(0.05,100),shape:choice(['box','cylinder'])})),practical:optional(shape({heightMetres:num(0,100),enabled:bool,lamp}))},v=>{
 requireValue(['aperture','obstacle','practical'].filter(key=>Object.hasOwn(v,key)).length===1);
});
const geometry=shape({version:choice([1]),kind:choice(catalog.PlanGeometryKind),points:list(shape({x:num(-0.5,0.5),z:num(-0.5,0.5)}),64,2)},v=>{
 const points=v.points as Point[];requireValue(v.kind!=='polygon'||points.length>=3);contour(points,v.kind==='polygon',1e-12);
});
const cameraKinds=['camera','cameraCrane','steadicam','gimbal','drone','cameraTripod','shoulderRig'];
const catalogV2=catalog.PlanObjectKind.slice(catalog.PlanObjectKind.indexOf('roundTable'));
const planning=['filmProductionMotorhome','filmCateringTruck','filmBaseTruck','filmGripTruck','filmLightingTruck','filmCameraTruck','filmSoundVehicle','filmArtTruck','filmPropsVehicle','filmCastTrailer','filmCrewMinibus','filmSFXVehicle','filmSafetyArea'];
const stunt=['filmCrashMarker','filmLandingMat','filmExplosionMarker','filmFireMarker','filmSmokeMarker','filmRainMarker','filmAssemblyPoint'];
const outdoor=[...catalogV2.slice(catalogV2.indexOf('cableBridge')),...planning,...stunt,'filmMakeupVehicle','filmCostumeVehicle','filmToiletVehicle','filmBoomLift','filmScissorLift','animalDog','animalCat','animalHorse','animalCow','animalSheep','animalBird','outdoorTree','outdoorHedge','outdoorRock','vehicleCar','vehicleVan','powerGenerator','powerDistributor','productionTent','productionGate','personMarker','manualWind','cableRoute','fenceRoute','movementPath','areaZone'];
// Native portable UUID encoding is uppercase. Accepting another spelling in a
// new binding would pass a typed decode but fail its lossless JSON roundtrip.
const portableBindingUUID:Check=value=>{uuid(value);requireValue(value===String(value).toUpperCase());};
const sketchOpening=shape({version:choice([1]),groupID:portableBindingUUID,roomID:portableBindingUUID,edgeIndex:integer(0,23)},v=>requireValue(id(v.groupID)!==id(v.roomID)));
const planObject=shape({id:uuid,kind:choice(catalog.PlanObjectKind),center:point,width:num(),depth:num(),rotation:num(-36000,36000),label:text(100),note:text(500),isHidden:maybe(bool),sourceID:maybe(uuid),openingStyle:maybe(choice(catalog.PlanOpeningStyle)),openingReversed:maybe(bool),fieldOfView:maybe(num(1,179)),geometry:maybe(geometry),filmEquipment:maybe(equipment),environment:optional(environment),sketchOpening:optional(sketchOpening)},v=>{
 const kind=String(v.kind),g=absent(v.geometry)?null:row(v.geometry),e=absent(v.filmEquipment)?null:row(v.filmEquipment);
 const bound=v.sketchOpening!==undefined,size=bound?num(2**-1022,30_000):num(0.05,100);size(v.width);size(v.depth);
 if(bound){
  requireValue(lightingCatalog.apertureKinds.includes(kind)&&v.sourceID===undefined&&v.geometry===undefined&&v.filmEquipment===undefined);
  // Portable native originals encode these defaults explicitly; null/omission
  // would be changed by the typed roundtrip. Keep legacy objects unchanged.
  bool(v.isHidden);bool(v.openingReversed);choice(catalog.PlanOpeningStyle)(v.openingStyle);num(1,179)(v.fieldOfView);
 }
 if(v.environment!==undefined){const env=row(v.environment);
  if(env.aperture!==undefined)requireValue(lightingCatalog.apertureKinds.includes(kind));
  if(env.obstacle!==undefined)requireValue(lightingCatalog.obstacleKinds.includes(kind)&&(row(env.obstacle).shape!=='cylinder'||v.width===v.depth));
  if(env.practical!==undefined)requireValue(lightingCatalog.practicalKinds.includes(kind));
 }
 if(outdoor.includes(kind))requireValue(absent(v.sourceID));if(['roundTable','standingTable','stool'].includes(kind))requireValue(v.width===v.depth);
 if(e){requireValue(absent(e.cable)||kind==='cableRoute');requireValue(absent(e.camera)||cameraKinds.includes(kind));requireValue(absent(e.craneArmLengthMetres)||kind==='cameraCrane');}
 if(kind==='filmSafetyArea')requireValue(g?g.kind==='polygon':v.width===v.depth);
 else if(['cableRoute','fenceRoute','movementPath','areaZone'].includes(kind))requireValue(g?.kind===(kind==='areaZone'?'polygon':'polyline'));
 else requireValue(!g);
 if(g){const center=v.center as Point,angle=Number(v.rotation)*Math.PI/180;for(const p of g.points as Point[]){const x=p.x*Number(v.width),z=p.z*Number(v.depth);point({x:center.x+x*Math.cos(angle)-z*Math.sin(angle),z:center.z+x*Math.sin(angle)+z*Math.cos(angle)});}}
});
const segment=shape({id:uuid,kind:choice(['wall','door','window','opening']),start:point,end:point},v=>num(0.01,1000)(distance(v.start as Point,v.end as Point)));
const floor=shape({source:choice(['sensor','example','manual']),segments:list(segment,10000)},v=>{const segments=rows(v.segments);unique(segments);requireValue(segments.some(s=>s.kind==='wall')||v.source==='manual'&&segments.length===0);});
const details=shape({locationName:text(160),author:text(100),eventDate:text(10),eventTime:text(5),notes:text(2000)},v=>{
 if(v.eventTime)requireValue(/^([01]\d|2[0-3]):[0-5]\d$/.test(String(v.eventTime)));
 if(v.eventDate){const value=String(v.eventDate);requireValue(/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value);}
});
const roomFields={id:uuid,name:text(100),kind:choice(catalog.PlanRoomKind),points:list(point,24,3)};
const room=shape({version:choice([1]),...roomFields},v=>contour(v.points as Point[],true,1e-7,true));
const sketchRoom=shape(roomFields,v=>contour(v.points as Point[],true,1e-7));
const calibration=shape({version:choice([1]),origin:choice(['known-edge']),metresPerDrawingUnit:num(Number.MIN_VALUE),pivot:point});
const sketchGroup=shape({version:choice([1]),id:uuid,rooms:list(sketchRoom,50,1),calibration:maybe(calibration)},v=>{
 const ids=unique(rows(v.rooms));requireValue(!ids.has(id(v.id)));
 if(!absent(v.calibration)){const c=row(v.calibration),pivot=c.pivot as Point;for(const r of rows(v.rooms)){const points=(r.points as Point[]).map(p=>({x:pivot.x+(p.x-pivot.x)*Number(c.metresPerDrawingUnit),z:pivot.z+(p.z-pivot.z)*Number(c.metresPerDrawingUnit)}));points.forEach(point);contour(points,true,1e-7,true);}}
});
const sun=shape({instant:num(),latitude:num(-90,90),longitude:num(-180,180),timeZoneID:text(100,1),trueNorthDegrees:angle,visible:maybe(bool),anchor:maybe(point),sketchAnchor:maybe(shape({sketchGroupID:uuid,drawingPoint:point}))},v=>{
 requireValue(absent(v.anchor)||absent(v.sketchAnchor));requireValue(String(v.timeZoneID).includes('/'));
 try{new Intl.DateTimeFormat('en',{timeZone:String(v.timeZoneID)});}catch{fail();}
 const year=new Date((Number(v.instant)+978307200)*1000).getUTCFullYear();requireValue(year>=1901&&year<=2099);
});
const template=shape({id:uuid,name:text(200,1),originalData:value=>{data(value,12_000_000);},isPDF:bool,page:integer(0,999),pixelWidth:num(1,30000),pixelHeight:num(1,30000),center:point,displayWidth:num(0.05,1000),rotation:num(-36000,36000),opacity:num(0,1),locked:bool,hidden:bool,calibrationStart:maybe(shape({x:num(0,1),z:num(0,1)})),calibrationEnd:maybe(shape({x:num(0,1),z:num(0,1)})),knownLength:maybe(num(0.01,1000))},v=>{
 requireValue(Number(v.pixelWidth)*Number(v.pixelHeight)<=80_000_000&&Number(v.displayWidth)*Number(v.pixelHeight)/Number(v.pixelWidth)<=2000);
 templateBytes(v.originalData,v.isPDF===true);
 const optional=[v.calibrationStart,v.calibrationEnd,v.knownLength];requireValue(optional.every(absent)||optional.every(x=>!absent(x)));
 if(!absent(v.knownLength)){const a=v.calibrationStart as Point,b=v.calibrationEnd as Point;requireValue(distance(a,b)>0.0001&&Math.abs(Number(v.displayWidth)*Math.hypot(b.x-a.x,(b.z-a.z)*Number(v.pixelHeight)/Number(v.pixelWidth))-Number(v.knownLength))<0.00001);}
});
// Native37 PlanMapReference: selected geometry only, never provider tiles/URLs.
const mapReferenceFeature='floorplan-map-reference-v1';
const projectedY=(latitude:number)=>0.5-Math.log(Math.tan(Math.PI/4+latitude*Math.PI/360))/(2*Math.PI);
const mapReference=shape({version:choice([1]),projection:choice(['web-mercator-local-v1']),latitude:num(-85,85),longitude:num(-180,180),widthMetres:num(0.05,1000),heightMetres:num(0.05,2000),center:point,rotation:angle,opacity:num(0,1),hidden:bool},v=>{
 requireValue(v.longitude!==180);
 const center=v.center as Point,width=Number(v.widthMetres),height=Number(v.heightMetres),angle=Number(v.rotation)*Math.PI/180;
 for(const [x,z] of [[-width/2,-height/2],[width/2,-height/2],[width/2,height/2],[-width/2,height/2]])point({x:center.x+x*Math.cos(angle)-z*Math.sin(angle),z:center.z+x*Math.sin(angle)+z*Math.cos(angle)});
 const metresPerWorld=2*Math.PI*6378137*Math.cos(Number(v.latitude)*Math.PI/180),y=projectedY(Number(v.latitude)),h=height/metresPerWorld,epsilon=64*Number.EPSILON;
 requireValue(Number.isFinite(y)&&Number.isFinite(width/metresPerWorld)&&Number.isFinite(h)&&y-h/2>=projectedY(85)-epsilon&&y+h/2<=projectedY(-85)+epsilon);
});
const planShot=shape({id:uuid,cameraObjectID:uuid,title:text(100,1),note:text(500),listID:maybe(uuid)});
const editor=shape({templates:list(template,2),mapReference:optional(mapReference),sun:maybe(sun),trueNorthDegrees:maybe(angle),shots:list(planShot,200),shotLists:maybe(list(shape({id:uuid,title:text(100,1,true)}),50)),rooms:maybe(list(room,50)),sketchGroup:maybe(sketchGroup)},v=>{
 const templates=rows(v.templates),shots=rows(v.shots),lists=rows(v.shotLists),roomsInPlan=rows(v.rooms),group=absent(v.sketchGroup)?null:row(v.sketchGroup);
 unique(templates);unique(shots);const listIDs=unique(lists),roomIDs=unique(roomsInPlan);requireValue(templates.reduce((sum,t)=>sum+data(t.originalData,12_000_000).length,0)<=12_000_000);
 requireValue(shots.every(s=>!listIDs.has(id(s.id))&&(absent(s.listID)||listIDs.has(id(s.listID)))));
 if(group){requireValue(roomsInPlan.length+rows(group.rooms).length<=50&&!roomIDs.has(id(group.id))&&rows(group.rooms).every(r=>!roomIDs.has(id(r.id))));}
 if(!absent(v.sun)){const s=row(v.sun);if(!absent(s.sketchAnchor))requireValue(group&&id(row(s.sketchAnchor).sketchGroupID)===id(group.id));}
});
// Native31 PlanSketchOpenings: preserve raw topology before mapping the final
// contiguous span through calibration. A binding, never a coordinate guess,
// selects drawing units. All callers have already validated the closed shapes.
function validateSketchOpenings(objects:Row[],group:Row|null) {
 const bound=objects.filter(object=>object.sketchOpening!==undefined);if(!bound.length)return;
 requireValue(group);const actual=group!,roomsByID=new Map(rows(actual.rooms).map(room=>[id(room.id),room]));
 const calibration=absent(actual.calibration)?null:row(actual.calibration);
 const world=(p:Point):Point=>{if(!calibration)return p;const pivot=calibration.pivot as Point,factor=Number(calibration.metresPerDrawingUnit);return {x:pivot.x+(p.x-pivot.x)*factor,z:pivot.z+(p.z-pivot.z)*factor};};
 const tolerance=(points:Point[],length:number)=>128*Number.EPSILON*Math.max(1,Math.abs(length),...points.flatMap(p=>[Math.abs(p.x),Math.abs(p.z)]));
 const spans=new Map<string,[Point,Point]>();
 for(const object of bound){
  const attachment=row(object.sketchOpening),room=roomsByID.get(id(attachment.roomID));
  requireValue(id(attachment.groupID)===id(actual.id)&&room?.kind==='indoor');
  const points=room!.points as Point[],edge=Number(attachment.edgeIndex);requireValue(edge<points.length);
  const key=id(attachment.roomID)+':'+edge;let span=spans.get(key);
  if(!span){
   const count=points.length,a=points[edge],b=points[(edge+1)%count],length=distance(a,b),ux=(b.x-a.x)/length,uz=(b.z-a.z)/length,limit=tolerance(points,length);
   const onLine=(p:Point)=>Math.abs((p.x-a.x)*uz-(p.z-a.z)*ux)<=limit;
   const forward=(first:Point,last:Point)=>(last.x-first.x)*ux+(last.z-first.z)*uz>0;
   let first=edge,last=(edge+1)%count,used=1;
   while(used<count-1){const previous=(first+count-1)%count;if(!onLine(points[previous])||!forward(points[previous],points[first]))break;first=previous;used++;}
   while(used<count-1){const next=(last+1)%count;if(!onLine(points[next])||!forward(points[last],points[next]))break;last=next;used++;}
   span=[world(points[first]),world(points[last])];spans.set(key,span);
  }
  const [start,end]=span,length=distance(start,end);requireValue(Number.isFinite(length)&&length>0);
  const ux=(end.x-start.x)/length,uz=(end.z-start.z)/length,angle=Number(object.rotation)*Math.PI/180;
  const half={x:Math.cos(angle)*Number(object.width)/2,z:Math.sin(angle)*Number(object.width)/2},center=object.center as Point;
  const endpoints=[{x:center.x-half.x,z:center.z-half.z},{x:center.x+half.x,z:center.z+half.z}];
  const represented=distance(endpoints[0],endpoints[1]);requireValue(Number.isFinite(represented)&&represented>0);
  const limit=tolerance([...endpoints,start,end],length);
  for(const p of endpoints){const x=p.x-start.x,z=p.z-start.z,along=x*ux+z*uz;requireValue(Math.abs(x*uz-z*ux)<=limit&&along>=-limit&&along<=length+limit);}
  if(calibration){num(0.05,100)(object.width);requireValue(Number(object.depth)>0&&Number(object.depth)<=100);}
 }
}
const sketchOpeningFeature='floorplan-sketch-openings-v1';
const environmentFeature='floorplan-light-environment-v1';
const cameraBodyFeature='camera-bodies-v1';
const hasCameraBody=(settings:unknown)=>!absent(settings)&&row(settings).body!==undefined;
const objectHasCameraBody=(object:Row)=>!absent(object.filmEquipment)&&hasCameraBody(row(object.filmEquipment).camera);
// SavedFloorPlan.portableFloor rebuilds this exact native order. The outer
// portable feature union is separately sorted; accepting a set here is lossy.
const floorFeatures=[mapReferenceFeature,sketchOpeningFeature,environmentFeature,TEAM_PHOTOMETRY_FEATURE,'floor-catalog-v2','cable-color-v1','outdoor-geometry-v1','film-equipment-v1','camera-sensor-v1','film-production-planning-v1','film-stunt-planning-v1','shot-lists-v1','rooms-v1','unscaled-room-group-v1','solar-world-anchor-v1'];
const baseFeatures={floorplan:'floorplan-v1',shotmaker:'shotmaker-v1'} as const;
const shotFeatures={profiles:'camera-profiles-v1',simultaneous:'simultaneous-shots-v1',movement:'movement-paths-v1',lighting:'shotmaker-lighting-v1',materials:'shotmaker-lighting-materials-v1',supports:'shotmaker-lighting-supports-v1'} as const;

/** Advertise only features understood by this byte validator, never planned native features. */
export function teamDocumentFeatureFormats() {
 const floor=[baseFeatures.floorplan,...floorFeatures,cameraBodyFeature];
 return [
  {kind:'floorplan' as const,formatVersion:1 as const,features:[...floor].sort()},
  {kind:'shotmaker' as const,formatVersion:1 as const,features:[...floor,baseFeatures.shotmaker,...Object.values(shotFeatures)].sort()},
 ];
}
const savedFloor:Check=shape({schemaVersion:integer(1,6),requiredFeatures:maybe(list(choice(floorFeatures),floorFeatures.length)),id:uuid,createdAt:num(),name:text(100,1),localProject:text(100),plan:floor,capturedRoomData:maybe(value=>{data(value,32_000_000);}),locationType:maybe(choice(catalog.PlanLocationType)),documentDetails:maybe(details),revision:maybe(integer(0)),objects:maybe(list(planObject,200)),rotationDegrees:maybe(angle),editorState:maybe(editor)},v=>{
 const objects=rows(v.objects),ids=unique(objects),state=absent(v.editorState)?{}:row(v.editorState),group=absent(state.sketchGroup)?null:row(state.sketchGroup),expected=new Set<string>();
 if(Number(v.schemaVersion)>1)requireValue(!absent(v.revision)&&!absent(v.objects));else requireValue(objects.length===0);
 if(!absent(v.capturedRoomData))requireValue(row(v.plan).source==='sensor');
 validateSketchOpenings(objects,group);
 if(state.mapReference!==undefined)expected.add(mapReferenceFeature);
 if(objects.some(object=>object.sketchOpening!==undefined))expected.add(sketchOpeningFeature);
 if(objects.some(object=>object.environment!==undefined))expected.add(environmentFeature);
 if(objects.some(object=>object.environment!==undefined&&row(object.environment).practical!==undefined&&row(row(row(object.environment).practical).lamp).photometry!==undefined))expected.add(TEAM_PHOTOMETRY_FEATURE);
 for(const object of objects){const kind=String(object.kind),equipment=absent(object.filmEquipment)?null:row(object.filmEquipment);if(catalogV2.includes(kind))expected.add('floor-catalog-v2');if(!absent(object.geometry))expected.add('outdoor-geometry-v1');if(equipment){expected.add('film-equipment-v1');if(!absent(equipment.cable)&&!absent(row(equipment.cable).color))expected.add('cable-color-v1');if(!absent(equipment.camera)){const camera=row(equipment.camera);if(!absent(camera.sensor)||!absent(camera.fovMode))expected.add('camera-sensor-v1');}}if(planning.includes(kind))expected.add('film-production-planning-v1');if(stunt.includes(kind)||kind==='filmSafetyArea'&&!absent(object.geometry))expected.add('film-stunt-planning-v1');}
 if(rows(state.shotLists).length||rows(state.shots).some(s=>!absent(s.listID)))expected.add('shot-lists-v1');if(rows(state.rooms).length)expected.add('rooms-v1');if(group)expected.add('unscaled-room-group-v1');
 if(!absent(state.sun)){const sun=row(state.sun);if(!absent(sun.anchor)||!absent(sun.sketchAnchor))expected.add('solar-world-anchor-v1');}
 const features=(v.requiredFeatures??[]) as string[];requireValue(new Set(features).size===features.length);
 requireValue((v.schemaVersion===6)===!!group);requireValue(Number(v.schemaVersion)<5?expected.size===0&&features.length===0:expected.size>0&&JSON.stringify(features)===JSON.stringify(floorFeatures.filter(f=>expected.has(f))));
 requireValue([...rows(state.rooms),...rows(group?.rooms)].every(r=>!ids.has(id(r.id)))&&(!group||!ids.has(id(group.id))));
});

const profile=shape({id:uuid,name:text(100,1),color:choice(catalog.ShotmakerCameraColor),defaultSettings:maybe(camera)},v=>requireValue(!/[\u0000-\u001f\u007f-\u009f]/.test(String(v.name))));
const setupCameraKinds=[...cameraKinds,'dollyStraight','dollyCurved','cameraMonitor','cameraDolly','cameraSlider'];
const grip=shape({material:choice(['white','silver','black','translucent']),transmission:num(0,1),reflectance:num(0,1),spreadDegrees:num(1,180),tiltDegrees:num(-90,90),materialID:optional(choice(lightingCatalog.materials)),gridDegrees:optional(num(1,179))});
const lightRoleKinds:Record<string,string[]>={light:['filmLight','panelLight','ledTube','softboxLight','lanternLight'],tree:['outdoorTree','outdoorHedge'],wall:['partitionWall'],diffusion:['diffusionFrame'],net:['diffusionFrame'],bounce:['bounceReflector'],flag:['flag'],negative:['molton','flag']};
const lightingElement=shape({object:planObject,role:choice(Object.keys(lightRoleKinds)),heightMetres:num(0,1000),enabled:bool,lamp:optional(lamp),grip:optional(grip),verticalSizeMetres:num(0.05,100),support:optional(shape({kind:choice(lightingCatalog.supports),count:integer(1,4)}))},v=>{
 const object=row(v.object),role=String(v.role),g=v.grip===undefined?null:row(v.grip);
 requireValue(!Object.hasOwn(object,'environment')&&!Object.hasOwn(object,'sourceID')&&lightRoleKinds[role].includes(String(object.kind)));
 // A new rig marker is a native-encoded PlanObject, with its default fields explicit.
 bool(object.isHidden);bool(object.openingReversed);choice(catalog.PlanOpeningStyle)(object.openingStyle);num(1,179)(object.fieldOfView);
 requireValue(!Object.values(object).includes(null));
 requireValue(role==='light'?v.lamp!==undefined&&v.grip===undefined:v.lamp===undefined);
 if(['wall','tree'].includes(role))requireValue(v.grip===undefined);
 if(v.support!==undefined)requireValue(['light','diffusion','bounce','flag','negative','net'].includes(role));
 if(g?.materialID!==undefined)requireValue(role==='diffusion');
 if(g?.gridDegrees!==undefined)requireValue(['diffusion','bounce'].includes(role));
});
const lighting=shape({version:choice([1]),elements:list(lightingElement,64),groundElevationMetres:num(-1000,1000),groundSlopeX:num(-2,2),groundSlopeZ:num(-2,2),requiredFeatures:optional(list(choice([TEAM_PHOTOMETRY_FEATURE]),1,1))},v=>{
 const elements=rows(v.elements);unique(elements.map(e=>row(e.object)));
 requireValue(elements.filter(e=>e.role==='light').length<=16&&elements.filter(e=>['bounce','diffusion'].includes(String(e.role))).length<=16);
 requireValue((v.requiredFeatures!==undefined)===elements.some(e=>e.lamp!==undefined&&row(e.lamp).photometry!==undefined));
});
const lightingObjects=(setup:Row)=>rows(setup.lighting===undefined?undefined:row(setup.lighting).elements).map(e=>row(e.object));
const setup=shape({id:uuid,title:text(100,1),baseID:maybe(uuid),cameras:list(planObject,200),cameraAssignments:maybe(list(shape({cameraObjectID:uuid,cameraProfileID:uuid}),200)),lighting:optional(lighting)},v=>{
 const cameras=rows(v.cameras),assignments=rows(v.cameraAssignments);unique(cameras);unique(assignments,'cameraObjectID');requireValue(cameras.every(c=>setupCameraKinds.includes(String(c.kind)))&&assignments.every(a=>cameras.some(c=>id(c.id)===id(a.cameraObjectID)&&cameraKinds.includes(String(c.kind)))));
});
const shot=shape({id:uuid,number:text(40,1),episode:text(100),scene:text(100),description:text(500),setupID:uuid,cameraName:text(100),cameraObjectID:maybe(uuid),size:text(100),movement:text(100),notes:text(2000),cameraSettings:maybe(camera),cameraProfileID:maybe(uuid),rig:maybe(choice(catalog.ShotmakerCameraRig)),movementPreset:maybe(choice(catalog.ShotmakerMovement)),simultaneousGroupID:maybe(uuid),movementPath:maybe(list(point,64,2))},v=>{
 for(const key of ['number','episode','scene','description','cameraName','size','movement','notes'])requireValue(!/[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/.test(String(v[key])));
 if(!absent(v.movementPath)){const points=v.movementPath as Point[];contour(points,false,1e-12);const xs=points.map(p=>p.x),zs=points.map(p=>p.z);requireValue(Math.max(...xs)-Math.min(...xs)<=100&&Math.max(...zs)-Math.min(...zs)<=100);}
});
const shotmaker=shape({id:uuid,createdAt:num(),title:text(100,1),bases:list(shape({id:uuid,snapshot:savedFloor},v=>requireValue(id(v.id)===id(row(v.snapshot).id))),200),setups:list(setup,1000,1),cameraProfiles:maybe(list(profile,64)),shots:list(shot,10000)},v=>{
 const bases=rows(v.bases),setups=rows(v.setups),profiles=rows(v.cameraProfiles),shots=rows(v.shots),baseIDs=unique(bases),setupIDs=unique(setups),profileIDs=unique(profiles);unique(shots);
 requireValue(new Set(profiles.map(p=>String(p.name).trim().toLowerCase())).size===profiles.length);
 requireValue(new Set(shots.map(s=>JSON.stringify([s.episode,s.scene,s.number]))).size===shots.length);
 const baseMap=new Map(bases.map(b=>[id(b.id),row(b.snapshot)])),setupMap=new Map(setups.map(s=>[id(s.id),s]));
 for(const setup of setups){requireValue(absent(setup.baseID)||baseIDs.has(id(setup.baseID)));const shared=rows(baseMap.get(id(setup.baseID))?.objects).filter(o=>!setupCameraKinds.includes(String(o.kind))),drawn=[...shared,...rows(setup.cameras),...lightingObjects(setup)];requireValue(drawn.length<=200);unique(drawn);requireValue(rows(setup.cameraAssignments).every(a=>profileIDs.has(id(a.cameraProfileID))));}
 const groups=new Map<string,{setup:string;count:number}>();
 for(const shot of shots){requireValue(setupIDs.has(id(shot.setupID)));const setup=setupMap.get(id(shot.setupID))!;if(!absent(shot.cameraObjectID))requireValue(rows(setup.cameras).some(c=>id(c.id)===id(shot.cameraObjectID)&&cameraKinds.includes(String(c.kind))));if(!absent(shot.cameraProfileID)){requireValue(profileIDs.has(id(shot.cameraProfileID)));const assignment=rows(setup.cameraAssignments).find(a=>id(a.cameraObjectID)===id(shot.cameraObjectID));if(assignment)requireValue(id(assignment.cameraProfileID)===id(shot.cameraProfileID));}if(!absent(shot.simultaneousGroupID)){const key=id(shot.simultaneousGroupID),old=groups.get(key);requireValue(!old||old.setup===id(shot.setupID));groups.set(key,{setup:id(shot.setupID),count:(old?.count??0)+1});}}
 for(const shot of shots)if(!absent(shot.movementPath)){
  const setup=setupMap.get(id(shot.setupID))!,objects=[...rows(baseMap.get(id(setup.baseID))?.objects).filter(o=>!setupCameraKinds.includes(String(o.kind))),...rows(setup.cameras),...lightingObjects(setup)];
  const bytes=Buffer.from(id(shot.id).replaceAll('-',''),'hex'),mask=Buffer.from('53484f544d4f5645a1b2c3d4e5f61728','hex');
  const derived=Buffer.from(bytes.map((value,index)=>value^mask[index])).toString('hex');
  requireValue(objects.length<200&&!objects.some(object=>id(object.id).replaceAll('-','')===derived));
 }
 for(const shot of shots){
  const bytes=Buffer.from(id(shot.id).replaceAll('-',''),'hex'),mask=Buffer.from('43414d564945575391a2b3c4d5e6f718','hex');
  const derived=Buffer.from(bytes.map((value,index)=>value^mask[index])).toString('hex');
  requireValue(!lightingObjects(setupMap.get(id(shot.setupID))!).some(object=>id(object.id).replaceAll('-','')===derived));
 }
 requireValue([...groups.values()].every(g=>g.count>=2));
});

/** Full closed portable structure; asset decoding and local rebinding stay native. */
export function validateTeamDocumentContent(bytes:Buffer,name:string,mime:string) {
 const format=teamDocumentFormat(name,mime)??fail();if(bytes.length>format.maxBytes)fail();
 const envelope=row(parseTeamDocumentJSON(bytes));
 shape({format:choice(['cinegenius.'+format.kind]),version:choice([1]),requiredFeatures:list(text(100,1),32),document:format.kind==='floorplan'?savedFloor:shotmaker})(envelope);
 const document=row(envelope.document),expected=new Set<string>([baseFeatures[format.kind]]);
 const floors=format.kind==='floorplan'?[document]:rows(document.bases).map(base=>row(base.snapshot));
 for(const floor of floors){expected.add(baseFeatures.floorplan);for(const feature of (floor.requiredFeatures??[]) as string[])expected.add(feature);if(rows(floor.objects).some(objectHasCameraBody))expected.add(cameraBodyFeature);}
 if(format.kind==='shotmaker'){
  if(rows(document.cameraProfiles).some(profile=>hasCameraBody(profile.defaultSettings))||rows(document.shots).some(shot=>hasCameraBody(shot.cameraSettings))||rows(document.setups).some(setup=>rows(setup.cameras).some(objectHasCameraBody)))expected.add(cameraBodyFeature);
  if(rows(document.cameraProfiles).length)expected.add(shotFeatures.profiles);
  if(rows(document.shots).some(shot=>!absent(shot.simultaneousGroupID)))expected.add(shotFeatures.simultaneous);
  if(rows(document.shots).some(shot=>!absent(shot.movementPath)))expected.add(shotFeatures.movement);
  for(const setup of rows(document.setups))if(setup.lighting!==undefined){
   expected.add(shotFeatures.lighting);const elements=rows(row(setup.lighting).elements);
   if(elements.some(e=>!absent(e.grip)&&(row(e.grip).materialID!==undefined||row(e.grip).gridDegrees!==undefined)))expected.add(shotFeatures.materials);
   if(elements.some(e=>e.support!==undefined))expected.add(shotFeatures.supports);
   if(elements.some(e=>e.lamp!==undefined&&row(e.lamp).photometry!==undefined))expected.add(TEAM_PHOTOMETRY_FEATURE);
  }
 }
 requireValue(JSON.stringify(envelope.requiredFeatures)===JSON.stringify([...expected].sort()));
 return {kind:format.kind,formatVersion:1 as const};
}
