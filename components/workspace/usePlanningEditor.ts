"use client";
import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {flushSync} from 'react-dom';
import {useFormNavigation} from '@/contexts/FormDraftContext';
import {planningError} from '@/lib/workspace-planning-view';

/** Shared acknowledgement/CAS behaviour for project forms. No implicit write on render. */
export function usePlanningEditor<T>({initial,revision,canEdit,removed=false,write,assertCurrent,onSaved}:{initial:T;revision:number;canEdit:boolean;removed?:boolean;write:(value:T,revision:number)=>Promise<{value:T;revision:number}>;assertCurrent:()=>void;onSaved:(result:{value:T;revision:number;[key:string]:unknown},closeEditor:boolean)=>void}){
  const [draft,setDraft]=useState({value:initial,ack:initial,revision,observed:revision,removed}),[busy,setBusy]=useState(false),[error,setError]=useState('');
  if(draft.observed!==revision||draft.removed!==removed){
    if(removed){const local=Object.fromEntries(Object.entries(draft.value as Record<string,unknown>).filter(([key,value])=>JSON.stringify(value)!==JSON.stringify((draft.ack as Record<string,unknown>)[key])));setDraft({...draft,value:{...initial,...local},ack:initial,observed:revision,removed});}
    else setDraft(draft.value===draft.ack?{value:initial,ack:initial,revision,observed:revision,removed}:{...draft,observed:revision,removed});
  }
  const pending=useRef(false),alive=useRef(true);useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
  const dirty=JSON.stringify(draft.value)!==JSON.stringify(draft.ack);
  async function save(closeEditor=true){
    if(!canEdit||removed){setError('permissionLost');return false;}if(pending.current)return false;
    pending.current=true;setBusy(true);setError('');
    try{const result=await write(draft.value,draft.revision);assertCurrent();if(!alive.current)return false;
      flushSync(()=>{setDraft({value:result.value,ack:result.value,revision:result.revision,observed:result.revision,removed:false});setBusy(false);onSaved(result,closeEditor);});return true;
    }catch(cause){if(alive.current)setError(planningError(cause));return false;}
    finally{pending.current=false;if(alive.current)setBusy(false);}
  }
  const {register,notify}=useFormNavigation();
  const protectionId=useRef(Symbol('workspace-planning')),discarded=useRef(false),current=useRef({dirty,busy,save});
  useLayoutEffect(()=>{current.current={dirty,busy,save};});
  useEffect(()=>register(protectionId.current,{
    unsafe:()=>!discarded.current&&(current.current.dirty||current.current.busy),
    // The server's acknowledged canonical value may trim a title. The local
    // ack above is authoritative; comparing it to pre-normalized input is not.
    flush:()=>current.current.busy?Promise.resolve(false):current.current.save(false),
    discard:async()=>{discarded.current=true;},
  }),[register]);
  useEffect(()=>{notify();});
  return{value:draft.value,setValue:(value:T)=>setDraft(previous=>({...previous,value})),busy,error,dirty,save};
}
