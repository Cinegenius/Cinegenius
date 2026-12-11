import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import sharp from 'sharp';
import * as m from './browser-workspace-moodboard.ts';
import * as layout from './workspace-moodboard-layout.ts';
import * as drawing from './workspace-moodboard-drawing.ts';
import {renderWorkspaceBoardSVG} from './workspace-moodboard-svg.ts';
import {renderWorkspaceBoardExport} from './workspace-moodboard-export.ts';

const uid=()=>randomUUID(),clone=x=>structuredClone(x);
const point=(patch={})=>({x:.25,y:.5,pressure:.5,...patch});
const stroke=(patch={})=>({points:[point(),point({x:.75,pressure:1})],color:'#12aBcD',width:8,opacity:.5,...patch});
const placement=(patch={})=>({x:20,y:40,width:300,height:200,rotation:31,locked:false,layer:2,...patch});
const card=(patch={})=>({id:uid(),span:1,kind:'drawing',strokes:[stroke()],placement:placement(),...patch});
const board=(cards=[card()],version=5)=>({...m.createWorkspaceMoodboard('SYNTHETIC drawing',uid(),version),cards});
const labels={language:'en',revision:'5',privateCopy:'Private',ungrouped:'Other',categories:{look:'Look',light:'Light',camera:'Camera',art:'Art',mood:'Mood'}};

test('strict v5 drawing roundtrips all strokes, normalized pressure and common metadata without text',()=>{
 const c=card({bundleId:uid().toUpperCase(),purpose:'Lighting sketch',favorite:true,feedback:[{id:uid(),text:'Review shadow',resolved:false}],strokes:[stroke(),stroke({points:[point({x:0,y:1,pressure:0})],color:'#ABCDEF',width:40,opacity:1}),stroke({points:[point({x:1,y:0,pressure:1})],width:0,opacity:0})]});
 const b=board([c]);b.groups=[{id:uid(),title:'Continuity'}];c.groupId=b.groups[0].id;
 const before=clone(b),bytes=m.encodeWorkspaceMoodboard(b),decoded=m.decodeWorkspaceMoodboard(bytes);assert.deepEqual(decoded,b);assert.deepEqual(m.encodeWorkspaceMoodboard(decoded),bytes);assert.deepEqual(b,before);
 decoded.cards[0].strokes[0].points[0].pressure=0;assert.equal(b.cards[0].strokes[0].points[0].pressure,.5);
 const added=m.addWorkspaceMoodboardCard(m.createWorkspaceMoodboard('New',uid(),5),{kind:'drawing',strokes:[stroke()]});assert.equal(added.cards[0].kind,'drawing');
 const input=[stroke({width:2})],updated=m.updateWorkspaceMoodboardCard(b,c.id,{strokes:input});input[0].points[0].x=.9;assert.equal(updated.cards[0].strokes[0].points[0].x,.25);
});

for(const version of [1,2,3,4])test(`v${version} rejects drawing without upgrading or changing its existing bytes`,()=>{
 const b=board([],version),bytes=m.encodeWorkspaceMoodboard(b);assert.deepEqual(m.encodeWorkspaceMoodboard(m.decodeWorkspaceMoodboard(bytes)),bytes);
 const c=card();delete c.placement;assert.throws(()=>m.validateWorkspaceMoodboard({...b,cards:[c]}));assert.throws(()=>m.addWorkspaceMoodboardCard(b,{kind:'drawing',strokes:[]}));assert.equal(b.version,version);
});

test('empty drawing drafts are valid, but each committed stroke needs at least one point',()=>{
 const b=board([card({strokes:[]})]);assert.deepEqual(m.decodeWorkspaceMoodboard(m.encodeWorkspaceMoodboard(b)),b);assert.equal(drawing.renderBoardDrawingSVG(b.cards[0],300,200),'');
 assert.throws(()=>m.validateWorkspaceMoodboard(board([card({strokes:[stroke({points:[]})]})])));
 assert.doesNotThrow(()=>m.validateWorkspaceMoodboard(board([card({strokes:[stroke({points:[point()]})]})])));
});

test('64 strokes and 512 points are accepted at the boundary and retain the 1 MiB document cap',()=>{
 assert.equal(drawing.WORKSPACE_MOODBOARD_DRAWING_STROKE_LIMIT,64);assert.equal(drawing.WORKSPACE_MOODBOARD_DRAWING_POINT_LIMIT,512);
 const strokes=Array.from({length:64},()=>stroke({points:Array.from({length:512},()=>point({x:0,y:0,pressure:0}))}));
 const b=board([card({strokes})]),bytes=m.encodeWorkspaceMoodboard(b);assert.ok(bytes.length<=m.WORKSPACE_MOODBOARD_LIMIT);assert.deepEqual(m.decodeWorkspaceMoodboard(bytes),b);
 assert.throws(()=>m.validateWorkspaceMoodboard(board([card({strokes:[...strokes,stroke()]})])));
 assert.throws(()=>m.validateWorkspaceMoodboard(board([card({strokes:[stroke({points:Array.from({length:513},()=>point())})]})])));
 const verbose=Array.from({length:64},()=>stroke({points:Array.from({length:512},()=>point({x:.123456789012345,y:.987654321098765,pressure:.123456789012345}))}));
 assert.throws(()=>m.validateWorkspaceMoodboard(board([card({strokes:verbose})])),e=>e.reason==='limit');
});

for(const field of ['x','y','pressure'])for(const value of [-.01,1.01,NaN,Infinity,'0.5',null,undefined])test(`${field} rejects ${String(value)} instead of coercing/clamping`,()=>{
 assert.throws(()=>m.validateWorkspaceMoodboard(board([card({strokes:[stroke({points:[point({[field]:value})]})]})])));
});
for(const [field,values] of [['width',[-1,40.01,NaN,Infinity,'8',null,undefined]],['opacity',[-.01,1.01,NaN,Infinity,'0.5',null,undefined]],['color',['red','#abc','#12345678',' #123456','#123456" onload="x','url(#x)',null]]])for(const value of values)test(`stroke ${field} rejects ${String(value)}`,()=>{
 assert.throws(()=>m.validateWorkspaceMoodboard(board([card({strokes:[stroke({[field]:value})]})])));
});

test('drawing card/stroke/point keys are closed and cannot carry text, SVG paths or authority',()=>{
 for(const extra of [{text:'No text'},{style:{fill:'none'}},{path:'M0 0'},{assetId:uid()},{canEdit:true}])assert.throws(()=>m.validateWorkspaceMoodboard(board([card(extra)])));
 for(const extra of [{d:'M0 0'},{strokeLinecap:'round'},{text:'No'},{ownerId:uid()}])assert.throws(()=>m.validateWorkspaceMoodboard(board([card({strokes:[stroke(extra)]})])));
 for(const extra of [{timestamp:1},{tilt:42},{text:'No'},{pressureCurve:'auto'}])assert.throws(()=>m.validateWorkspaceMoodboard(board([card({strokes:[stroke({points:[point(extra)]})]})])));
 for(const bad of [null,undefined,{},'strokes'])assert.throws(()=>m.validateWorkspaceMoodboard(board([card({strokes:bad})])));
});

test('sparse, accessor, hidden, symbol and prototype inputs are rejected without executing properties',()=>{
 let reads=0;const p=point();Object.defineProperty(p,'x',{enumerable:true,get(){reads++;return .5;}});
 const s=stroke();Object.defineProperty(s,'points',{enumerable:true,get(){reads++;return[point()];}});
 const points=[point()];Object.defineProperty(points,0,{enumerable:true,get(){reads++;return point();}});
 const hidden=point();Object.defineProperty(hidden,'secret',{value:1});
 for(const strokes of [[s],[stroke({points:[p]})],[stroke({points})],[stroke({points:[hidden]})],[stroke({points:[{...point(),[Symbol('x')]:1}]})],[stroke({points:[Object.assign(Object.create({}),point())]})],Array(2),[stroke({points:Array(2)})]])assert.throws(()=>m.validateWorkspaceMoodboard(board([card({strokes})])));
 const oversized=Array(65);Object.defineProperty(oversized,0,{enumerable:true,get(){reads++;return stroke();}});assert.throws(()=>m.validateWorkspaceMoodboard(board([card({strokes:oversized})])));
 assert.equal(reads,0);
});

test('shared drawing paths are pressure-aware filled outlines with direct normalized coordinates and dots',()=>{
 const dot=stroke({points:[point({x:.5,y:.5,pressure:1})],width:8});assert.equal(drawing.drawingStrokePath(dot,100,100),'M 54 50 A 4 4 0 1 1 46 50 A 4 4 0 1 1 54 50 Z');
 const light=stroke({points:[point({x:.5,y:.5,pressure:0})],width:8});assert.equal(drawing.drawingStrokePath(light,100,100),'M 51 50 A 1 1 0 1 1 49 50 A 1 1 0 1 1 51 50 Z');
 assert.equal(drawing.drawingStrokePath({...dot,width:0},100,100),'');
 const repeat=stroke({points:[point(),point(),point({pressure:1})]});const path=drawing.drawingStrokePath(repeat,300,200);assert.ok(!/NaN|Infinity|undefined/.test(path));assert.equal((path.match(/ Z/g)||[]).length,3);
 const corner=stroke({points:[point({x:0,y:1,pressure:1})],width:8});assert.ok(drawing.drawingStrokePath(corner,100,100).startsWith('M 4 100'));
});

test('JSX geometry, standalone SVG, HTML presentation and print use identical drawing paths/colors/opacity',()=>{
 const c=card({strokes:[stroke(),stroke({points:[point({x:0,y:0,pressure:0}),point({x:1,y:1,pressure:1})],color:'#ef1234',width:40,opacity:.25})]}),b=board([c]),value={document:b,revision:5,images:new Map()};
 const geometry=drawing.drawingGeometry(c,300,200),markup=drawing.renderBoardDrawingSVG(c,300,200);assert.equal(geometry.length,2);
 for(let i=0;i<geometry.length;i++){const g=geometry[i];assert.equal(g.path,drawing.drawingStrokePath(c.strokes[i],300,200));assert.equal(g.fill,c.strokes[i].color);assert.equal(g.opacity,c.strokes[i].opacity);assert.ok(markup.includes(`d="${g.path}" fill="${g.fill}" opacity="${g.opacity}" stroke="none"`));}
 const svg=renderWorkspaceBoardSVG(value),html=renderWorkspaceBoardExport(value,labels);assert.ok(svg.includes(markup));assert.ok(html.includes(markup));assert.match(html,/@media print/);assert.ok(svg.includes('rotate(31,150,100)'));assert.match(svg,/<rect width="300" height="200" rx="0"\/><\/clipPath>/);assert.ok(!svg.includes('fill="#202934"'));assert.ok(!svg.includes('foreignObject'));
});

test('rasterized dot, taper and self-crossing keep pressure and one-stroke opacity',async()=>{
 const c=card({strokes:[stroke({points:[point({x:.2,y:.5,pressure:0}),point({x:.8,y:.5,pressure:1}),point({x:.2,y:.5,pressure:0})],color:'#ffffff',width:20,opacity:.5})]});
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100">${drawing.renderBoardDrawingSVG(c,100,100)}</svg>`;
 const {data,info}=await sharp(Buffer.from(svg)).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 const alpha=(x,y)=>data[(y*info.width+x)*info.channels+3];
 assert.ok(alpha(50,50)>=126&&alpha(50,50)<=129,'overlap must not compound alpha');assert.equal(alpha(20,44),0,'low-pressure end is narrow');assert.ok(alpha(80,44)>120,'high-pressure end is wide');
});

test('drawing renderer rejects malformed numeric/color input even without document validation',()=>{
 for(const patch of [{color:'url(https://bad.test)'},{width:Infinity},{opacity:NaN},{points:[point({pressure:2})]}])assert.throws(()=>drawing.renderBoardDrawingSVG(card({strokes:[stroke(patch)]}),300,200));
 for(const size of [[79,200],[300,59],[Infinity,200],[300,6001]])assert.throws(()=>drawing.renderBoardDrawingSVG(card(),...size));
});

test('drawing transformations/paste/bundles preserve strokes and locked original geometry',()=>{
 const a=card(),locked=card({placement:placement({locked:true}),bundleId:uid()}),b=board([a,locked]),before=clone(b);
 const moved=layout.transformBoard(b,[a.id,locked.id],p=>({...p,x:p.x+50}));assert.deepEqual(moved.cards[0].strokes,a.strokes);assert.equal(moved.cards[0].placement.x,a.placement.x+50);assert.deepEqual(moved.cards[1],locked);
 const resized=layout.resizeBoardPlacement(a.placement,'se',40,50);const resizedBoard=m.updateWorkspaceMoodboardCard(b,a.id,{placement:resized});assert.deepEqual(resizedBoard.cards[0].strokes,a.strokes);
 const pasted=layout.pasteBoardCards(board([],4),b,[a.id,locked.id]);assert.equal(pasted.document.version,5);assert.deepEqual(pasted.document.cards.map(c=>c.strokes),b.cards.map(c=>c.strokes));assert.equal(pasted.document.cards[1].placement.locked,false);assert.notEqual(pasted.document.cards[1].bundleId,locked.bundleId);
 pasted.document.cards[0].strokes[0].points[0].x=0;assert.deepEqual(b,before);
});

test('continuity is the twentieth department template with the agreed areas and labels',()=>{
 assert.equal(layout.BOARD_TEMPLATES.length,20);assert.equal(layout.BOARD_TEMPLATES.at(-1),'continuity');assert.equal(layout.BOARD_TEMPLATE_AUDIENCE.continuity,'department');assert.deepEqual(layout.templateSections.continuity,['continuity','costume','makeup','props','lighting']);
 const labels=Object.fromEntries(layout.templateSections.continuity.flatMap(key=>[[key,'Area '+key],[key+'Hint','Hint '+key]])),b=board([card()]),before=clone(b),next=layout.applyBoardTemplate(b,'continuity',labels);
 assert.equal(next.groups.length,5);assert.deepEqual(next.cards[0],b.cards[0]);assert.deepEqual(b,before);for(let i=0;i<5;i++){const key=layout.templateSections.continuity[i];assert.equal(next.groups[i].title,labels[key]);assert.equal(next.cards[i+1].text,labels[key+'Hint']);}
});
