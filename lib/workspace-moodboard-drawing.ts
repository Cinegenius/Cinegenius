import {
  WORKSPACE_MOODBOARD_DRAWING_STROKE_LIMIT,
  WORKSPACE_MOODBOARD_DRAWING_POINT_LIMIT,
  type WorkspaceMoodboardDrawing,
  type WorkspaceMoodboardDrawingStroke,
} from './browser-workspace-moodboard';
export {WORKSPACE_MOODBOARD_DRAWING_STROKE_LIMIT, WORKSPACE_MOODBOARD_DRAWING_POINT_LIMIT};
export type {WorkspaceMoodboardDrawing, WorkspaceMoodboardDrawingPoint, WorkspaceMoodboardDrawingStroke} from './browser-workspace-moodboard';

export type WorkspaceMoodboardDrawingGeometry = {path:string;fill:string;opacity:number};
const inRange=(value:number,min:number,max:number)=>Number.isFinite(value)&&value>=min&&value<=max;
const number=(value:number)=>String(Number(value.toFixed(6)));
const xy=(x:number,y:number)=>`${number(x)} ${number(y)}`;
function checkedStroke(stroke:WorkspaceMoodboardDrawingStroke){
  if(!stroke||typeof stroke.color!=='string'||!/^#[0-9a-f]{6}$/i.test(stroke.color)||!inRange(stroke.width,0,40)||!inRange(stroke.opacity,0,1)||!Array.isArray(stroke.points)||stroke.points.length<1||stroke.points.length>WORKSPACE_MOODBOARD_DRAWING_POINT_LIMIT)throw new RangeError('Invalid drawing stroke');
  for(const p of stroke.points)if(!p||!inRange(p.x,0,1)||!inRange(p.y,0,1)||!inRange(p.pressure,0,1))throw new RangeError('Invalid drawing point');
}
/** A filled pressure outline in local placement units, never SVG instructions
 * supplied by a document. Pressure scales diameter from 25% to 100% of width;
 * zero pressure remains visible at pointer-down/up and a one-point tap is a dot.
 * Points map directly to (x*width,y*height). Clip the result to the rectangular
 * placement bounds in both JSX and exports; strokes can straddle those edges.
 * Each stroke is ONE filled path, so segment overlap does not multiply opacity.
 * Subpaths have the same winding and use SVG's default nonzero fill rule. */
export function drawingStrokePath(stroke:WorkspaceMoodboardDrawingStroke,width:number,height:number):string{
  checkedStroke(stroke);
  if(!inRange(width,80,6000)||!inRange(height,60,6000))throw new RangeError('Invalid drawing geometry');
  if(stroke.width===0)return '';
  const points=stroke.points.map(p=>({x:p.x*width,y:p.y*height,r:stroke.width*(.25+.75*p.pressure)/2}));
  const paths:string[]=[];
  for(let i=0;i<points.length;i++){
    const p=points[i],r=number(p.r);
    paths.push(`M ${xy(p.x+p.r,p.y)} A ${r} ${r} 0 1 1 ${xy(p.x-p.r,p.y)} A ${r} ${r} 0 1 1 ${xy(p.x+p.r,p.y)} Z`);
    if(!i)continue;
    const a=points[i-1],dx=p.x-a.x,dy=p.y-a.y,length=Math.hypot(dx,dy);
    if(!length)continue;
    const nx=-dy/length,ny=dx/length;
    paths.push(`M ${xy(a.x-nx*a.r,a.y-ny*a.r)} L ${xy(p.x-nx*p.r,p.y-ny*p.r)} L ${xy(p.x+nx*p.r,p.y+ny*p.r)} L ${xy(a.x+nx*a.r,a.y+ny*a.r)} Z`);
  }
  return paths.join(' ');
}
/** JSX uses <path d={path} fill={fill} opacity={opacity} stroke="none"/>. */
export function drawingGeometry(card:WorkspaceMoodboardDrawing,width:number,height:number):WorkspaceMoodboardDrawingGeometry[]{
  if(card.kind!=='drawing'||!Array.isArray(card.strokes)||card.strokes.length>WORKSPACE_MOODBOARD_DRAWING_STROKE_LIMIT||!inRange(width,80,6000)||!inRange(height,60,6000))throw new RangeError('Invalid drawing geometry');
  return card.strokes.map(stroke=>({path:drawingStrokePath(stroke,width,height),fill:stroke.color,opacity:stroke.opacity}));
}
const escapeAttribute=(value:string)=>value.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
export function renderBoardDrawingSVG(card:WorkspaceMoodboardDrawing,width:number,height:number):string{
  return drawingGeometry(card,width,height).map(g=>`<path d="${escapeAttribute(g.path)}" fill="${g.fill}" opacity="${g.opacity}" stroke="none"/>`).join('');
}
