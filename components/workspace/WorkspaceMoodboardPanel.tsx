"use client";

import {useLayoutEffect, useRef, useState, type ReactNode} from 'react';
import {createPortal} from 'react-dom';
import {X} from 'lucide-react';
import {useTranslations} from 'next-intl';
import styles from './WorkspaceMoodboardControls.module.css';

/** A bounded top-layer panel; opening it never changes the insertion rail width. */
export default function WorkspaceMoodboardPanel({title, anchor, onClose, children, wide = false}: {
  title: string; anchor: HTMLElement | null; onClose: () => void; children: ReactNode; wide?: boolean;
}) {
  const t = useTranslations('MoodboardWorkflow');
  const node = useRef<HTMLDivElement>(null), close = useRef(onClose);
  useLayoutEffect(() => {close.current = onClose;}, [onClose]);
  const [position, setPosition] = useState({left: 8, top: 8});
  useLayoutEffect(() => {
    const el = node.current;
    if (!el) return;
    let active = true;
    let supportsPopover = typeof (el as Partial<HTMLElement>).showPopover === 'function';
    const place = () => {
      const rect = anchor?.getBoundingClientRect(), box = el.getBoundingClientRect(), width = box.width;
      const left = wide ? (window.innerWidth - width) / 2 : Math.min(rect?.right ?? 8, window.innerWidth - width - 8);
      setPosition({left: Math.max(8, left), top: Math.max(8, Math.min(rect?.top ?? 80, window.innerHeight - box.height - 8))});
    };
    const toggle = (event: Event) => {if (active && (event as ToggleEvent).newState === 'closed') close.current();};
    const outside = (event: PointerEvent) => {if (!supportsPopover && event.target instanceof Node && !el.contains(event.target) && !anchor?.contains(event.target)) close.current();};
    const escape = (event: KeyboardEvent) => {if (event.key === 'Escape') {event.stopPropagation(); close.current();}};
    el.addEventListener('toggle', toggle); el.addEventListener('keydown', escape);
    document.addEventListener('pointerdown', outside); window.addEventListener('resize', place);
    try {el.showPopover();} catch { supportsPopover = false; el.removeAttribute('popover'); /* Use the fixed layer if a host lacks native popovers. */ }
    const resize=new ResizeObserver(place);resize.observe(el);place(); const tick = requestAnimationFrame(() => el.querySelector<HTMLElement>('button,input,select,textarea')?.focus({preventScroll: true}));
    return () => {active = false; resize.disconnect(); cancelAnimationFrame(tick); el.removeEventListener('toggle', toggle); el.removeEventListener('keydown', escape); document.removeEventListener('pointerdown', outside); window.removeEventListener('resize', place); if(anchor?.isConnected)anchor.focus({preventScroll: true});};
  }, [anchor, wide]);
  return createPortal(<div ref={node} popover="auto" role="dialog" aria-label={title} data-moodboard-panel className={styles.panel} data-wide={wide} style={position} onCopy={e => e.stopPropagation()} onPaste={e => e.stopPropagation()}>
    <header><h2>{title}</h2><button type="button" aria-label={t('close')} onClick={onClose}><X size={18}/></button></header>
    <div className={styles.content}>{children}</div>
  </div>, document.body);
}
