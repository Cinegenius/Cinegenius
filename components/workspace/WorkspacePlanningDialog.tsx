"use client";
import {createContext,useContext,useEffect,useRef,type ReactNode,type MouseEvent} from 'react';
import Link from './WorkspaceLink';
import {useRouter} from 'next/navigation';
import MessagingDialog from '@/components/messaging/MessagingDialog';
import {useFormNavigation} from '@/contexts/FormDraftContext';
import ui from './WorkspacePlanning.module.css';
import {BEFORE_FORM_NAVIGATION_EVENT,type FormNavigationDetail} from '@/lib/form-navigation-events';
const Navigation=createContext<((action:()=>void)=>void)|null>(null);
export function usePlanningNavigation(){const local=useContext(Navigation),{leave}=useFormNavigation();return local??((action:()=>void)=>{leave(action,{withinSurface:true});});}
/** Keep the editor mounted while moving its native dialog out of the top layer,
 * so the existing draft recovery prompt remains keyboard/pointer accessible. */
export default function WorkspacePlanningDialog({title,onClose,children}:{title:string;onClose:()=>void;children:ReactNode}){
 const surface=useRef<HTMLDivElement>(null),{leave}=useFormNavigation();
 useEffect(()=>{
   const before=(event:Event)=>{
     const dialog=surface.current?.closest('dialog'),focused=document.activeElement;
     if(!dialog?.open)return;
     dialog.close();
     (event as CustomEvent<FormNavigationDetail>).detail?.onStay(()=>{
       if(dialog.isConnected&&!dialog.open){dialog.showModal();if(focused instanceof HTMLElement&&dialog.contains(focused))focused.focus();}
     });
   };
   window.addEventListener(BEFORE_FORM_NAVIGATION_EVENT,before);
   return()=>window.removeEventListener(BEFORE_FORM_NAVIGATION_EVENT,before);
 },[]);
 const navigate=(action:()=>void)=>{
   const dialog=surface.current?.closest('dialog'),focused=document.activeElement;
   const restore=()=>{if(dialog?.isConnected&&!dialog.open){dialog.showModal();if(focused instanceof HTMLElement&&dialog.contains(focused))focused.focus();}};
   dialog?.close();if(!leave(action,{withinSurface:true,onStay:restore}))restore();
 };
 return <MessagingDialog open title={title} onClose={()=>navigate(onClose)} className={ui.dialog}><div ref={surface}><Navigation.Provider value={navigate}>{children}</Navigation.Provider></div></MessagingDialog>;
}
export function WorkspacePlanningLink({href,className,children}:{href:string;className?:string;children:ReactNode}){
 const navigate=usePlanningNavigation(),router=useRouter();
 const click=(event:MouseEvent<HTMLAnchorElement>)=>{if(event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;event.preventDefault();navigate(()=>router.push(href));};
 return <Link href={href} className={className} data-context-back onClick={click}>{children}</Link>;
}
