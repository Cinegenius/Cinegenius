"use client";

import {useState} from "react";
import MediaImage from "@/components/MediaImage";
import s from "./StoryLinks.module.css";

export default function ProfileStoryImage({src}:{src:string}) {
  const [failed,setFailed]=useState(false);
  if (failed) return null;
  return <span className={s.cover}>
    <MediaImage src={src} alt="" fill unoptimized loading="lazy" mediaSize="thumbnail" onError={()=>setFailed(true)}/>
  </span>;
}
