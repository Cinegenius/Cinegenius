"use client";
import {fetchSetup} from "@/lib/setup-fetch";
import {useState} from "react";
import {useTranslations} from "next-intl";
export default function ReminderUnsubscribe(){
 const t=useTranslations("SetupReminders"),[status,setStatus]=useState("idle");
 async function stop(){
  const token=new URLSearchParams(window.location.hash.slice(1)).get("token");
  if(!token){setStatus("error");return;}
  setStatus("saving");
  try{const r=await fetchSetup("/api/setup-reminders/unsubscribe",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({token})});if(!r.ok)throw new Error();setStatus("done");}
  catch{setStatus("error");}
 }
 return <main className="site-container min-h-screen py-28"><section className="mx-auto max-w-lg rounded-xl border border-border bg-bg-secondary p-6"><h1 className="text-2xl font-semibold">{t("unsubscribe")}</h1><p className="my-4 text-text-secondary">{t("unsubscribeInfo")}</p><p role="status">{status==="done"?t("unsubscribed"):status==="error"?t("error"):""}</p>{status!=="done"&&<button type="button" onClick={stop} disabled={status==="saving"} className="mt-4 min-h-11 rounded-lg bg-gold px-4 py-3 font-medium text-bg-primary disabled:opacity-50">{status==="saving"?t("loading"):t("unsubscribe")}</button>}</section></main>;
}
