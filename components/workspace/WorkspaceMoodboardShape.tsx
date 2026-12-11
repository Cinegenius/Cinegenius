"use client";
import type {WorkspaceMoodboardShape as Shape} from '@/lib/browser-workspace-moodboard';
import {shapeGeometry} from '@/lib/workspace-moodboard-shapes';
import styles from './WorkspaceMoodboard.module.css';

export default function WorkspaceMoodboardShape({card,width,height}:{card:Shape;width:number;height:number}){
  const g=shapeGeometry(card,width,height);
  return <div className={styles.shape}>
    <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden="true"><path d={g.path} fill={g.fill} stroke={g.stroke} strokeWidth={g.strokeWidth} strokeLinecap="round" strokeLinejoin="round" opacity={g.opacity}/></svg>
    {!!card.text&&<span style={{opacity:g.opacity,color:g.fill==='none'?'#f1f4f7':'#111820'}}>{card.text}</span>}
  </div>;
}
