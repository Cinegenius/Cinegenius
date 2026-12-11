import {boardPlacementBounds} from './workspace-moodboard-geometry';
export {resizeBoardPlacement,boardPlacementBounds} from './workspace-moodboard-geometry';
export type {BoardResizeCorner,BoardResizeOptions} from './workspace-moodboard-geometry';
import {validateWorkspaceMoodboard,type WorkspaceMoodboard,type WorkspaceMoodboardCard,type WorkspaceBoardPlacement} from './browser-workspace-moodboard';
export const BOARD_TEMPLATES=['film','treatment','camera','scene','locations','casting','art','commercial','documentary','pitch','storyboard','lighting','costume','makeup','sound','stunts','production','team','teamScene','continuity'] as const;
export type BoardTemplate=typeof BOARD_TEMPLATES[number];
export const BOARD_TEMPLATE_AUDIENCE:Record<BoardTemplate,'general'|'department'|'team'>={
 film:'general',treatment:'general',camera:'department',scene:'general',locations:'department',casting:'department',art:'department',commercial:'general',documentary:'general',pitch:'general',storyboard:'general',
 lighting:'department',costume:'department',makeup:'department',sound:'department',stunts:'department',production:'department',team:'team',teamScene:'team',continuity:'department',
};
export const placementFor=(card:WorkspaceMoodboardCard,index:number):WorkspaceBoardPlacement=>card.placement??{x:80+(index%3)*340,y:80+Math.floor(index/3)*300,width:card.span===2?620:300,height:card.kind==='color'?180:260,rotation:0,locked:false,layer:index};
export function isBoardCardLocked(board:WorkspaceMoodboard,card:WorkspaceMoodboardCard){return !!card.placement?.locked||!!board.groups?.find(g=>g.id.toLowerCase()===card.groupId?.toLowerCase())?.placement?.locked;}
export function spatialBoard(board:WorkspaceMoodboard):WorkspaceMoodboard{return {...board,version:board.version>=3?board.version:3,groups:board.groups??[],cards:board.cards.map((card,index)=>card.kind==='connector'?card:{...card,placement:placementFor(card,index)})};}
export function boardBounds(board:WorkspaceMoodboard,ids?:string[]){
 const wanted=ids?new Set(ids.map(id=>id.toLowerCase())):null;
 const boxes=board.cards.flatMap((c,i)=>c.kind!=='connector'&&(!wanted||wanted.has(c.id.toLowerCase()))?[boardPlacementBounds(placementFor(c,i))]:[]);
 if(!wanted)for(const group of board.groups??[])if(group.placement)boxes.push(boardPlacementBounds(group.placement));
 if(!boxes.length)return{x:0,y:0,width:1060,height:680};
 const x=Math.min(...boxes.map(p=>p.x)),y=Math.min(...boxes.map(p=>p.y));
 return{x:x-48,y:y-64,width:Math.max(320,Math.max(...boxes.map(p=>p.x+p.width))-x+96),height:Math.max(240,Math.max(...boxes.map(p=>p.y+p.height))-y+112)};
}
export function transformBoard(board:WorkspaceMoodboard,ids:string[],patch:(p:WorkspaceBoardPlacement,index:number)=>WorkspaceBoardPlacement){const next=spatialBoard(board);return validateWorkspaceMoodboard({...next,cards:next.cards.map((c,i)=>ids.includes(c.id)&&c.kind!=='connector'&&!isBoardCardLocked(next,c)?{...c,placement:patch(c.placement!,i)}:c)});}
export function arrangeBoard(board:WorkspaceMoodboard,ids:string[]){let n=0;return transformBoard(board,ids,p=>({...p,x:80+(n%3)*340,y:80+Math.floor(n++/3)*300,width:300,height:260,rotation:0}));}
export function pasteBoardCards(board:WorkspaceMoodboard,source:WorkspaceMoodboard,ids:string[]){
 const next=spatialBoard({...validateWorkspaceMoodboard(board),version:Math.max(board.version,source.version) as WorkspaceMoodboard['version']}),from=spatialBoard(validateWorkspaceMoodboard(source)),wanted=new Set(ids.map(id=>id.toLowerCase())),selected=from.cards.filter(c=>wanted.has(c.id.toLowerCase())),map=new Map(selected.map(c=>[c.id.toLowerCase(),crypto.randomUUID()])),groups=new Set(next.groups!.map(g=>g.id.toLowerCase())),bundles=new Map<string,string>();
 const added=selected.filter(c=>c.kind!=='connector'||map.has(c.from.toLowerCase())&&map.has(c.to.toLowerCase())).map((c,i)=>{
  const item={...c,id:map.get(c.id.toLowerCase())!,...(c.kind==='connector'?{from:map.get(c.from.toLowerCase())!,to:map.get(c.to.toLowerCase())!}:{placement:{...c.placement!,x:c.placement!.x+32,y:c.placement!.y+32,locked:false,layer:next.cards.length+i}})} as WorkspaceMoodboardCard;
  if(item.groupId&&!groups.has(item.groupId.toLowerCase()))delete item.groupId;
  if(item.bundleId){const key=item.bundleId.toLowerCase();if(!bundles.has(key))bundles.set(key,crypto.randomUUID());item.bundleId=bundles.get(key)!;}
  return item;
 });
 return{document:validateWorkspaceMoodboard({...next,cards:[...next.cards,...added]}),ids:added.map(c=>c.id)};
}
export function duplicateBoardCards(board:WorkspaceMoodboard,ids:string[]){return pasteBoardCards(board,board,ids);}
export const templateSections:Record<BoardTemplate,string[]>={film:['look','light','camera','art'],treatment:['brief','story','look'],camera:['camera','light','composition'],scene:['place','characters','action','look'],locations:['candidates','light','access'],casting:['characters','crew','references'],art:['costume','makeup','props','materials'],commercial:['brief','look','rhythm','delivery'],documentary:['research','characters','places','questions'],pitch:['brief','story','look','team'],storyboard:['opening','development','ending'],
 lighting:['brief','lighting','look','camera','schedule'],costume:['brief','characters','costume','materials','decisions'],makeup:['brief','characters','makeup','look','decisions'],sound:['brief','sound','places','schedule','feedback'],stunts:['brief','stunts','action','camera','schedule'],production:['brief','team','schedule','delivery','decisions'],team:['brief','team','schedule','decisions','feedback'],teamScene:['place','characters','action','lighting','sound','schedule','decisions','feedback'],continuity:['continuity','costume','makeup','props','lighting'],
};
/** Append an independent, labelled work area. Existing cards/groups are kept
 * byte-for-byte, including their absent placements and presentation membership. */
export function applyBoardTemplate(board:WorkspaceMoodboard,template:BoardTemplate,labels:Record<string,string>){
 const checked=validateWorkspaceMoodboard(board),base={...checked,version:Math.max(3,checked.version) as WorkspaceMoodboard['version'],groups:checked.groups??[]};
 const sections=templateSections[template],bounds=boardBounds(base),offset=base.cards.length||base.groups.length?Math.max(bounds.x+bounds.width,...base.groups.map(g=>g.placement?g.placement.x+g.placement.width:0))+120:60;
 // A compact three-column hierarchy keeps larger team templates navigable.
 const groups=sections.map((key,i)=>({id:crypto.randomUUID(),title:labels[key],placement:{x:offset+(i%3)*720,y:40+Math.floor(i/3)*740,width:680,height:680,rotation:0,locked:false,layer:-10}}));
 const cards=groups.map((g,i)=>({id:crypto.randomUUID(),kind:'note' as const,span:1 as const,tone:i===0?'accent' as const:'plain' as const,text:labels[sections[i]+'Hint'],groupId:g.id,placement:{x:g.placement.x+24,y:g.placement.y+60,width:632,height:160,rotation:0,locked:false,layer:base.cards.length+i}}));
 return validateWorkspaceMoodboard({...base,groups:[...base.groups,...groups],cards:[...base.cards,...cards]});
}
/** Attach at the rotated card boundary so the arrowhead remains visible. */
export function boardConnection(a:WorkspaceBoardPlacement,b:WorkspaceBoardPlacement){
 const center=(p:WorkspaceBoardPlacement)=>({x:p.x+p.width/2,y:p.y+p.height/2});
 const edge=(p:WorkspaceBoardPlacement,t:{x:number;y:number})=>{const c=center(p),dx=t.x-c.x,dy=t.y-c.y,r=p.rotation*Math.PI/180,lx=dx*Math.cos(r)+dy*Math.sin(r),ly=-dx*Math.sin(r)+dy*Math.cos(r);if(!dx&&!dy)return c;const f=Math.min(1,lx?p.width/2/Math.abs(lx):Infinity,ly?p.height/2/Math.abs(ly):Infinity);return{x:c.x+dx*f,y:c.y+dy*f};};
 return{from:edge(a,center(b)),to:edge(b,center(a))};
}

export type BoardAlignment = 'left'|'center'|'right'|'top'|'middle'|'bottom'|'horizontal'|'vertical';
/** Align visual bounds, preserving rotation, dimensions, array/layer order,
 * unrelated content and locked cards. Distribution fixes the outer cards and
 * each locked interior card, spacing edge-to-edge within each feasible segment.
 * A crowded segment stays unchanged instead of introducing negative gaps. */
export function alignBoardSelection(board:WorkspaceMoodboard,ids:string[],action:BoardAlignment):WorkspaceMoodboard{
 const checked=validateWorkspaceMoodboard(board),wanted=new Set(ids.map(id=>id.toLowerCase()));
 if(!['left','center','right','top','middle','bottom','horizontal','vertical'].includes(action))throw new RangeError('Invalid board alignment');
 const selected=checked.cards.flatMap((card,index)=>{
  if(card.kind==='connector'||!wanted.has(card.id.toLowerCase()))return [];
  const p=placementFor(card,index);return [{card,p,b:boardPlacementBounds(p),index,locked:isBoardCardLocked(checked,card)}];
 });
 if(selected.length<2||selected.every(item=>item.locked))return checked;
 const changes=new Map<string,WorkspaceBoardPlacement>();
 const move=(item:typeof selected[number],dx:number,dy:number)=>{
  if(item.locked||Math.abs(dx)<1e-9&&Math.abs(dy)<1e-9)return;
  changes.set(item.card.id,{...item.p,x:item.p.x+dx,y:item.p.y+dy});
 };
 if(action==='horizontal'||action==='vertical'){
  if(selected.length<3)return checked;
  const axis=action==='horizontal'?'x':'y',size=action==='horizontal'?'width':'height';
  const sorted=[...selected].sort((a,b)=>a.b[axis]-b.b[axis]||a.index-b.index);
  const anchors=sorted.flatMap((item,index)=>index===0||index===sorted.length-1||item.locked?[index]:[]);
  for(let k=1;k<anchors.length;k++){
   const left=anchors[k-1],right=anchors[k];if(right-left<2)continue;
   const inner=sorted.slice(left+1,right),start=sorted[left].b[axis]+sorted[left].b[size],end=sorted[right].b[axis];
   const gap=(end-start-inner.reduce((sum,item)=>sum+item.b[size],0))/(inner.length+1);
   if(gap<0)continue;
   let position=start+gap;
   for(const item of inner){const delta=position-item.b[axis];move(item,axis==='x'?delta:0,axis==='y'?delta:0);position+=item.b[size]+gap;}
  }
 }else{
  const left=Math.min(...selected.map(item=>item.b.x)),right=Math.max(...selected.map(item=>item.b.x+item.b.width));
  const top=Math.min(...selected.map(item=>item.b.y)),bottom=Math.max(...selected.map(item=>item.b.y+item.b.height));
  for(const item of selected){const b=item.b;move(item,
   action==='left'?left-b.x:action==='center'?(left+right-b.width)/2-b.x:action==='right'?right-b.width-b.x:0,
   action==='top'?top-b.y:action==='middle'?(top+bottom-b.height)/2-b.y:action==='bottom'?bottom-b.height-b.y:0);
  }
 }
 if(!changes.size||[...changes.values()].some(p=>Math.abs(p.x)>20000||Math.abs(p.y)>20000))return checked;
 return validateWorkspaceMoodboard({...checked,version:Math.max(3,checked.version) as WorkspaceMoodboard['version'],groups:checked.groups??[],cards:checked.cards.map(c=>changes.has(c.id)?{...c,placement:changes.get(c.id)!}:c)});
}

/** Selection membership only; manipulation helpers still respect each lock.
 * Presentation groupId never participates in this expansion. */
export function expandBoardSelection(board:WorkspaceMoodboard,ids:string[]):string[]{
 const wanted=new Set(ids.map(id=>id.toLowerCase()));
 const bundles=new Set(board.cards.filter(c=>wanted.has(c.id.toLowerCase())&&c.bundleId).map(c=>c.bundleId!.toLowerCase()));
 return board.cards.filter(c=>wanted.has(c.id.toLowerCase())||c.bundleId&&bundles.has(c.bundleId.toLowerCase())).map(c=>c.id);
}
/** Explicit v5 edit. Locked members keep their membership; no presentation areas
 * or rights are created. Existing bundles are expanded to include unlocked peers. */
export function bundleBoardSelection(board:WorkspaceMoodboard,ids:string[],bundleId:string=crypto.randomUUID()):WorkspaceMoodboard{
 const checked=validateWorkspaceMoodboard(board),wanted=new Set(expandBoardSelection(checked,ids));
 const editable=checked.cards.filter(c=>wanted.has(c.id)&&!isBoardCardLocked(checked,c));
 if(editable.length<2)return checked;
 return validateWorkspaceMoodboard({...checked,version:5,groups:checked.groups??[],cards:checked.cards.map(c=>wanted.has(c.id)&&!isBoardCardLocked(checked,c)?{...c,bundleId}:c)});
}
export function unbundleBoardSelection(board:WorkspaceMoodboard,ids:string[]):WorkspaceMoodboard{
 const checked=validateWorkspaceMoodboard(board),wanted=new Set(expandBoardSelection(checked,ids));
 return validateWorkspaceMoodboard({...checked,cards:checked.cards.map(c=>{
  if(!wanted.has(c.id)||isBoardCardLocked(checked,c)||!c.bundleId)return c;
  const next={...c};delete next.bundleId;return next;
 })});
}
