"use client";
import {useEffect,useLayoutEffect,useRef,useState,useId,type ReactNode,type PointerEvent,type CSSProperties} from 'react';
import {useTranslations} from 'next-intl';
import {Maximize,Minus,Plus,Hand,MousePointer2,Grid2X2,Scan,Lock} from 'lucide-react';
import {type WorkspaceMoodboard,type WorkspaceMoodboardCard} from '@/lib/browser-workspace-moodboard';
import {boardBounds,placementFor,spatialBoard,boardConnection} from '@/lib/workspace-moodboard-layout';
import s from './WorkspaceMoodboard.module.css';
type View={x:number;y:number;zoom:number};
type Gesture={pointer:number;start:{x:number;y:number};view:View;board:WorkspaceMoodboard;ids:string[];mode:'pan'|'move'|'resize';frame?:string};
type Props={board:WorkspaceMoodboard;selection:string[];onSelect:(ids:string[])=>void;onChange:(board:WorkspaceMoodboard)=>void;disabled:boolean;preview:boolean;renderCard:(card:WorkspaceMoodboardCard,zoom:number)=>ReactNode;focus:number;frame?:string;onEdit?:(card:WorkspaceMoodboardCard)=>void;onGesture?:(active:boolean)=>void;tools?:ReactNode;selectionTools?:ReactNode};
const bounded=(v:number,min=-20000,max=20000)=>Math.max(min,Math.min(max,Math.round(v)));
export default function WorkspaceMoodboardCanvas({board,selection,onSelect,onChange,disabled,preview,renderCard,focus,frame,onGesture,onEdit,tools,selectionTools}:Props){
 const marker=useId().replaceAll(':','');
 const wt=useTranslations('MoodboardWorkflow'),t=useTranslations('MoodboardStudio'),[view,setView]=useState<View>({x:40,y:40,zoom:.8}),[size,setSize]=useState({width:900,height:600}),[hand,setHand]=useState(false),[grid,setGrid]=useState(true),[draft,setDraft]=useState<WorkspaceMoodboard|null>(null);
 const root=useRef<HTMLDivElement>(null),gesture=useRef<Gesture|null>(null),space=useRef(false),latest=useRef(board);useLayoutEffect(()=>{latest.current=board;},[board]);
 const content=draft??board;
 useLayoutEffect(()=>{const el=root.current;if(!el)return;const observe=new ResizeObserver(()=>{const r=el.getBoundingClientRect();setSize({width:r.width,height:r.height});});observe.observe(el);return()=>observe.disconnect();},[]);
 function fit(ids?:string[]){const el=root.current,r=el?.getBoundingClientRect(),studio=el?.closest<HTMLElement>("[data-expanded]"),sr=studio?.getBoundingClientRect(),chrome=studio?parseFloat(getComputedStyle(studio).getPropertyValue("--board-chrome-height"))||0:0,top=Math.max(0,(sr?sr.top+chrome:0)-(r?.top??0)),nav=Array.from(document.querySelectorAll<HTMLElement>("[data-site-bottom-nav],[data-native-app-bottom-nav]")).map(n=>n.getBoundingClientRect()).filter(n=>n.width>0&&n.height>0&&n.top<window.innerHeight),screenBottom=studio?.matches(":fullscreen,[data-expanded=true]")?window.innerHeight:Math.min(window.innerHeight,...nav.map(n=>n.top)),bottom=Math.min(r?.height??size.height,(sr?.bottom??screenBottom)-(r?.top??0),screenBottom-(r?.top??0)),height=Math.max(160,bottom-top);const b=boardBounds(latest.current,ids),f=frame?latest.current.groups?.find(g=>g.id===frame):undefined;let box=f?.placement??b;if(f&&!f.placement)box=boardBounds(latest.current,latest.current.cards.filter(c=>c.groupId?.toLowerCase()===frame?.toLowerCase()).map(c=>c.id));const z=Math.min(1,Math.max(.08,Math.min((size.width-48)/box.width,(height-128)/box.height)));setView({x:(size.width-box.width*z)/2-box.x*z,y:top+72+(height-128-box.height*z)/2-box.y*z,zoom:z});}
 // Fit on opening, resize, or explicit focus; editing never resets the user's viewport.
 useEffect(()=>{const tick=requestAnimationFrame(()=>fit(selection.length?selection:undefined));return()=>cancelAnimationFrame(tick);
 // View changes deliberately exclude edits and selection-only changes.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[size.width,size.height,focus,frame]);
 useEffect(()=>{const down=(e:KeyboardEvent)=>{if(e.code==='Space'&&root.current?.contains(document.activeElement)&&!(e.target as HTMLElement)?.closest('input,textarea,select,button,[contenteditable]')){space.current=true;e.preventDefault();}};const up=()=>{space.current=false;};window.addEventListener('keydown',down);window.addEventListener('keyup',up);window.addEventListener('blur',up);return()=>{window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('blur',up);};},[]);
 useEffect(()=>{if(!disabled)return;gesture.current=null;const tick=requestAnimationFrame(()=>{setDraft(null);onGesture?.(false);});return()=>cancelAnimationFrame(tick);},[disabled,onGesture]);
 function zoom(factor:number,cx=size.width/2,cy=size.height/2){setView(v=>{const z=Math.min(2.5,Math.max(.08,v.zoom*factor));return{x:cx-(cx-v.x)*z/v.zoom,y:cy-(cy-v.y)*z/v.zoom,zoom:z};});}
 useEffect(()=>{const el=root.current;if(!el)return;const wheel=(e:WheelEvent)=>{if(!hand&&!space.current&&!e.ctrlKey&&!e.metaKey)return;if((e.target as HTMLElement).closest('[data-board-interactive],input,textarea,select'))return;e.preventDefault();if(e.ctrlKey||e.metaKey){const b=el.getBoundingClientRect(),cx=e.clientX-b.left,cy=e.clientY-b.top,factor=Math.exp(-e.deltaY*.008);setView(v=>{const z=Math.min(2.5,Math.max(.08,v.zoom*factor));return{x:cx-(cx-v.x)*z/v.zoom,y:cy-(cy-v.y)*z/v.zoom,zoom:z};});}else setView(v=>({...v,x:v.x-e.deltaX,y:v.y-e.deltaY}));};el.addEventListener('wheel',wheel,{passive:false});return()=>el.removeEventListener('wheel',wheel);},[hand]);
 function start(e:PointerEvent,id?:string,resize=false,frameId?:string){
  if(e.button!==0&&e.button!==1)return;if((e.target as HTMLElement).closest('[data-board-interactive]')&&!resize)return;
  e.stopPropagation();
  // A first finger gesture scrolls the page; select a card before dragging it.
  if(e.pointerType==='touch'&&!hand&&!space.current&&!e.altKey&&!resize&&(!id||!selection.includes(id))){if(id)onSelect([id]);return;}
  e.preventDefault();root.current?.focus({preventScroll:true});const pan=e.button===1||hand||space.current||e.altKey;
  if(pan||!id&&!frameId){if(!pan)onSelect([]);gesture.current={pointer:e.pointerId,start:{x:e.clientX,y:e.clientY},view,board:latest.current,ids:[],mode:'pan'};}
  else{
   let ids=frameId?latest.current.cards.filter(c=>c.groupId?.toLowerCase()===frameId.toLowerCase()).map(c=>c.id):selection.includes(id!)?selection:[id!];
   if(e.shiftKey&&id&&!resize){onSelect(selection.includes(id)?selection.filter(x=>x!==id):[...selection,id]);return;}
   onSelect(ids);if(disabled||preview)return;
   ids=ids.filter(key=>{const card=latest.current.cards.find(c=>c.id===key);return card&&card.kind!=='connector'&&!placementFor(card,latest.current.cards.indexOf(card)).locked;});
   if(frameId&&latest.current.groups?.find(g=>g.id===frameId)?.placement?.locked)return;
   const base=spatialBoard(latest.current);if(frameId){const box=boardBounds(base,base.cards.filter(c=>c.groupId?.toLowerCase()===frameId.toLowerCase()).map(c=>c.id));base.groups=base.groups?.map(g=>g.id===frameId&&!g.placement?{...g,placement:{...box,rotation:0,locked:false,layer:-10}}:g);}
   gesture.current={pointer:e.pointerId,start:{x:e.clientX,y:e.clientY},view,board:base,ids,mode:resize?'resize':'move',frame:frameId};onGesture?.(true);
  }
  e.currentTarget.setPointerCapture(e.pointerId);
 }
 function move(e:PointerEvent){const g=gesture.current;if(!g||g.pointer!==e.pointerId)return;const dx=(e.clientX-g.start.x)/g.view.zoom,dy=(e.clientY-g.start.y)/g.view.zoom;if(g.mode==='pan'){setView({...g.view,x:g.view.x+e.clientX-g.start.x,y:g.view.y+e.clientY-g.start.y});return;}
  const snap=(n:number)=>e.shiftKey?Math.round(n/20)*20:n;
  setDraft({...g.board,cards:g.board.cards.map(c=>{if(c.kind==='connector'||!g.ids.includes(c.id))return c;const p=c.placement!,aspect=c.kind==='image'?c.crop?.aspect:undefined,ratio=aspect==='16:9'?16/9:aspect==='9:16'?9/16:aspect==='4:3'?4/3:aspect==='2.39:1'?2.39:null,w=bounded(snap(p.width+dx),80,6000),h=ratio?bounded(w/ratio+(c.kind==='image'&&c.caption?40:0),60,6000):bounded(snap(p.height+dy),60,6000);return{...c,placement:g.mode==='resize'?{...p,width:w,height:h}:{...p,x:bounded(snap(p.x+dx)),y:bounded(snap(p.y+dy))}};}),groups:g.board.groups?.map(f=>f.id===g.frame&&f.placement?{...f,placement:{...f.placement,x:bounded(snap(f.placement.x+dx)),y:bounded(snap(f.placement.y+dy))}}:f)});
 }
 function end(e:PointerEvent,cancel=false){const g=gesture.current;if(!g||g.pointer!==e.pointerId)return;gesture.current=null;if(!cancel&&draft&&!disabled&&!preview)onChange(draft);setDraft(null);onGesture?.(false);}
 const inFrame=new Set(content.cards.filter(c=>!preview||!frame||c.groupId?.toLowerCase()===frame?.toLowerCase()).map(c=>c.id.toLowerCase()));
 const visible=content.cards.filter(c=>c.kind==='connector'?inFrame.has(c.from.toLowerCase())&&inFrame.has(c.to.toLowerCase()):inFrame.has(c.id.toLowerCase()));
 const frames=(content.groups??[]).filter(g=>!preview||!frame||g.id===frame).map(g=>{const cards=content.cards.filter(c=>c.groupId?.toLowerCase()===g.id.toLowerCase()),b=boardBounds(content,cards.map(c=>c.id));return{...g,box:g.placement??{...b,rotation:0,layer:-10,locked:false}};});
 const navigationControls=<div className={s.canvasBottom}><span>{t(preview?'presentationHint':'navigationHint')}</span><div className={s.segment}><button onClick={()=>zoom(1/1.2)} aria-label={t('zoomOut')}><Minus size={17}/></button><output>{Math.round(view.zoom*100)}%</output><button onClick={()=>zoom(1.2)} aria-label={t('zoomIn')}><Plus size={17}/></button><button onClick={()=>fit(selection.length&&!preview?selection:undefined)} title={t('focus')} aria-label={t('focus')}><Scan size={18}/></button><button onClick={()=>fit()} title={t('fit')} aria-label={t('fit')}><Maximize size={18}/></button></div></div>;
 return <div className={s.canvasArea} data-preview={preview} data-tools={!!tools} style={{'--board-zoom':view.zoom} as CSSProperties}>
  {tools&&<div className={s.insertDock} data-board-interactive>{tools}</div>}
  <div className={s.canvasStage}>
  {!preview&&<div className={s.canvasControls}><div className={s.canvasTop}><div className={s.segment}><button title={t('select')} aria-label={t('select')} aria-pressed={!hand} onClick={()=>setHand(false)}><MousePointer2 size={18}/></button><button title={t('pan')} aria-label={t('pan')} aria-pressed={hand} onClick={()=>setHand(true)}><Hand size={18}/></button></div><button title={t('grid')} aria-label={t('grid')} aria-pressed={grid} onClick={()=>setGrid(v=>!v)}><Grid2X2 size={18}/></button></div>{selectionTools}</div>}
  <div ref={root} className={s.canvas} role="group" aria-label={t('canvas')} tabIndex={0} data-grid={grid&&!preview} data-hand={hand} onPointerDown={e=>start(e)} onPointerMove={move} onPointerUp={e=>end(e)} onPointerCancel={e=>end(e,true)} onLostPointerCapture={e=>end(e,true)} onKeyDown={e=>{if(e.key==='0'){e.preventDefault();fit();}if(e.key==='1'){e.preventDefault();fit(selection.length?selection:undefined);}if(e.key==='+'||e.key==='='){e.preventDefault();zoom(1.2);}if(e.key==='-'){e.preventDefault();zoom(1/1.2);}}}>
   <div className={s.world} style={{transform:`translate(${view.x}px,${view.y}px) scale(${view.zoom})`}}>
    {frames.map(g=><section key={g.id} className={s.frame} style={{left:g.box.x,top:g.box.y,width:g.box.width,height:g.box.height}} aria-label={g.title}><button style={{minHeight:44/view.zoom,minWidth:44/view.zoom,fontSize:12/view.zoom,top:-44/view.zoom,maxWidth:g.box.width,overflow:'hidden',whiteSpace:'nowrap',textOverflow:'ellipsis'}} title={g.title} disabled={preview} onPointerDown={e=>start(e,undefined,false,g.id)}>{g.title}{g.box.locked&&<Lock size={14}/>}</button></section>)}
    <svg className={s.connections} aria-hidden="true"><defs><marker id={marker} markerWidth="10" markerHeight="10" refX="9" refY="5" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="#c8f42a"/></marker></defs>{visible.filter(c=>c.kind==='connector').map(c=>{if(c.kind!=='connector')return null;const a=content.cards.find(x=>x.id.toLowerCase()===c.from.toLowerCase()),b=content.cards.find(x=>x.id.toLowerCase()===c.to.toLowerCase());if(!a||!b)return null;const p=placementFor(a,content.cards.indexOf(a)),q=placementFor(b,content.cards.indexOf(b)),line=boardConnection(p,q);return<g key={c.id}><line x1={line.from.x} y1={line.from.y} x2={line.to.x} y2={line.to.y} stroke="#c8f42a" strokeWidth="2" markerEnd={`url(#${marker})`}/><text x={(p.x+p.width/2+q.x+q.width/2)/2} y={(p.y+p.height/2+q.y+q.height/2)/2-10} fill="#e7f1ce" fontSize="14">{c.label}</text></g>;})}</svg>
    {visible.filter(c=>c.kind!=='connector').map(c=>{const p=placementFor(c,content.cards.indexOf(c)),selected=!preview&&selection.includes(c.id);return <article key={c.id} className={s.item} data-kind={c.kind} data-selected={selected} data-locked={p.locked} style={{left:p.x,top:p.y,width:p.width,height:p.height,transform:`rotate(${p.rotation}deg)`,zIndex:p.layer}} onPointerDown={e=>start(e,c.id)} onDoubleClick={e=>{if((e.target as HTMLElement).closest('[data-board-interactive]'))return;onSelect([c.id]);if(!disabled&&!preview&&['note','image','shape'].includes(c.kind))onEdit?.(c);else fit([c.id]);}} role="button" tabIndex={preview?-1:0} aria-label={t('element',{number:content.cards.indexOf(c)+1})} aria-pressed={selected} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();onSelect([c.id]);if(!disabled&&!preview)onEdit?.(c);}if(!disabled&&!preview&&['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();e.stopPropagation();if(p.locked)return;const step=e.shiftKey?20:2,base=spatialBoard(board);onChange({...base,cards:base.cards.map(a=>a.id===c.id?{...a,placement:{...p,x:bounded(p.x+(e.key==='ArrowRight'?step:e.key==='ArrowLeft'?-step:0)),y:bounded(p.y+(e.key==='ArrowDown'?step:e.key==='ArrowUp'?-step:0))}}:a)});}}}>
     {renderCard(c,view.zoom)}{c.favorite&&<span className={s.favorite}>★</span>}{p.locked&&!preview&&<span className={s.locked}><Lock size={14}/></span>}{selected&&!disabled&&!p.locked&&<button style={{width:44/view.zoom,height:44/view.zoom,right:-22/view.zoom,bottom:-22/view.zoom}} className={s.resize} aria-label={t('resize')} onPointerDown={e=>start(e,c.id,true)}/>}
    </article>;})}
   </div>
   {!board.cards.length&&<div className={s.emptyCanvas}><MousePointer2 size={32}/><h2>{preview?wt('emptySelection'):t('emptyTitle')}</h2>{!preview&&<p>{t('emptyHint')}</p>}</div>}
  </div>
  {navigationControls}
  </div>
 </div>;
}
