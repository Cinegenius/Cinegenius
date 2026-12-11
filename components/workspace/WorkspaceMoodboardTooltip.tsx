"use client";

import {useEffect, useId, useLayoutEffect, useRef, useState, type RefObject} from 'react';
import {createPortal} from 'react-dom';
import styles from './WorkspaceMoodboardControls.module.css';

/** One tooltip surface for the editor and its top-layer panels. No native-title delay. */
export default function WorkspaceMoodboardTooltip({root}: {root: RefObject<HTMLDivElement | null>}) {
  const id = useId();
  const tip = useRef<HTMLDivElement>(null);
  const [target, setTarget] = useState<HTMLElement | null>(null);
  const [position, setPosition] = useState({left: 8, top: 8});
  const text = target?.dataset.tooltip || target?.getAttribute('aria-label') || target?.getAttribute('data-native-title') || target?.textContent?.trim();

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const clear = () => {clearTimeout(timer); setTarget(null);};
    const resolve = (event: Event) => {
      if (!(event.target instanceof Element)) return null;
      const node = event.target.closest<HTMLElement>('button,summary,[data-board-tooltip]');
      if (!node || !(root.current?.contains(node) || node.closest('[data-moodboard-panel],[data-moodboard-dialog]'))) return null;
      const title = node.getAttribute('title');
      if (title) {node.dataset.nativeTitle = title; node.removeAttribute('title');}
      return node;
    };
    const over = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      const node = resolve(event); clearTimeout(timer);
      if (node) timer = setTimeout(() => setTarget(node), 150); else setTarget(null);
    };
    const focus = (event: FocusEvent) => {clearTimeout(timer); setTarget(resolve(event));};
    const leave = (event: PointerEvent) => {const node=resolve(event),related=event.relatedTarget;if(node&&related instanceof Node&&node.contains(related))return;clear();};
    const key = (event: KeyboardEvent) => {if (event.key === 'Escape') clear();};
    document.addEventListener('pointerover', over);
    document.addEventListener('pointerout', leave);
    document.addEventListener('focusin', focus);
    document.addEventListener('focusout', clear);
    document.addEventListener('pointerdown', clear);
    document.addEventListener('keydown', key);
    window.addEventListener('scroll', clear, true);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('pointerover', over); document.removeEventListener('pointerout', leave);
      document.removeEventListener('focusin', focus); document.removeEventListener('focusout', clear);
      document.removeEventListener('pointerdown', clear); document.removeEventListener('keydown', key);
      window.removeEventListener('scroll', clear, true);
    };
  }, [root]);

  useLayoutEffect(() => {
    const node = tip.current;
    if (!target || !text || !node) return;
    const before = target.getAttribute('aria-describedby');
    target.setAttribute('aria-describedby', [before, id].filter(Boolean).join(' '));
    try {node.showPopover();} catch { /* Fixed-position fallback for older engines. */ }
    const box = target.getBoundingClientRect(), own = node.getBoundingClientRect();
    const left = Math.max(8, Math.min(window.innerWidth - own.width - 8, box.left + (box.width - own.width) / 2));
    const top = box.bottom + own.height + 16 <= window.innerHeight ? box.bottom + 8 : Math.max(8, box.top - own.height - 8);
    setPosition({left, top});
    return () => {if (before) target.setAttribute('aria-describedby', before); else target.removeAttribute('aria-describedby');};
  }, [target, text, id]);

  if (!target || !text || typeof document === 'undefined') return null;
  return createPortal(<div ref={tip} id={id} role="tooltip" popover="manual" className={styles.tooltip} style={position}>{text}</div>, document.body);
}
