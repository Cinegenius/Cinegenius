"use client";

import {useEffect,useRef,useState,type RefObject} from 'react';
import {lockBodyScroll} from '@/lib/body-scroll-lock';

/** Keep native and in-page fullscreen attached to the same mounted editor. */
export function useMoodboardFullscreen(root:RefObject<HTMLDivElement|null>){
 const [native,setNative]=useState(false),[expanded,setExpanded]=useState(false),[transitioning,setTransitioning]=useState(false);
 const busy=useRef(false),alive=useRef(true),restore=useRef<(()=>void)|null>(null);
 useEffect(()=>{
  alive.current=true;
  const sync=()=>setNative(document.fullscreenElement===root.current);
  const escape=(event:KeyboardEvent)=>{
   if(event.key!=='Escape'||document.fullscreenElement!==root.current||document.querySelector('dialog[open],[data-moodboard-panel]'))return;
   event.preventDefault();event.stopPropagation();void document.exitFullscreen().catch(()=>{});
  };
  document.addEventListener('fullscreenchange',sync);document.addEventListener('keydown',escape,true);
  return()=>{alive.current=false;document.removeEventListener('fullscreenchange',sync);document.removeEventListener('keydown',escape,true);};
 },[root]);
 useEffect(()=>{
  if(!expanded)return;
  const element=root.current;if(!element)return;
  const unlockBody=lockBodyScroll();
  const controls=()=>Array.from(element.querySelectorAll<HTMLElement>('button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex="0"],summary')).filter(e=>e.getClientRects().length>0);
  const key=(event:KeyboardEvent)=>{
   if(document.querySelector('dialog[open],[data-moodboard-panel]'))return;
   if(event.key==='Escape'){event.preventDefault();event.stopPropagation();setExpanded(false);}
   else if(event.key==='Tab'){const list=controls(),first=list[0],last=list.at(-1);if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}}
  };
  document.addEventListener('keydown',key,true);
  element.querySelector<HTMLElement>('[data-fullscreen-toggle]')?.focus({preventScroll:true});
  return()=>{document.removeEventListener('keydown',key,true);unlockBody();restore.current?.();restore.current=null;};
 },[expanded,root]);
 async function toggle(){
  if(busy.current)return;const element=root.current;if(!element)return;
  if(expanded){setExpanded(false);return;}
  busy.current=true;setTransitioning(true);
  try{
   if(document.fullscreenElement===element){await document.exitFullscreen();return;}
   if(element.requestFullscreen){try{await element.requestFullscreen();return;}catch{/* A denied or unsupported API falls back to the same in-page editor. */}}
   if(!alive.current)return;
   const ancestors: {element:HTMLElement;x:number;y:number}[]=[];
   for(let parent=element.parentElement;parent;parent=parent.parentElement)ancestors.push({element:parent,x:parent.scrollLeft,y:parent.scrollTop});
   const x=window.scrollX,y=window.scrollY;
   restore.current=()=>requestAnimationFrame(()=>{for(const saved of ancestors)saved.element.scrollTo(saved.x,saved.y);window.scrollTo(x,y);});
   setExpanded(true);
  }catch{/* Keep the current fullscreen state and its exit control on failure. */}
  finally{busy.current=false;if(alive.current)setTransitioning(false);}
 }
 return {fullscreen:native||expanded,expanded,transitioning,toggle};
}
