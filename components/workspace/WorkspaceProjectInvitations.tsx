"use client";
import {useRef,useState,useEffect} from 'react';
import {useTranslations} from 'next-intl';
import type {WorkspaceProjectClient,WorkspaceProjectInvitation} from '@/lib/workspace-project-types';
import styles from './Workspace.module.css';
export default function WorkspaceProjectInvitations({invitations,client,busy,assertCurrent,onChanged}:{invitations:WorkspaceProjectInvitation[];client:WorkspaceProjectClient|null;busy:boolean;assertCurrent:()=>void;onChanged:()=>void}){
  const t=useTranslations('BrowserWorkspace'),[pending,setPending]=useState<string|null>(null),[error,setErrorKey]=useState(''),writing=useRef(false),alive=useRef(true);
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
  async function respond(invitation:WorkspaceProjectInvitation,action:'accept'|'decline'){
    if(!client||busy||writing.current)return;writing.current=true;setPending(invitation.projectId);setErrorKey('');
    try{await client.changeMembership({id:invitation.projectId,revision:invitation.revision},{action});assertCurrent();if(alive.current)onChanged();}
    catch(cause){if(alive.current)setErrorKey((cause as {status?:number}).status===409?'conflict':'saveFailed');}
    finally{writing.current=false;if(alive.current)setPending(null);}
  }
  if(!invitations.length)return null;
  return <section className={styles.invitationPanel} aria-label={t('projectInvitations')}><h2>{t('projectInvitations')}</h2>{error&&<p role="alert">{t(error)}</p>}{invitations.map(invitation=><article className={styles.memberRow} key={invitation.projectId}><div><strong>{invitation.title}</strong><p className={styles.hint}>{t('projectRole_'+invitation.role)}</p></div><div><button className={styles.primary} disabled={busy||!!pending} onClick={()=>void respond(invitation,'accept')}>{t('acceptProjectInvitation')}</button><button disabled={busy||!!pending} onClick={()=>void respond(invitation,'decline')}>{t('declineProjectInvitation')}</button></div></article>)}</section>;
}
