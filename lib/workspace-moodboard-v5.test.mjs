import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import * as m from './browser-workspace-moodboard.ts';
import * as layout from './workspace-moodboard-layout.ts';
import * as shape from './workspace-moodboard-shapes.ts';
import {drawingGeometry,renderBoardDrawingSVG} from './workspace-moodboard-drawing.ts';
import {renderWorkspaceBoardSVG} from './workspace-moodboard-svg.ts';
import {renderWorkspaceBoardExport} from './workspace-moodboard-export.ts';

const uid=()=>randomUUID(),copy=x=>structuredClone(x);
const position=(patch={})=>({x:80,y:100,width:300,height:180,rotation:0,locked:false,layer:2,...patch});
const solid={fill:'solid',stroke:'#aBc012',strokeWidth:7.5,opacity:.4};
const outline={fill:'none',stroke:'#12fF34',strokeWidth:40,opacity:0};
const labels={language:'en',revision:'5',privateCopy:'Private',ungrouped:'Other',categories:{look:'Look',light:'Light',camera:'Camera',art:'Art',mood:'Mood'}};
const make=(version=5)=>m.createWorkspaceMoodboard('SYNTHETIC board',uid(),version);
const note=(patch={})=>({id:uid(),span:1,kind:'note',text:'Preserve me',tone:'plain',...patch});
const card=(name='rectangle',patch={})=>({id:uid(),span:1,kind:'shape',shape:name,color:'#aA55eE',text:'<text> & "user"',placement:position(),...patch});
const boardWith=(cards,version=5)=>({...make(version),cards});
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
function cornerOf(p,corner){const sx=corner.endsWith('e')?1:-1,sy=corner.startsWith('s')?1:-1,a=p.rotation*Math.PI/180;return{x:p.x+p.width/2+sx*p.width/2*Math.cos(a)-sy*p.height/2*Math.sin(a),y:p.y+p.height/2+sx*p.width/2*Math.sin(a)+sy*p.height/2*Math.cos(a)};}
function worldDelta(p,dx,dy){const a=p.rotation*Math.PI/180;return[dx*Math.cos(a)-dy*Math.sin(a),dx*Math.sin(a)+dy*Math.cos(a)];}
const opposite={nw:'se',ne:'sw',sw:'ne',se:'nw'};

for(const version of [1,2,3,4])test(`legacy v${version}: reads and ordinary edits retain exact fields/version; v5 features rejected`,()=>{
 const b=make(version);b.cards=[note()];
 if(version>=2){b.groups=[{id:uid(),title:'Original area'}];b.cards[0].groupId=b.groups[0].id;}
 if(version>=3)b.cards.push(card('ellipse'));
 if(version>=4){b.groups[0].present=false;b.cards[0].purpose='Intent';b.cards[0].feedback=[{id:uid(),text:'Feedback',resolved:false}];b.cards.push({id:uid(),span:1,kind:'audio',assetId:uid(),caption:'Clip',start:2,end:9});}
 const original=new TextEncoder().encode(JSON.stringify(b));
 assert.deepEqual(m.encodeWorkspaceMoodboard(m.decodeWorkspaceMoodboard(original)),original);
 assert.equal(m.updateWorkspaceMoodboard(b,{title:'Updated'}).version,version);
 for(const patch of [{bundleId:uid()},{style:solid},{canEdit:true}])assert.throws(()=>m.validateWorkspaceMoodboard({...b,cards:[{...b.cards[0],...patch}]}));
 if(version>=3){for(const name of shape.WORKSPACE_MOODBOARD_SHAPES.filter(n=>!['rectangle','ellipse'].includes(n)))assert.throws(()=>m.validateWorkspaceMoodboard({...b,cards:[card(name)]}));assert.throws(()=>m.validateWorkspaceMoodboard({...b,cards:[card('rectangle',{style:solid})]}));}
 assert.deepEqual(m.encodeWorkspaceMoodboard(b),original);
});

test('strict v5 is explicit, detached and rejects unknown versions/root keys',()=>{
 const old=make(1),before=copy(old),b=m.upgradeWorkspaceMoodboardV5(old);
 assert.equal(b.version,5);assert.deepEqual(b.groups,[]);assert.deepEqual(old,before);
 assert.deepEqual(m.upgradeWorkspaceMoodboardV5(b),b);
 for(const version of [0,6,'5',NaN])assert.throws(()=>m.validateWorkspaceMoodboard({...b,version}));
 for(const extra of [{rights:'owner'},{bundleId:uid()},{style:solid}])assert.throws(()=>m.validateWorkspaceMoodboard({...b,...extra}));
});

for(const name of shape.WORKSPACE_MOODBOARD_SHAPES)for(const [label,style] of [['historical',undefined],['solid',solid],['outline',outline]])test(`${name}/${label}: exact roundtrip, independent bundle and shared SVG/HTML/print geometry`,()=>{
 const c=card(name,{bundleId:uid().toUpperCase(),...(style?{style}:{}),purpose:'Keep intent',feedback:[{id:uid(),text:'Keep feedback',resolved:true}]});
 const b=boardWith([c]),before=copy(b);b.groups=[{id:uid(),title:'Presentation area',present:true}];c.groupId=b.groups[0].id;
 assert.deepEqual(m.decodeWorkspaceMoodboard(m.encodeWorkspaceMoodboard(b)),b);
 const value={document:b,revision:5,images:new Map()},markup=shape.renderBoardShapeSVG(c,300,180),svg=renderWorkspaceBoardSVG(value),html=renderWorkspaceBoardExport(value,labels);
 assert.ok(svg.includes(markup));assert.ok(html.includes(markup));assert.match(html,/@media print/);
 assert.ok(!svg.includes('<text> &'));assert.ok(svg.includes('&lt;text&gt; &amp;'));
 assert.ok(!svg.includes(c.bundleId));assert.ok(!svg.includes('foreignObject'));
 const g=shape.shapeGeometry(c,300,180);assert.ok(markup.includes(`d="${g.path}"`));assert.equal(g.opacity,style?.opacity??1);assert.equal(g.path,shape.shapePath(name,300,180,shape.effectiveShapeStyle(c).strokeWidth/2));
 assert.equal(c.shape,before.cards[0].shape);assert.equal(c.color,before.cards[0].color);assert.equal(c.text,before.cards[0].text);
 assert.equal(shape.isFixedAspectShape(c),['circle','square'].includes(name));
 if(name==='line'||name==='arrow'){assert.equal(g.fill,'none');if(!style)assert.equal(g.strokeWidth,3);}
});

test('all nine names are distinct and free arrow has no connector dependency',()=>{
 assert.deepEqual(shape.WORKSPACE_MOODBOARD_SHAPES,['rectangle','roundedRectangle','square','ellipse','circle','triangle','diamond','line','arrow']);
 assert.equal(new Set(shape.WORKSPACE_MOODBOARD_SHAPES.map(name=>shape.shapeGeometry(card(name),300,180).path)).size,9);
 const arrow=card('arrow');assert.doesNotThrow(()=>m.validateWorkspaceMoodboard(boardWith([arrow])));
 assert.equal(shape.isFixedAspectShape(note()),false);
 assert.throws(()=>m.validateWorkspaceMoodboard(boardWith([{...arrow,from:uid(),to:uid()}])));
 const b=boardWith([arrow,note()]),connector={id:uid(),span:1,kind:'connector',from:b.cards[0].id,to:b.cards[1].id,label:'Attached'};b.cards.push(connector);
 assert.equal(m.removeWorkspaceMoodboardCard(b,b.cards[1].id).cards[0].shape,'arrow');
 assert.equal(m.removeWorkspaceMoodboardCard(b,b.cards[1].id).cards.length,1);
});

test('missing style retains historical closed-shape defaults without mutation',()=>{
 for(const name of ['rectangle','ellipse']){const c=card(name),before=copy(c);assert.deepEqual(shape.effectiveShapeStyle(c),{fill:'solid',stroke:c.color,strokeWidth:0,opacity:1});shape.shapeGeometry(c,300,180);assert.deepEqual(c,before);}
 const b=boardWith([card('square')]);const out=m.updateWorkspaceMoodboardCard(b,b.cards[0].id,{shape:'diamond',style:solid});assert.deepEqual(out.cards[0].style,solid);
});

const badStyles=[null,undefined,[],{}, {...solid,fill:'url(https://bad.test)'},{...solid,fill:0},{...solid,fill:['solid']},...['red','#fff','#12345678',' #123456','#123456" onload="x','url(#id)'].map(stroke=>({...solid,stroke})),...[-1,40.1,NaN,Infinity,'3',null].map(strokeWidth=>({...solid,strokeWidth})),...[-.1,1.01,NaN,Infinity,'0.5',null].map(opacity=>({...solid,opacity})),{...solid,owner:'forged'}];
for(let i=0;i<badStyles.length;i++)test(`malformed style ${i+1} rejected rather than sanitized`,()=>assert.throws(()=>m.validateWorkspaceMoodboard(boardWith([card('rectangle',{style:badStyles[i]})]))));

test('style accessors, symbols, hidden keys and nonplain records are rejected before reads',()=>{
 let reads=0;const accessor={...solid};Object.defineProperty(accessor,'stroke',{enumerable:true,get(){reads++;return'#abcdef';}});
 const hidden={...solid};Object.defineProperty(hidden,'hidden',{value:1});
 const executableFill={...solid,fill:{toString(){reads++;return 'solid';}}};
 for(const style of [accessor,hidden,executableFill,{...solid,[Symbol('extra')]:1},Object.assign(Object.create({}),solid)])assert.throws(()=>m.validateWorkspaceMoodboard(boardWith([card('diamond',{style})])));
 assert.equal(reads,0);
});

test('bundleId accepts UUID only on v5 cards, independently of presentation areas',()=>{
 const b=boardWith([note({bundleId:uid()}),card('line',{bundleId:uid()})]);assert.deepEqual(m.decodeWorkspaceMoodboard(m.encodeWorkspaceMoodboard(b)),b);
 for(const bundleId of [null,undefined,1,'',[],{},'not-a-uuid'])assert.throws(()=>m.validateWorkspaceMoodboard(boardWith([note({bundleId})])));
 assert.throws(()=>m.validateWorkspaceMoodboard({...b,groups:[{id:uid(),title:'Area',bundleId:uid()}]}));
 assert.throws(()=>m.validateWorkspaceMoodboard(boardWith([note({style:solid})])));
});

test('v5 retains every v4 card kind, purpose/feedback/annotations/presentation and closed keys',()=>{
 const b=boardWith([note({bundleId:uid()}),{id:uid(),span:1,kind:'image',assetId:uid(),alt:'Image',caption:'Caption',annotations:[{id:uid(),kind:'circle',x:0,y:0,x2:100,y2:100,color:'#aabbcc'}],purpose:'Look'},...['audio','video'].map(kind=>({id:uid(),span:1,kind,assetId:uid(),caption:'Media',start:3,end:null,bundleId:uid()})),{id:uid(),span:1,kind:'reference',referenceId:uid(),note:'Reference',bundleId:uid()},{id:uid(),span:1,kind:'color',value:'#123456',label:'Label',description:'Description'},{id:uid(),span:1,kind:'link',url:'https://example.test',title:'Link',description:'Notes'}]);
 b.groups=[{id:uid(),title:'Hidden area',present:false}];b.cards[0].groupId=b.groups[0].id;
 b.cards.push({id:uid(),span:1,kind:'connector',from:b.cards[0].id,to:b.cards[1].id,label:'Follow',bundleId:uid()});
 assert.deepEqual(m.decodeWorkspaceMoodboard(m.encodeWorkspaceMoodboard(b)),b);
 for(const index of [0,1,2,3,4,5,6,7])assert.throws(()=>m.validateWorkspaceMoodboard({...b,cards:b.cards.map((c,i)=>i===index?{...c,canEdit:true}:c)}));
});

test('shape renderer accepts only safe colors/numbers even when used outside document export',()=>{
 for(const patch of [{color:'url(https://bad.test)'},{shape:'"/>'},{style:{...solid,stroke:'"/>'}},{style:{...solid,opacity:NaN}}])assert.throws(()=>shape.renderBoardShapeSVG(card('triangle',patch),300,180));
 for(const sizes of [[NaN,180],[300,Infinity],[79,60],[6001,60]])assert.throws(()=>shape.renderBoardShapeSVG(card(),...sizes));
});

for(const corner of ['nw','ne','sw','se'])for(const rotation of [-137,-45,0,37,90,180,270])test(`resize ${corner} at ${rotation} degrees keeps opposite world corner and pointer direction`,()=>{
 const p=position({rotation}),delta=worldDelta(p,corner.endsWith('e')?50:-50,corner.startsWith('s')?30:-30),q=layout.resizeBoardPlacement(p,corner,...delta);
 near(q.width,350);near(q.height,210);assert.equal(q.rotation,rotation);assert.equal(q.layer,p.layer);
 const a=cornerOf(p,opposite[corner]),b=cornerOf(q,opposite[corner]);near(a.x,b.x);near(a.y,b.y);
 const dragged=cornerOf(q,corner),previous=cornerOf(p,corner);near(dragged.x-previous.x,delta[0]);near(dragged.y-previous.y,delta[1]);
 assert.deepEqual(p,position({rotation}));
});

for(const corner of ['nw','ne','sw','se'])test(`resize ${corner} ratio/snap and min/max limits keep stationary opposite corner`,()=>{
 for(const ratio of [1,16/9,9/16])for(const amount of [-20000,-30,47,20000]){
  const p=position({x:0,y:0,width:320,height:320/ratio,rotation:33});
  const delta=worldDelta(p,corner.endsWith('e')?amount:-amount,corner.startsWith('s')?amount:-amount),q=layout.resizeBoardPlacement(p,corner,...delta,{ratio,snap:10});
  near(q.width/q.height,ratio);assert.ok(q.width>=80&&q.height>=60-1e-9&&q.width<=6000&&q.height<=6000+1e-9);
  const a=cornerOf(p,opposite[corner]),b=cornerOf(q,opposite[corner]);near(a.x,b.x);near(a.y,b.y);
 }
 const p=position({rotation:25});for(const amount of [-20000,20000]){const delta=worldDelta(p,corner.endsWith('e')?amount:-amount,corner.startsWith('s')?amount:-amount),q=layout.resizeBoardPlacement(p,corner,...delta);assert.equal(q.width,amount<0?80:6000);assert.equal(q.height,amount<0?60:6000);const a=cornerOf(p,opposite[corner]),b=cornerOf(q,opposite[corner]);near(a.x,b.x);near(a.y,b.y);}
});

test('resize locks/zero delta are no-ops; invalid options rejected; snap and coordinate bounds are explicit',()=>{
 const p=position({locked:true});assert.equal(layout.resizeBoardPlacement(p,'nw',200,300),p);
 const q=position();assert.equal(layout.resizeBoardPlacement(q,'se',0,0,{snap:20}),q);
 const resized=layout.resizeBoardPlacement(q,'se',14,11,{snap:20});assert.equal(resized.width,320);assert.equal(resized.height,200);
 for(const options of [{ratio:0},{ratio:Infinity},{ratio:.001},{ratio:101},{snap:0},{snap:NaN}])assert.throws(()=>layout.resizeBoardPlacement(q,'se',1,1,options));
 assert.throws(()=>layout.resizeBoardPlacement(q,'se',NaN,1));assert.throws(()=>layout.resizeBoardPlacement(q,'east',1,1));
 const boundary=position({x:-20000});assert.equal(layout.resizeBoardPlacement(boundary,'nw',-100,0),boundary);
});

function selectionBoard(){return boardWith([note({placement:position({x:100,y:200,rotation:0})}),card('triangle',{placement:position({x:600,y:500,width:160,height:120,rotation:37})}),note({placement:position({x:1400,y:1000,width:100,height:240,rotation:-90,locked:true})}),note()]);}
for(const action of ['left','center','right','top','middle','bottom'])test(`${action} aligns rotated visual bounds, preserving locked/unselected content and rotation`,()=>{
 const b=selectionBoard(),before=copy(b),ids=b.cards.slice(0,3).map(c=>c.id.toUpperCase()),q=layout.alignBoardSelection(b,ids,action);
 const old=b.cards.slice(0,3).map(c=>layout.boardPlacementBounds(c.placement)),boxes=q.cards.slice(0,2).map(c=>layout.boardPlacementBounds(c.placement));
 const left=Math.min(...old.map(p=>p.x)),right=Math.max(...old.map(p=>p.x+p.width)),top=Math.min(...old.map(p=>p.y)),bottom=Math.max(...old.map(p=>p.y+p.height));
 for(const box of boxes){if(action==='left')near(box.x,left);if(action==='right')near(box.x+box.width,right);if(action==='center')near(box.x+box.width/2,(left+right)/2);if(action==='top')near(box.y,top);if(action==='bottom')near(box.y+box.height,bottom);if(action==='middle')near(box.y+box.height/2,(top+bottom)/2);}
 for(let i=0;i<2;i++){assert.equal(q.cards[i].placement.rotation,b.cards[i].placement.rotation);assert.equal(q.cards[i].placement.width,b.cards[i].placement.width);assert.equal(q.cards[i].placement.height,b.cards[i].placement.height);}
 assert.deepEqual(q.cards.slice(2),b.cards.slice(2));assert.deepEqual(b,before);assert.deepEqual(q.cards.map(c=>c.id),b.cards.map(c=>c.id));
});

for(const action of ['horizontal','vertical'])test(`${action} distributes edge gaps around stationary endpoints and a locked interior anchor`,()=>{
 const cards=[0,120,500,650,900,1250,1600].map((n,i)=>note({placement:position({x:action==='horizontal'?n:20,y:action==='vertical'?n:20,width:80+i*5,height:60+i*10,rotation:i===2?31:0,locked:i===3})}));
 const b=boardWith(cards),q=layout.alignBoardSelection(b,cards.map(c=>c.id),action);
 const axis=action==='horizontal'?'x':'y',size=action==='horizontal'?'width':'height',boxes=q.cards.map(c=>layout.boardPlacementBounds(c.placement));
 for(const [start,end] of [[0,3],[3,6]]){const gap=boxes[start+1][axis]-boxes[start][axis]-boxes[start][size];assert.ok(gap>0);for(let i=start+2;i<=end;i++)near(boxes[i][axis]-boxes[i-1][axis]-boxes[i-1][size],gap);}
 for(const i of [0,3,6])assert.deepEqual(q.cards[i],b.cards[i]);
 for(let i=0;i<cards.length;i++){assert.equal(q.cards[i].placement.rotation,b.cards[i].placement.rotation);assert.equal(q.cards[i].placement[axis==='x'?'y':'x'],b.cards[i].placement[axis==='x'?'y':'x']);}
});

test('alignment avoids empty/single/locked/connector-only changes, promotions and crowded distribution',()=>{
 const b=boardWith([note()],1);for(const ids of [[],[b.cards[0].id],[uid()]])assert.deepEqual(layout.alignBoardSelection(b,ids,'left'),b);
 const crowded=boardWith([0,10,20].map(x=>note({placement:position({x})})));assert.deepEqual(layout.alignBoardSelection(crowded,crowded.cards.map(c=>c.id),'horizontal'),crowded);
 const locked=selectionBoard();for(const c of locked.cards)c.placement=position({locked:true});assert.deepEqual(layout.alignBoardSelection(locked,locked.cards.map(c=>c.id),'top'),locked);
 assert.throws(()=>layout.alignBoardSelection(b,[],'unexpected'));
 const mixed=selectionBoard();const connector={id:uid(),span:1,kind:'connector',from:mixed.cards[0].id,to:mixed.cards[1].id,label:'Join'};mixed.cards.push(connector);
 assert.deepEqual(layout.alignBoardSelection(mixed,[connector.id],'left'),mixed);
});

test('v5 spatial edit/paste preserve all versions and detach fresh bundles from originals',()=>{
 const bundle=uid(),b=boardWith([card('arrow',{bundleId:bundle,style:solid,placement:position({locked:true})}),card('circle',{bundleId:bundle.toUpperCase()})]);
 assert.equal(layout.spatialBoard(b).version,5);
 for(const targetVersion of [1,2,3,4,5]){const result=layout.pasteBoardCards(make(targetVersion),b,b.cards.map(c=>c.id));assert.equal(result.document.version,5);const [a,z]=result.document.cards;assert.equal(a.shape,'arrow');assert.deepEqual(a.style,solid);assert.equal(a.bundleId,z.bundleId);assert.notEqual(a.bundleId,bundle);assert.equal(a.placement.locked,false);}
 const old=boardWith([note()],4),next=layout.pasteBoardCards(b,old,old.cards.map(c=>c.id)).document;assert.equal(next.version,5);assert.deepEqual(next.cards[0],b.cards[0]);
 const duplicate=layout.duplicateBoardCards(b,b.cards.map(c=>c.id)).document;assert.deepEqual(duplicate.cards.slice(0,2),b.cards);
});

test('bundle selection ignores presentation groups; grouping/ungrouping retain locked members',()=>{
 const bundle=uid(),group=uid(),b=boardWith([note({bundleId:bundle,groupId:group}),note({bundleId:bundle.toUpperCase(),placement:position({locked:true})}),note({groupId:group}),note()]);b.groups=[{id:group,title:'Presentation'}];
 assert.deepEqual(layout.expandBoardSelection(b,[b.cards[0].id.toUpperCase()]),b.cards.slice(0,2).map(c=>c.id));
 const next=layout.bundleBoardSelection(b,[b.cards[0].id,b.cards[2].id]);assert.equal(next.cards[0].bundleId,next.cards[2].bundleId);assert.deepEqual(next.cards[1],b.cards[1]);assert.deepEqual(next.groups,b.groups);
 const ungrouped=layout.unbundleBoardSelection(b,[b.cards[0].id]);assert.equal(ungrouped.cards[0].bundleId,undefined);assert.deepEqual(ungrouped.cards[1],b.cards[1]);assert.equal(ungrouped.cards[0].groupId,group);
 const legacy=boardWith([note(),note()],1),promoted=layout.bundleBoardSelection(legacy,legacy.cards.map(c=>c.id));assert.equal(promoted.version,5);assert.deepEqual(promoted.groups,[]);
});

for(const name of ['lighting','costume','makeup','sound','stunts','production','team','teamScene','continuity'])test(`${name} template appends useful positioned areas, preserves old content and version`,()=>{
 const original=boardWith([note()],5);original.groups=[{id:uid(),title:'Untouched',placement:position({x:5000,y:1000,width:800,height:800})}];original.cards.push(card('diamond',{bundleId:uid(),style:solid,placement:position({locked:true})}));const before=copy(original);
 const strings=Object.fromEntries([...new Set(Object.values(layout.templateSections).flat())].flatMap(key=>[[key,'Area '+key],[key+'Hint','Purpose '+key]]));
 const result=layout.applyBoardTemplate(original,name,strings);assert.equal(result.version,5);assert.deepEqual(original,before);assert.deepEqual(result.cards.slice(0,original.cards.length),original.cards);assert.deepEqual(result.groups[0],original.groups[0]);
 const added=result.cards.slice(original.cards.length),groups=result.groups.slice(1);assert.equal(added.length,layout.templateSections[name].length);
 for(let i=0;i<added.length;i++){const c=added[i],g=groups[i],section=layout.templateSections[name][i];assert.equal(c.kind,'note');assert.equal(c.text,strings[section+'Hint']);assert.equal(g.title,strings[section]);assert.equal(c.groupId,g.id);assert.ok(c.placement.x>=g.placement.x&&c.placement.x+c.placement.width<=g.placement.x+g.placement.width);assert.ok(c.placement.y>=g.placement.y&&c.placement.y+c.placement.height<=g.placement.y+g.placement.height);assert.ok(g.placement.x>5800);}
 assert.deepEqual(m.decodeWorkspaceMoodboard(m.encodeWorkspaceMoodboard(result)),result);
 const bounds=layout.boardBounds(result);for(const g of groups){assert.ok(bounds.x+bounds.width>g.placement.x+g.placement.width);assert.ok(bounds.y+bounds.height>g.placement.y+g.placement.height);}
 assert.equal(layout.BOARD_TEMPLATE_AUDIENCE[name],name.startsWith('team')?'team':'department');
});

test('template catalogue retains all eleven old keys and their section labels; insertion never spatializes legacy cards',()=>{
 const old=['film','treatment','camera','scene','locations','casting','art','commercial','documentary','pitch','storyboard'];assert.deepEqual(layout.BOARD_TEMPLATES.slice(0,11),old);assert.equal(layout.BOARD_TEMPLATES.length,20);
 assert.deepEqual(layout.templateSections.camera,['camera','light','composition']);assert.deepEqual(layout.templateSections.art,['costume','makeup','props','materials']);
 const strings=Object.fromEntries(Object.values(layout.templateSections).flat().flatMap(k=>[[k,k],[k+'Hint',k+' Hint']]));
 const b=boardWith([note()],1),q=layout.applyBoardTemplate(b,'lighting',strings);assert.deepEqual(q.cards[0],b.cards[0]);assert.equal(q.version,3);assert.equal(b.version,1);
});

test('fractional aspect ratios at min/max remain valid persisted placements',()=>{
 for(const ratio of [1.35,1.77,Math.PI,99.97,.0134])for(const corner of ['nw','ne','sw','se'])for(const amount of [-20000,20000]){
  const width=Math.min(6000,6000*ratio),p=position({x:0,y:0,width,height:width/ratio,rotation:37});
  const delta=worldDelta(p,corner.endsWith('e')?amount:-amount,corner.startsWith('s')?amount:-amount);
  const q=layout.resizeBoardPlacement(p,corner,...delta,{ratio});
  assert.doesNotThrow(()=>m.validateWorkspaceMoodboard(boardWith([note({placement:q})])));
  near(q.width/q.height,ratio);
  const a=cornerOf(p,opposite[corner]),b=cornerOf(q,opposite[corner]);near(a.x,b.x);near(a.y,b.y);
 }
});

function groupLockDrawing(patch={}){
 return {id:uid(),span:1,kind:'drawing',placement:position(),strokes:[{points:[{x:0,y:1,pressure:0},{x:.5,y:.5,pressure:.5},{x:1,y:0,pressure:1}],color:'#12Ab34',width:9,opacity:.35}],...patch};
}

test('presentation group lock blocks transforms without setting member locks and unlock restores editing',()=>{
 const group=uid(),b=boardWith([groupLockDrawing({groupId:group.toUpperCase()}),card('arrow',{placement:position({locked:true})}),note({placement:position({x:900,y:400})})]);
 b.groups=[{id:group,title:'Locked presentation',placement:position({width:1200,height:800,locked:true})}];
 const before=copy(b),calls=[],ids=b.cards.map(c=>c.id);
 assert.equal(b.cards[0].placement.locked,false);assert.equal(layout.isBoardCardLocked(b,b.cards[0]),true);
 const next=layout.transformBoard(b,ids,(p,index)=>{calls.push(index);return {...p,x:p.x+90,y:p.y-20,rotation:42};});
 assert.deepEqual(calls,[2]);assert.deepEqual(next.cards.slice(0,2),b.cards.slice(0,2));assert.deepEqual(next.groups,b.groups);
 assert.equal(next.cards[2].placement.x,990);assert.equal(next.cards[2].placement.rotation,42);assert.deepEqual(b,before);
 const unlocked=copy(b);unlocked.groups[0].placement.locked=false;
 const edited=layout.transformBoard(unlocked,ids,p=>({...p,x:p.x+90}));
 assert.equal(edited.cards[0].placement.x,b.cards[0].placement.x+90);assert.deepEqual(edited.cards[0].strokes,b.cards[0].strokes);assert.deepEqual(edited.cards[1],b.cards[1]);
});

test('all alignment actions keep a group-locked card stationary and distributions use it as an interior anchor',()=>{
 const group=uid(),b=boardWith([0,120,500,650,900,1250,1600].map((n,i)=>note({placement:position({x:n,y:n+20,width:80+i*5,height:60+i*10,rotation:i===2?31:0}),...(i===3?{groupId:group.toUpperCase()}: {})})));
 b.groups=[{id:group,title:'Locked area',placement:position({locked:true})}];const before=copy(b),ids=b.cards.map(c=>c.id.toUpperCase());
 assert.equal(b.cards[3].placement.locked,false);
 for(const action of ['left','center','right','top','middle','bottom','horizontal','vertical']){
  const next=layout.alignBoardSelection(b,ids,action);assert.deepEqual(next.cards[3],b.cards[3],action);assert.deepEqual(next.groups,b.groups);
  assert.ok(next.cards.some((c,i)=>c.placement.x!==b.cards[i].placement.x||c.placement.y!==b.cards[i].placement.y),action+' must still move unlocked cards');
  for(let i=0;i<next.cards.length;i++){assert.equal(next.cards[i].placement.rotation,b.cards[i].placement.rotation);assert.equal(next.cards[i].placement.locked,false);}
  if(action==='horizontal'||action==='vertical'){
   const axis=action==='horizontal'?'x':'y',size=action==='horizontal'?'width':'height',boxes=next.cards.map(c=>layout.boardPlacementBounds(c.placement));
   for(const [start,end] of [[0,3],[3,6]]){const gap=boxes[start+1][axis]-boxes[start][axis]-boxes[start][size];assert.ok(gap>0);for(let i=start+2;i<=end;i++)near(boxes[i][axis]-boxes[i-1][axis]-boxes[i-1][size],gap);}
   assert.deepEqual(next.cards[0],b.cards[0]);assert.deepEqual(next.cards[6],b.cards[6]);
  }
 }
 assert.deepEqual(b,before);
});

test('bundle creation excludes group-locked members from eligibility and preserves their existing membership',()=>{
 const group=uid(),oldBundle=uid(),newBundle=uid(),b=boardWith([note({groupId:group.toUpperCase(),bundleId:oldBundle}),card('diamond',{bundleId:oldBundle}),groupLockDrawing(),note({bundleId:oldBundle,placement:position({locked:true})})]);
 b.groups=[{id:group,title:'Protected area',placement:position({locked:true})}];const before=copy(b);
 assert.equal(b.cards[0].placement,undefined);assert.equal(layout.isBoardCardLocked(b,b.cards[0]),true);
 assert.deepEqual(layout.bundleBoardSelection(b,[b.cards[0].id,b.cards[1].id],newBundle),b,'one editable member cannot create a bundle');
 const next=layout.bundleBoardSelection(b,[b.cards[1].id,b.cards[2].id],newBundle);
 assert.deepEqual(next.cards[0],b.cards[0]);assert.deepEqual(next.cards[3],b.cards[3]);assert.equal(next.cards[1].bundleId,newBundle);assert.equal(next.cards[2].bundleId,newBundle);
 assert.deepEqual(next.cards[2].strokes,b.cards[2].strokes);assert.deepEqual(next.groups,b.groups);assert.deepEqual(b,before);
});

test('unbundle expands membership while retaining group locks, individual locks and unrelated bundles',()=>{
 const group=uid(),bundle=uid(),otherBundle=uid(),b=boardWith([note({groupId:group.toUpperCase(),bundleId:bundle}),groupLockDrawing({bundleId:bundle.toUpperCase()}),card('square',{bundleId:bundle,placement:position({locked:true})}),note({bundleId:otherBundle})]);
 b.groups=[{id:group,title:'Locked area',placement:position({locked:true})}];const before=copy(b);
 const next=layout.unbundleBoardSelection(b,[b.cards[1].id]);const expected=copy(b);delete expected.cards[1].bundleId;
 assert.deepEqual(next,expected);assert.equal(next.cards[0].groupId,group.toUpperCase());assert.equal(next.cards[0].bundleId,bundle);assert.equal(next.cards[2].bundleId,bundle);assert.equal(next.cards[3].bundleId,otherBundle);assert.deepEqual(b,before);
});

test('locked presentation exports retain absent shape defaults and exact drawing geometry without changing document bytes',()=>{
 const group=uid(),cards=['rectangle','ellipse','line','arrow'].map((name,i)=>card(name,{color:'#A1b2C3',groupId:group.toUpperCase(),placement:position({x:i*340})}));
 const draw=groupLockDrawing({groupId:group,placement:position({x:1400,rotation:37})}),b=boardWith([...cards,draw]);b.groups=[{id:group,title:'Locked presentation',placement:position({width:2000,height:600,locked:true})}];
 const bytes=m.encodeWorkspaceMoodboard(b),value={document:b,revision:5,images:new Map()},svg=renderWorkspaceBoardSVG(value),html=renderWorkspaceBoardExport(value,labels);
 for(const c of cards){
  const open=c.shape==='line'||c.shape==='arrow',expected={fill:open?'none':'solid',stroke:c.color,strokeWidth:open?3:0,opacity:1};assert.deepEqual(shape.effectiveShapeStyle(c),expected);
  const markup=shape.renderBoardShapeSVG(c,c.placement.width,c.placement.height);assert.ok(markup.includes(`fill="${open?'none':c.color}" stroke="${c.color}" stroke-width="${open?3:0}"`));assert.equal(svg.split(markup).length-1,1);assert.equal(html.split(markup).length-1,1);assert.equal(Object.hasOwn(c,'style'),false);
 }
 const geometry=drawingGeometry(draw,300,180),markup=renderBoardDrawingSVG(draw,300,180);assert.equal(geometry.length,1);assert.deepEqual({fill:geometry[0].fill,opacity:geometry[0].opacity},{fill:'#12Ab34',opacity:.35});assert.ok(markup.includes(`d="${geometry[0].path}" fill="#12Ab34" opacity="0.35" stroke="none"`));
 assert.equal(svg.split(markup).length-1,1);assert.equal(html.split(markup).length-1,1);assert.match(html,/@media print/);assert.ok(svg.includes('rotate(37,150,90)'));assert.deepEqual(m.encodeWorkspaceMoodboard(b),bytes);
});

test('locked area removal cannot unlock its cards by dropping their area',()=>{
 const g={id:uid(),title:'Locked area',placement:position({locked:true})},b=boardWith([card('rectangle',{groupId:g.id})]);b.groups=[g];
 assert.equal(m.removeWorkspaceMoodboardGroup(b,g.id),b);assert.equal(b.cards[0].groupId,g.id);
});
