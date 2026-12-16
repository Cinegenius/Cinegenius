"use client";
import {useEffect,useRef,type ReactNode} from 'react';
import MessagingDialog from '@/components/messaging/MessagingDialog';
import {BEFORE_FORM_NAVIGATION_EVENT,type FormNavigationDetail} from '@/lib/form-navigation-events';
/** Suspend the native top layer while the shared unsaved-changes guard asks
 * about the board. Staying restores this exact dialog and selection/focus. */
export default function WorkspaceMoodboardDialog({title,onClose,children,className,busy=false}:{title:string;onClose:()=>void;children:ReactNode;className?:string;busy?:boolean}){
 const surface=useRef<HTMLDivElement>(null);
 useEffect(()=>{const before=(event:Event)=>{const dialog=surface.current?.closest('dialog'),focused=document.activeElement;if(!dialog?.open)return;dialog.close();(event as CustomEvent<FormNavigationDetail>).detail?.onStay(()=>{if(dialog.isConnected&&!dialog.open){dialog.showModal();if(focused instanceof HTMLElement&&dialog.contains(focused))focused.focus();}});};window.addEventListener(BEFORE_FORM_NAVIGATION_EVENT,before);return()=>window.removeEventListener(BEFORE_FORM_NAVIGATION_EVENT,before);},[]);
 return <div data-board-interactive onKeyDown={event=>event.stopPropagation()} onCopy={event=>event.stopPropagation()} onPaste={event=>event.stopPropagation()}><MessagingDialog open title={title} busy={busy} onClose={onClose} className={className}><div ref={surface} data-moodboard-dialog>{children}</div></MessagingDialog></div>;
}
