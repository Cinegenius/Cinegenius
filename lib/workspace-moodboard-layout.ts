import {validateWorkspaceMoodboard,type WorkspaceMoodboard,type WorkspaceMoodboardCard,type WorkspaceBoardPlacement} from './browser-workspace-moodboard';
export const BOARD_TEMPLATES=['film','treatment','camera','scene','locations','casting','art','commercial','documentary','pitch','storyboard'] as const;
export type BoardTemplate=typeof BOARD_TEMPLATES[number];
export const placementFor=(card:WorkspaceMoodboardCard,index:number):WorkspaceBoardPlacement=>card.placement??{x:80+(index%3)*340,y:80+Math.floor(index/3)*300,width:card.span===2?620:300,height:card.kind==='color'?180:260,rotation:0,locked:false,layer:index};
export function spatialBoard(board:WorkspaceMoodboard):WorkspaceMoodboard{return {...board,version:board.version===4?4:3,groups:board.groups??[],cards:board.cards.map((card,index)=>card.kind==='connector'?card:{...card,placement:placementFor(card,index)})};}
export function boardBounds(board:WorkspaceMoodboard,ids?:string[]){
 const boxes=board.cards.filter(c=>c.kind!=='connector'&&(!ids||ids.includes(c.id))).map(c=>{const p=placementFor(c,board.cards.indexOf(c)),r=Math.abs(p.rotation)*Math.PI/180,w=Math.abs(Math.cos(r))*p.width+Math.abs(Math.sin(r))*p.height,h=Math.abs(Math.sin(r))*p.width+Math.abs(Math.cos(r))*p.height;return{x:p.x+(p.width-w)/2,y:p.y+(p.height-h)/2,width:w,height:h};});
 if(!boxes.length)return{x:0,y:0,width:1060,height:680};const x=Math.min(...boxes.map(p=>p.x)),y=Math.min(...boxes.map(p=>p.y));return{x:x-48,y:y-64,width:Math.max(320,Math.max(...boxes.map(p=>p.x+p.width))-x+96),height:Math.max(240,Math.max(...boxes.map(p=>p.y+p.height))-y+112)};
}
export function transformBoard(board:WorkspaceMoodboard,ids:string[],patch:(p:WorkspaceBoardPlacement,index:number)=>WorkspaceBoardPlacement){const next=spatialBoard(board);return validateWorkspaceMoodboard({...next,cards:next.cards.map((c,i)=>ids.includes(c.id)&&c.kind!=='connector'&&!c.placement!.locked?{...c,placement:patch(c.placement!,i)}:c)});}
export function arrangeBoard(board:WorkspaceMoodboard,ids:string[]){let n=0;return transformBoard(board,ids,p=>({...p,x:80+(n%3)*340,y:80+Math.floor(n++/3)*300,width:300,height:260,rotation:0}));}
export function pasteBoardCards(board:WorkspaceMoodboard,source:WorkspaceMoodboard,ids:string[]){
 const next=spatialBoard({...board,version:source.version===4?4:board.version}),from=spatialBoard(source),wanted=new Set(ids.map(id=>id.toLowerCase())),selected=from.cards.filter(c=>wanted.has(c.id.toLowerCase())),map=new Map(selected.map(c=>[c.id.toLowerCase(),crypto.randomUUID()])),groups=new Set(next.groups!.map(g=>g.id.toLowerCase()));
 const added=selected.filter(c=>c.kind!=='connector'||map.has(c.from.toLowerCase())&&map.has(c.to.toLowerCase())).map((c,i)=>{
  const item={...c,id:map.get(c.id.toLowerCase())!,...(c.kind==='connector'?{from:map.get(c.from.toLowerCase())!,to:map.get(c.to.toLowerCase())!}:{placement:{...c.placement!,x:c.placement!.x+32,y:c.placement!.y+32,locked:false,layer:next.cards.length+i}})} as WorkspaceMoodboardCard;
  if(item.groupId&&!groups.has(item.groupId.toLowerCase()))delete item.groupId;return item;
 });
 return{document:validateWorkspaceMoodboard({...next,cards:[...next.cards,...added]}),ids:added.map(c=>c.id)};
}
export function duplicateBoardCards(board:WorkspaceMoodboard,ids:string[]){return pasteBoardCards(board,board,ids);}
export const templateSections:Record<BoardTemplate,string[]>={film:['look','light','camera','art'],treatment:['brief','story','look'],camera:['camera','light','composition'],scene:['place','characters','action','look'],locations:['candidates','light','access'],casting:['characters','crew','references'],art:['costume','makeup','props','materials'],commercial:['brief','look','rhythm','delivery'],documentary:['research','characters','places','questions'],pitch:['brief','story','look','team'],storyboard:['opening','development','ending']};
export function applyBoardTemplate(board:WorkspaceMoodboard,template:BoardTemplate,labels:Record<string,string>){
 const base=spatialBoard(board),sections=templateSections[template],bounds=boardBounds(base),offset=base.cards.length?bounds.x+bounds.width+120:60,groups=sections.map((key,i)=>({id:crypto.randomUUID(),title:labels[key],placement:{x:offset+i*720,y:40,width:680,height:680,rotation:0,locked:false,layer:-10}}));
 const cards=groups.map((g,i)=>({id:crypto.randomUUID(),kind:'note' as const,span:1 as const,tone:'plain' as const,text:labels[sections[i]+'Hint'],groupId:g.id,placement:{x:offset+24+i*720,y:100,width:620,height:160,rotation:0,locked:false,layer:i}}));
 return validateWorkspaceMoodboard({...base,groups:[...base.groups!,...groups],cards:[...base.cards,...cards]});
}
/** Attach at the rotated card boundary so the arrowhead remains visible. */
export function boardConnection(a:WorkspaceBoardPlacement,b:WorkspaceBoardPlacement){
 const center=(p:WorkspaceBoardPlacement)=>({x:p.x+p.width/2,y:p.y+p.height/2});
 const edge=(p:WorkspaceBoardPlacement,t:{x:number;y:number})=>{const c=center(p),dx=t.x-c.x,dy=t.y-c.y,r=p.rotation*Math.PI/180,lx=dx*Math.cos(r)+dy*Math.sin(r),ly=-dx*Math.sin(r)+dy*Math.cos(r);if(!dx&&!dy)return c;const f=Math.min(1,lx?p.width/2/Math.abs(lx):Infinity,ly?p.height/2/Math.abs(ly):Infinity);return{x:c.x+dx*f,y:c.y+dy*f};};
 return{from:edge(a,center(b)),to:edge(b,center(a))};
}
