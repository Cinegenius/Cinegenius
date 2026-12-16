'use client';
import {useSyncExternalStore} from 'react';
import {useSearchParams} from 'next/navigation';
import {useTranslations} from 'next-intl';
import {nativeWorkBrowserContainer,nativeWorkBrowserContainerSubscribe} from '@/lib/native-work-browser-container';
import {nativeWorkPresentation} from '@/lib/native-work-presentation';
import {isLegacyWorkSurface} from '@/lib/workspace-tool-document-view';
import type {WorkspaceFormat} from '@/lib/browser-workspace-document';
import BrowserWorkspace from './BrowserWorkspace';
import ToolsWorkspace from './ToolsWorkspace';
import styles from './ToolsWorkspace.module.css';
function snapshot(){
 if(typeof window==='undefined')return 'loading';
 const reader=nativeWorkBrowserContainer(),presentation=nativeWorkPresentation();
 if(reader&&(window as unknown as {__cgNativeWorkPresentation?:unknown}).__cgNativeWorkPresentation!==undefined&&!presentation)return 'invalid';
 return reader?presentation?'tools':'legacy':'browser';
}
export default function WorkWorkspaceSurface({accountId,formats,legacyEnabled}:{accountId:string;formats:WorkspaceFormat[];legacyEnabled:boolean}){
 const params=useSearchParams(),t=useTranslations('BrowserWorkspace'),mode=useSyncExternalStore(nativeWorkBrowserContainerSubscribe,snapshot,()=> 'loading');
 if(mode==='loading')return <section className={styles.workspace}><p role="status">{t('loading')}</p></section>;
 if(mode==='invalid')return <section className={styles.workspace}><p role="alert">{t('permissionLost')}</p></section>;
 const presentation=nativeWorkPresentation(),legacy=isLegacyWorkSurface(new URLSearchParams(params.toString()),mode==='legacy'||mode==='tools',!!presentation);
 if(legacy)return legacyEnabled?<BrowserWorkspace accountId={accountId} formats={formats}/>:<section className={styles.workspace}><p role="alert">{t('notEnabled')}</p></section>;
 return <ToolsWorkspace accountId={accountId} formats={formats} presentation={presentation}/>;
}
