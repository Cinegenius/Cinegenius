"use client";

import {useEffect,useState,type ReactNode} from "react";
import type {FocusKind} from "@/lib/focus";
import s from "./Focus.module.css";

export type ArticleSection={id:FocusKind;label:string;content:ReactNode};

export default function ArticleTabs({sections,label}:{sections:ArticleSection[];label:string}) {
  const [selected,setSelected]=useState("");
  useEffect(()=>{
    const sync=()=>setSelected(window.location.hash.slice(1));
    sync();
    window.addEventListener("hashchange",sync);
    return ()=>window.removeEventListener("hashchange",sync);
  },[]);
  const active=sections.find(section=>section.id===selected)??sections[0];
  return <>
    <nav className={s.articleTabs} aria-label={label}>
      {sections.map(({id,label})=><button key={id} type="button" id={"show-"+id}
        aria-pressed={active.id===id} aria-controls={"topic-"+id}
        onClick={()=>{
          setSelected(id);
          window.history.replaceState(window.history.state,"","#"+id);
        }}>{label}</button>)}
    </nav>
    {sections.map(({id,content})=><section key={id} hidden={id!==active.id}
      id={"topic-"+id} aria-labelledby={"show-"+id} className={s.topic}>{content}</section>)}
  </>;
}
