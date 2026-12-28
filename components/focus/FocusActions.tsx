"use client";

import {useState, useSyncExternalStore} from "react";
import {Bookmark, Share2} from "lucide-react";
import {useTranslations} from "next-intl";
import {useAuth} from "@/lib/public-session";
import styles from "./Focus.module.css";

const changed = "cinegenius-focus-marks";
function subscribe(callback:()=>void) {
  window.addEventListener("storage",callback);
  window.addEventListener(changed,callback);
  return ()=>{window.removeEventListener("storage",callback); window.removeEventListener(changed,callback)};
}
function read(key:string) {
  try {return window.localStorage.getItem(key) || "[]"} catch {return "[]"}
}
function ids(data:string):string[] {
  try {
    const values:unknown=JSON.parse(data);
    return Array.isArray(values)?values.filter(id=>typeof id==="string" && /^[a-f0-9-]{36}$/.test(id)):[];
  } catch {return []}
}
// Local bookmarks only store IDs. Always intersect with the current public response.
export function useSavedFocus() {
  const {userId,isLoaded}=useAuth();
  const key="cg:focus:saved:"+(userId??"guest");
  const state=useSyncExternalStore(subscribe,()=>read(key),()=>"[]");
  const [failed,setFailed]=useState(false);
  function toggle(id:string) {
    const current=ids(read(key));
    try {
      localStorage.setItem(key,JSON.stringify(current.includes(id)?current.filter(v=>v!==id):[...current,id]));
      window.dispatchEvent(new Event(changed));
      setFailed(false);
    } catch {setFailed(true)}
  }
  return {saved:ids(state),toggle,failed,ready:isLoaded!==false};
}

export function FocusBookmark({marks,id,title}:{marks:ReturnType<typeof useSavedFocus>;id:string;title:string}) {
  const t=useTranslations("HomeNews");
  const active=marks.saved.includes(id);
  return <button className={styles.icon} disabled={!marks.ready} onClick={()=>marks.toggle(id)}
    aria-label={t(active?"remove":"saveHere")+" · "+title} aria-pressed={active}>
    <Bookmark aria-hidden size={20} fill={active?"currentColor":"none"}/>
  </button>;
}

export default function FocusActions({id,title}:{id:string;title:string}) {
  const t=useTranslations();
  const marks=useSavedFocus();
  const [feedback,setFeedback]=useState("");
  const [fallback,setFallback]=useState("");
  async function share(){
    const url=location.origin+"/spotlight/"+id;
    setFeedback("");setFallback("");
    if(navigator.share) {
      try {await navigator.share({title,url});return}
      catch(e){if(e instanceof DOMException && e.name==="AbortError")return}
    }
    try {await navigator.clipboard.writeText(url);setFeedback(t("Ui.text_641fd9b45f7b60"))}
    catch {setFallback(url)}
  }
  return <div className={styles.flex}>
    <FocusBookmark marks={marks} id={id} title={title}/>
    <button className={styles.action} onClick={share}><Share2 size={17} aria-hidden/>{t("locations.shareBtn")}</button>
    <span role="status">{marks.failed?t("HomeNews.savedUnavailable"):feedback}</span>
    {fallback && <input aria-label={t("Feedback.copy")} readOnly onFocus={event=>event.target.select()} value={fallback}/>}
  </div>;
}
