'use client';

import {useEffect, useRef} from 'react';
import {useTranslations} from 'next-intl';
import {ArrowRight, CheckCheck, ChevronDown, Clapperboard, FileUp, ImagePlus, Layers3, Plus, ScanLine} from 'lucide-react';
import type {WorkNativeDestination} from '@/lib/native-work-browser-container';
import type {WorkspaceToolIntent} from '@/lib/workspace-browser-view';
import styles from './Workspace.module.css';

const tools = [
  {id: 'moodboard', titleKey: 'moodboards', hintKey: 'moodboardHint', createKey: 'newMoodboard', Icon: ImagePlus},
  {id: 'plans', titleKey: 'floorplans', hintKey: 'floorplanToolHint', createKey: 'newPlan', Icon: Layers3},
  {id: 'shotmaker', titleKey: 'shotmaker', hintKey: 'shotmakerToolHint', createKey: 'newShotmaker', Icon: Clapperboard},
] as const;
type NativeActions = {nativeDestinations?: readonly WorkNativeDestination[]; onNative?: (destination: WorkNativeDestination) => void};
const none: readonly WorkNativeDestination[] = [];

export function WorkspaceToolCards({disabled, onOpen, nativeDestinations = none, onNative}: NativeActions & {disabled: boolean; onOpen: (tool: WorkspaceToolIntent) => void}) {
  const t = useTranslations('BrowserWorkspace');
  const scan = !!onNative && nativeDestinations.includes('scan');
  const continuity = !!onNative && nativeDestinations.includes('continuity');
  return <div className={styles.toolCards}>
    {tools.map(({id, titleKey, hintKey, Icon}) => <article key={id}>
      <Icon size={24} aria-hidden="true"/><h2>{t(titleKey)}</h2><p>{t(hintKey)}</p>
      <button type="button" disabled={disabled} onClick={() => onOpen(id)}>{t(titleKey)}<ArrowRight size={18} aria-hidden="true"/></button>
      {id === 'plans' && scan && <><button type="button" disabled={disabled} onClick={() => onNative!('scan')}><ScanLine size={18} aria-hidden="true"/>{t('scanRoom')}</button><small>{t('nativeLocalProjectHint')}</small></>}
    </article>)}
    <article><CheckCheck size={24} aria-hidden="true"/><h2>{t('continuity')}</h2><p>{t('continuityHint')}</p>
      {continuity ? <><button type="button" disabled={disabled} onClick={() => onNative!('continuity')}>{t('continuity')}<ArrowRight size={18} aria-hidden="true"/></button><small>{t('nativeLocalProjectHint')}</small></> : <span className={styles.appFunction}>{t('appOnly')}</span>}
    </article>
  </div>;
}

export function WorkspaceProjectAdd({disabled, projectTitle, onCreate, onUpload, nativeDestinations = none, onNative}: NativeActions & {disabled: boolean; projectTitle: string; onCreate: (tool: WorkspaceToolIntent) => void; onUpload: () => void}) {
  const t = useTranslations('BrowserWorkspace'), ft = useTranslations('WorkTeamFiles');
  const disclosure = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const dismiss = (event: PointerEvent | KeyboardEvent) => {
      const node = disclosure.current;
      if (!node?.open) return;
      if (event instanceof KeyboardEvent) {
        if (event.key !== 'Escape') return;
        event.preventDefault(); node.open = false; node.querySelector('summary')?.focus();
      } else if (event.target instanceof Node && !node.contains(event.target)) node.open = false;
    };
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('keydown', dismiss);
    return () => {document.removeEventListener('pointerdown', dismiss); document.removeEventListener('keydown', dismiss);};
  }, []);
  useEffect(() => {if (disabled && disclosure.current) disclosure.current.open = false;}, [disabled]);
  const run = (action: () => void) => {if (disabled) return; if (disclosure.current) {disclosure.current.open = false; disclosure.current.querySelector('summary')?.focus();} action();};
  const native = !!onNative && nativeDestinations.some(d => d === 'scan' || d === 'continuity');
  return <details ref={disclosure} className={`${styles.projectActions} ${styles.projectAdd}`} onBlur={event => {if (event.relatedTarget instanceof Node && !event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;}}>
    <summary aria-disabled={disabled} onClick={event => {if (disabled) event.preventDefault();}}><Plus size={18} aria-hidden="true"/>{t('addToProject')}<ChevronDown size={16} aria-hidden="true"/></summary>
    <div><p>{t('addToProjectHint', {project: projectTitle})}</p>
      {tools.map(({id, createKey, Icon}) => <button key={id} type="button" disabled={disabled} onClick={() => run(() => onCreate(id))}><Icon size={18} aria-hidden="true"/>{t(createKey)}</button>)}
      <button type="button" disabled={disabled} onClick={() => run(onUpload)}><FileUp size={18} aria-hidden="true"/>{ft('upload')}</button>
      {native && <div className={styles.nativeProjectActions}><p>{t('nativeLocalProjectHint')}</p>
        {nativeDestinations.includes('scan') && <button type="button" disabled={disabled} onClick={() => run(() => onNative!('scan'))}><ScanLine size={18} aria-hidden="true"/>{t('scanRoom')}</button>}
        {nativeDestinations.includes('continuity') && <button type="button" disabled={disabled} onClick={() => run(() => onNative!('continuity'))}><CheckCheck size={18} aria-hidden="true"/>{t('continuity')}</button>}
      </div>}
    </div>
  </details>;
}
