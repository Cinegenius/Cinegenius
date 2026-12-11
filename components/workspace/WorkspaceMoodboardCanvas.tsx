"use client";

import {useCallback, useEffect, useLayoutEffect, useRef, useState, useId, type ReactNode, type PointerEvent, type KeyboardEvent, type CSSProperties} from 'react';
import {useTranslations} from 'next-intl';
import {Maximize, Minus, Plus, Hand, MousePointer2, Grid2X2, Scan, Lock, Magnet, RotateCw, Pencil} from 'lucide-react';
import {WORKSPACE_MOODBOARD_CARD_LIMIT, type WorkspaceMoodboard, type WorkspaceMoodboardCard, type WorkspaceBoardPlacement} from '@/lib/browser-workspace-moodboard';
import {boardBounds, placementFor, spatialBoard, boardConnection} from '@/lib/workspace-moodboard-layout';
import {resizeBoardPlacement, type BoardResizeCorner} from '@/lib/workspace-moodboard-geometry';
import {isFixedAspectShape} from '@/lib/workspace-moodboard-shapes';
import s from './WorkspaceMoodboard.module.css';
import interaction from './WorkspaceMoodboardInteraction.module.css';

type Point = {x: number; y: number};
type View = Point & {zoom: number};
type Rect = Point & {width: number; height: number};
export type WorkspaceMoodboardViewport = Rect & {zoom: number};
type Gesture = {
  pointer: number; start: Point; origin: Point; view: View; source: WorkspaceMoodboard;
  board: WorkspaceMoodboard; ids: string[]; mode: 'pan' | 'move' | 'resize' | 'rotate' | 'draw';
  frame?: string; clickId?: string; individual?: boolean; corner?: BoardResizeCorner; center?: Point; angle?: number; turn: number;
  moved: boolean; snap: boolean; drawingId?: string; samples?: (Point & {pressure: number})[];
};
type Props = {
  board: WorkspaceMoodboard; selection: string[]; onSelect: (ids: string[]) => void;
  onChange: (board: WorkspaceMoodboard) => void; disabled: boolean; preview: boolean;
  renderCard: (card: WorkspaceMoodboardCard, zoom: number) => ReactNode; focus: number; frame?: string;
  onEdit?: (card: WorkspaceMoodboardCard) => void; onGesture?: (active: boolean) => void;
  tools?: ReactNode; selectionTools?: ReactNode;
  onViewportChange?: (viewport: {x: number; y: number; width: number; height: number; zoom: number}) => void;
  onDropFiles?: (files: File[], point: {x: number; y: number}) => void;
};
const corners = ['nw', 'ne', 'sw', 'se'] as const;
const interactiveTarget = '[data-board-interactive],input,textarea,select,button,a,audio,video,[contenteditable]';
const clamp = (n: number, min = -20000, max = 20000) => Math.max(min, Math.min(max, n));
const normalizedRotation = (n: number) => ((n + 180) % 360 + 360) % 360 - 180;
const samePlacement = (a: WorkspaceBoardPlacement, b: WorkspaceBoardPlacement) =>
  (['x', 'y', 'width', 'height', 'rotation'] as const).every(k => Math.abs(a[k] - b[k]) < 1e-8);
const worldPoint = (point: Point, origin: Point, view: View): Point => ({x: (point.x - origin.x - view.x) / view.zoom, y: (point.y - origin.y - view.y) / view.zoom});
const originFor = (element: HTMLElement): Point => {const r = element.getBoundingClientRect(); return {x: r.left + element.clientLeft, y: r.top + element.clientTop};};

function selectionFor(board: WorkspaceMoodboard, selected: string[], id: string, individual: boolean, shift: boolean) {
  const card = board.cards.find(c => c.id === id), bundle = individual ? undefined : card?.bundleId?.toLowerCase();
  const ids = bundle ? board.cards.filter(c => c.bundleId?.toLowerCase() === bundle).map(c => c.id) : [id];
  if (shift) return ids.every(key => selected.includes(key)) ? selected.filter(key => !ids.includes(key)) : [...new Set([...selected, ...ids])];
  return !individual && selected.includes(id) ? [...new Set([...selected, ...ids])] : ids;
}
function cardLocked(board: WorkspaceMoodboard, card: WorkspaceMoodboardCard) {
  return placementFor(card, board.cards.indexOf(card)).locked || !!board.groups?.find(g => g.id.toLowerCase() === card.groupId?.toLowerCase())?.placement?.locked;
}
function resizeRatio(card: WorkspaceMoodboardCard, p: WorkspaceBoardPlacement) {
  if (isFixedAspectShape(card)) return 1;
  if (card.kind !== 'image') return undefined;
  const aspect = card.crop?.aspect;
  return aspect === '16:9' ? 16 / 9 : aspect === '9:16' ? 9 / 16 : aspect === '4:3' ? 4 / 3 : aspect === '2.39:1' ? 2.39 : p.width / p.height;
}
/** Clamp one shared delta so a bundle never collapses against the document edge. */
function moveBoard(base: WorkspaceMoodboard, ids: string[], dx: number, dy: number, snap: boolean, frameId?: string): WorkspaceMoodboard | null {
  const selected = new Set(ids), placements = base.cards.filter(c => selected.has(c.id) && c.kind !== 'connector').map(c => c.placement!);
  const frame = base.groups?.find(g => g.id === frameId)?.placement;
  if (frame) placements.push(frame);
  if (!placements.length) return null;
  if (snap) {dx = Math.round((placements[0].x + dx) / 20) * 20 - placements[0].x; dy = Math.round((placements[0].y + dy) / 20) * 20 - placements[0].y;}
  dx = clamp(dx, Math.max(...placements.map(p => -20000 - p.x)), Math.min(...placements.map(p => 20000 - p.x)));
  dy = clamp(dy, Math.max(...placements.map(p => -20000 - p.y)), Math.min(...placements.map(p => 20000 - p.y)));
  if (Math.abs(dx) < 1e-8 && Math.abs(dy) < 1e-8) return null;
  return {...base, cards: base.cards.map(c => selected.has(c.id) && c.kind !== 'connector' ? {...c, placement: {...c.placement!, x: c.placement!.x + dx, y: c.placement!.y + dy}} : c),
    groups: base.groups?.map(g => g.id === frameId && g.placement ? {...g, placement: {...g.placement, x: g.placement.x + dx, y: g.placement.y + dy}} : g)};
}
/** World samples are normalized only after the final bounds are known. */
function drawingBoard(g: Gesture): WorkspaceMoodboard {
  const samples = g.samples!, xs = samples.map(p => p.x), ys = samples.map(p => p.y);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const width = clamp(maxX - minX + 6, 80, 6000), height = clamp(maxY - minY + 6, 60, 6000);
  const x = clamp((minX + maxX - width) / 2), y = clamp((minY + maxY - height) / 2);
  const points = (samples.length === 1 ? [samples[0], samples[0]] : samples).map(p => ({x: clamp((p.x - x) / width, 0, 1), y: clamp((p.y - y) / height, 0, 1), pressure: p.pressure}));
  const layer = Math.min(10000, Math.max(0, ...g.board.cards.map((c, i) => placementFor(c, i).layer)) + 1);
  return {...g.board, version: 5, groups: g.board.groups ?? [], cards: [...g.board.cards, {
    id: g.drawingId!, kind: 'drawing', span: 1, ...(g.frame ? {groupId: g.frame} : {}),
    placement: {x, y, width, height, rotation: 0, layer, locked: false},
    strokes: [{points, color: '#c8f42a', width: 3, opacity: 1}],
  }]};
}
/** Drawing reserves pen movement for ink. Finger movement still scrolls the
 * same nearest scrollable ancestors, including their normal edge chaining. */
function scrollCanvasPage(root: HTMLElement, dx: number, dy: number) {
  const scrolling = document.scrollingElement;
  for (let node = root.parentElement; node; node = node.parentElement) {
    const style = getComputedStyle(node), isPage = node === scrolling;
    if (isPage || /auto|scroll/.test(style.overflowY)) {
      const before = node.scrollTop; node.scrollTop = clamp(before + dy, 0, Math.max(0, node.scrollHeight - node.clientHeight)); dy -= node.scrollTop - before;
    }
    if (isPage || /auto|scroll/.test(style.overflowX)) {
      const before = node.scrollLeft; node.scrollLeft = clamp(before + dx, 0, Math.max(0, node.scrollWidth - node.clientWidth)); dx -= node.scrollLeft - before;
    }
    if (Math.abs(dx) < .01 && Math.abs(dy) < .01) break;
  }
}
function intersectRect(a: Rect, b: Rect): Rect {
  const x = Math.max(a.x, b.x), y = Math.max(a.y, b.y);
  return {x, y, width: Math.max(0, Math.min(a.x + a.width, b.x + b.width) - x), height: Math.max(0, Math.min(a.y + a.height, b.y + b.height) - y)};
}
/** Report a real unobstructed rectangle, rather than a bounding box through HUDs. */
function withoutOverlay(area: Rect, overlay: Rect): Rect {
  const hit = intersectRect(area, overlay);
  if (!hit.width || !hit.height) return area;
  const options = [
    {...area, height: hit.y - area.y},
    {...area, y: hit.y + hit.height, height: area.y + area.height - hit.y - hit.height},
    {...area, width: hit.x - area.x},
    {...area, x: hit.x + hit.width, width: area.x + area.width - hit.x - hit.width},
  ];
  return options.reduce((best, next) => next.width * next.height > best.width * best.height ? next : best);
}
function elementRect(element: HTMLElement): Rect {
  const r = element.getBoundingClientRect(); return {x: r.left, y: r.top, width: r.width, height: r.height};
}
function visibleCanvasRect(root: HTMLElement, area: HTMLElement | null): Rect {
  const vv = window.visualViewport, origin = originFor(root);
  let rect = intersectRect({x: origin.x, y: origin.y, width: root.clientWidth, height: root.clientHeight},
    {x: vv?.offsetLeft ?? 0, y: vv?.offsetTop ?? 0, width: vv?.width ?? document.documentElement.clientWidth, height: vv?.height ?? window.innerHeight});
  for (let parent = root.parentElement; parent; parent = parent.parentElement) {
    const style = getComputedStyle(parent), r = elementRect(parent);
    const clipX = /auto|scroll|hidden|clip/.test(style.overflowX), clipY = /auto|scroll|hidden|clip/.test(style.overflowY);
    if (clipX || clipY) rect = intersectRect(rect, {x: clipX ? r.x + parent.clientLeft : rect.x, y: clipY ? r.y + parent.clientTop : rect.y, width: clipX ? parent.clientWidth : rect.width, height: clipY ? parent.clientHeight : rect.height});
  }
  const studio = root.closest<HTMLElement>('[data-expanded]'), expanded = studio?.matches(':fullscreen,[data-expanded=true]');
  const siteHeader = !expanded ? document.querySelector<HTMLElement>('.site-header-row')?.closest<HTMLElement>('header') : null;
  const overlays = [
    ...Array.from(area?.querySelectorAll<HTMLElement>('[data-board-hud]') ?? []),
    ...Array.from(studio?.querySelectorAll<HTMLElement>(`.${s.editorChrome}`) ?? []),
    ...(expanded ? [] : Array.from(document.querySelectorAll<HTMLElement>('[data-site-bottom-nav],[data-native-app-bottom-nav]'))),
    ...(siteHeader ? [siteHeader] : []),
  ];
  for (const overlay of overlays) {
    if (getComputedStyle(overlay).visibility === 'hidden' || !overlay.getClientRects().length) continue;
    rect = withoutOverlay(rect, elementRect(overlay));
  }
  return {x: rect.x - origin.x, y: rect.y - origin.y, width: rect.width, height: rect.height};
}

export default function WorkspaceMoodboardCanvas({board, selection, onSelect, onChange, disabled, preview, renderCard, focus, frame, onGesture, onEdit, tools, selectionTools, onViewportChange, onDropFiles}: Props) {
  const marker = useId().replaceAll(':', ''), rotateDescription = useId();
  const wt = useTranslations('MoodboardWorkflow'), t = useTranslations('MoodboardStudio'), ut = useTranslations('MoodboardUsability');
  const [view, setView] = useState<View>({x: 40, y: 40, zoom: .8}), [size, setSize] = useState({width: 900, height: 600});
  const [drawing, setDrawing] = useState(false);
  const [hand, setHand] = useState(false), [grid, setGrid] = useState(true), [snap, setSnap] = useState(false), [draft, setDraft] = useState<WorkspaceMoodboard | null>(null);
  const root = useRef<HTMLDivElement>(null), area = useRef<HTMLDivElement>(null), gesture = useRef<Gesture | null>(null), space = useRef(false);
  const latest = useRef({board, disabled, preview, onChange, onGesture, onViewportChange, onDropFiles}), viewRef = useRef(view), draftRef = useRef<WorkspaceMoodboard | null>(null);
  const reportedViewport = useRef(''), touchScroll = useRef<{pointer: number; point: Point} | null>(null);
  useLayoutEffect(() => {latest.current = {board, disabled, preview, onChange, onGesture, onViewportChange, onDropFiles}; viewRef.current = view;});
  const content = draft ?? board, hasTools = !!tools, inkActive = drawing && !disabled && !preview;
  const setGestureDraft = useCallback((next: WorkspaceMoodboard | null) => {draftRef.current = next; setDraft(next);}, []);
  const cancelGesture = useCallback(() => {
    const scrolling = touchScroll.current; touchScroll.current = null;
    if (scrolling && root.current?.hasPointerCapture(scrolling.pointer)) root.current.releasePointerCapture(scrolling.pointer);
    const g = gesture.current; gesture.current = null;
    setGestureDraft(null);
    if (g) {
      if (g.mode === 'pan') setView(g.view);
      else latest.current.onGesture?.(false);
      if (root.current?.hasPointerCapture(g.pointer)) root.current.releasePointerCapture(g.pointer);
    }
  }, [setGestureDraft]);
  const reportViewport = useCallback(() => {
    if (!root.current || !latest.current.onViewportChange) return;
    const rect = visibleCanvasRect(root.current, area.current), v = viewRef.current;
    const next = {x: (rect.x - v.x) / v.zoom, y: (rect.y - v.y) / v.zoom, width: rect.width / v.zoom, height: rect.height / v.zoom, zoom: v.zoom};
    const key = JSON.stringify(next);
    if (key !== reportedViewport.current) {reportedViewport.current = key; latest.current.onViewportChange(next);}
  }, []);
  useLayoutEffect(() => {const tick = requestAnimationFrame(reportViewport); return () => cancelAnimationFrame(tick);});
  useLayoutEffect(() => {
    const el = root.current; if (!el) return;
    let tick = 0;
    const schedule = () => {cancelAnimationFrame(tick); tick = requestAnimationFrame(reportViewport);};
    const observe = new ResizeObserver(() => {
      setSize(old => old.width === el.clientWidth && old.height === el.clientHeight ? old : {width: el.clientWidth, height: el.clientHeight});
      schedule();
    });
    for (let node: HTMLElement | null = el; node; node = node.parentElement) observe.observe(node);
    for (const hud of area.current?.querySelectorAll<HTMLElement>('[data-board-hud]') ?? []) observe.observe(hud);
    window.addEventListener('resize', schedule); window.addEventListener('scroll', schedule, true);
    window.visualViewport?.addEventListener('resize', schedule); window.visualViewport?.addEventListener('scroll', schedule);
    return () => {observe.disconnect(); cancelAnimationFrame(tick); window.removeEventListener('resize', schedule); window.removeEventListener('scroll', schedule, true); window.visualViewport?.removeEventListener('resize', schedule); window.visualViewport?.removeEventListener('scroll', schedule);};
  }, [reportViewport, preview, hasTools]);

  function fit(ids?: string[]) {
    if (!root.current || gesture.current) return;
    const rect = visibleCanvasRect(root.current, area.current);
    if (rect.width <= 0 || rect.height <= 0) return;
    const current = latest.current.board, f = frame ? current.groups?.find(g => g.id === frame) : undefined;
    let box = f?.placement ?? boardBounds(current, ids);
    if (f && !f.placement) box = boardBounds(current, current.cards.filter(c => c.groupId?.toLowerCase() === frame?.toLowerCase()).map(c => c.id));
    const z = Math.min(1, Math.max(.08, Math.min(Math.max(1, rect.width - 48) / box.width, Math.max(1, rect.height - 80) / box.height)));
    setView({x: rect.x + (rect.width - box.width * z) / 2 - box.x * z, y: rect.y + (rect.height - box.height * z) / 2 - box.y * z, zoom: z});
  }
  // Opening, a real canvas resize, or explicit focus fits; document/selection edits do not.
  useEffect(() => {
    const tick = requestAnimationFrame(() => fit(selection.length ? selection : undefined)); return () => cancelAnimationFrame(tick);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size.width, size.height, focus, frame]);
  useEffect(() => {
    const down = (e: globalThis.KeyboardEvent) => {
      if (e.code === 'Space' && root.current?.contains(document.activeElement) && !(e.target as HTMLElement)?.closest(interactiveTarget)) {space.current = true; e.preventDefault();}
      if (e.key === 'Escape' && gesture.current) {e.preventDefault(); cancelGesture();}
    };
    const up = (e: globalThis.KeyboardEvent) => {if (e.code === 'Space') space.current = false;};
    const blur = () => {space.current = false; cancelGesture();};
    window.addEventListener('keydown', down); window.addEventListener('keyup', up); window.addEventListener('blur', blur);
    return () => {window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', blur); if (gesture.current?.mode !== 'pan' && gesture.current) latest.current.onGesture?.(false);};
  }, [cancelGesture]);
  useLayoutEffect(() => {
    const g = gesture.current;
    if (g && (g.source !== board || (g.mode !== 'pan' && (disabled || preview)))) cancelGesture();
  }, [board, disabled, preview, cancelGesture]);
  function zoom(factor: number, cx?: number, cy?: number) {
    if (gesture.current) return;
    const rect = root.current ? visibleCanvasRect(root.current, area.current) : {x: 0, y: 0, ...size};
    const x = cx ?? rect.x + rect.width / 2, y = cy ?? rect.y + rect.height / 2;
    setView(v => {const z = clamp(v.zoom * factor, .08, 2.5); return {x: x - (x - v.x) * z / v.zoom, y: y - (y - v.y) * z / v.zoom, zoom: z};});
  }
  useEffect(() => {
    const el = root.current; if (!el) return;
    const wheel = (e: WheelEvent) => {
      if (!hand && !space.current && !e.ctrlKey && !e.metaKey) return;
      if ((e.target as HTMLElement).closest(interactiveTarget)) return;
      e.preventDefault(); if (gesture.current) return;
      if (e.ctrlKey || e.metaKey) {
        const o = originFor(el), x = e.clientX - o.x, y = e.clientY - o.y, factor = Math.exp(-e.deltaY * .008);
        setView(v => {const z = clamp(v.zoom * factor, .08, 2.5); return {x: x - (x - v.x) * z / v.zoom, y: y - (y - v.y) * z / v.zoom, zoom: z};});
      } else setView(v => ({...v, x: v.x - e.deltaX, y: v.y - e.deltaY}));
    };
    el.addEventListener('wheel', wheel, {passive: false}); return () => el.removeEventListener('wheel', wheel);
  }, [hand]);

  function start(e: PointerEvent, id?: string, operation?: BoardResizeCorner | 'rotate', frameId?: string) {
    if (drawing && e.button !== 1 && !space.current || gesture.current || (e.button !== 0 && e.button !== 1)) return;
    if (!operation && !frameId && (e.target as HTMLElement).closest(interactiveTarget)) return;
    e.stopPropagation();
    const pan = e.button === 1 || hand || space.current || (!id && !frameId && e.altKey);
    if (!pan && !id && !frameId) {if (!preview) onSelect([]); return;}
    let ids = frameId ? board.cards.filter(c => c.groupId?.toLowerCase() === frameId.toLowerCase()).map(c => c.id) : id ? selectionFor(board, selection, id, e.altKey, e.shiftKey && !operation) : [];
    if (!pan) {
      if (!preview) onSelect(operation && id ? selectionFor(board, selection, id, false, false) : ids);
      if (e.shiftKey && !operation || disabled || preview) return;
      // An unselected first touch retains normal page scrolling; a second touch can drag.
      if (e.pointerType === 'touch' && !operation && (!id || !selection.includes(id))) return;
      if (operation && id) ids = [id];
      ids = ids.filter(key => {const c = board.cards.find(card => card.id === key); return c && c.kind !== 'connector' && !cardLocked(board, c);});
      if (frameId && board.groups?.find(g => g.id === frameId)?.placement?.locked) return;
      if (!ids.length && !frameId) return;
    }
    const el = root.current; if (!el) return;
    e.preventDefault();
    (operation ? e.currentTarget as HTMLElement : el).focus({preventScroll: true});
    let base = pan ? board : spatialBoard(board);
    if (frameId && !pan) {const box = boardBounds(base, ids); base = {...base, groups: base.groups?.map(g => g.id === frameId && !g.placement ? {...g, placement: {...box, rotation: 0, locked: false, layer: -10}} : g)};}
    const origin = originFor(el), p = operation === 'rotate' ? base.cards.find(c => c.id === id)?.placement : undefined;
    const center = p ? {x: p.x + p.width / 2, y: p.y + p.height / 2} : undefined;
    const pointer = worldPoint({x: e.clientX, y: e.clientY}, origin, viewRef.current);
    gesture.current = {pointer: e.pointerId, start: {x: e.clientX, y: e.clientY}, origin, view: viewRef.current, source: board, board: base, ids,
      mode: pan ? 'pan' : operation === 'rotate' ? 'rotate' : operation ? 'resize' : 'move', corner: operation && operation !== 'rotate' ? operation : undefined,
      frame: frameId, clickId: !operation ? id : undefined, individual: e.altKey, center, angle: center ? Math.atan2(pointer.y - center.y, pointer.x - center.x) : undefined, turn: 0, moved: false, snap};
    setGestureDraft(null);
    el.setPointerCapture(e.pointerId);
    if (!pan) latest.current.onGesture?.(true);
  }
  function appendStroke(e: PointerEvent, g: Gesture) {
    if (!root.current) return;
    const origin = originFor(root.current), native = e.nativeEvent;
    let coalesced: globalThis.PointerEvent[] = [];
    try {coalesced = native?.getCoalescedEvents?.() ?? [];} catch { /* Optional in Safari and older Android engines. */ }
    for (const sample of [...coalesced, native ?? e]) {
      if (!Number.isFinite(sample.clientX) || !Number.isFinite(sample.clientY)) continue;
      const world = worldPoint({x: sample.clientX, y: sample.clientY}, origin, g.view), points = g.samples!;
      const minX = Math.min(...points.map(p => p.x)), maxX = Math.max(...points.map(p => p.x));
      const minY = Math.min(...points.map(p => p.y)), maxY = Math.max(...points.map(p => p.y));
      const x = clamp(world.x, Math.max(-20000, maxX - 5994), Math.min(20000, minX + 5994));
      const y = clamp(world.y, Math.max(-20000, maxY - 5994), Math.min(20000, minY + 5994));
      const pressure = e.pointerType === 'pen' && Number.isFinite(sample.pressure) ? clamp(sample.pressure, 0, 1) : .5;
      const last = points.at(-1)!;
      if (Math.hypot(x - last.x, y - last.y) < .1 && Math.abs(pressure - last.pressure) < .01) continue;
      // Keep the start and current endpoint; resample long strokes within the format limit.
      if (points.length >= 512) g.samples = points.filter((_, index) => index % 2 === 0);
      g.samples!.push({x, y, pressure});
    }
    setGestureDraft(drawingBoard(g));
  }
  function startStroke(e: PointerEvent) {
    if (!inkActive || e.button !== 0 || space.current || gesture.current || touchScroll.current) return;
    if (e.pointerType === 'touch') {
      if ((e.target as HTMLElement).closest(interactiveTarget) || !root.current) return;
      e.stopPropagation(); touchScroll.current = {pointer: e.pointerId, point: {x: e.clientX, y: e.clientY}}; root.current.setPointerCapture(e.pointerId); return;
    }
    if (board.cards.length >= WORKSPACE_MOODBOARD_CARD_LIMIT) return;
    if ((e.target as HTMLElement).closest(interactiveTarget) || board.groups?.find(g => g.id === frame)?.placement?.locked) return;
    const el = root.current; if (!el) return;
    e.preventDefault(); e.stopPropagation(); el.focus({preventScroll: true});
    const origin = originFor(el), point = worldPoint({x: e.clientX, y: e.clientY}, origin, viewRef.current);
    const g: Gesture = {pointer: e.pointerId, start: {x: e.clientX, y: e.clientY}, origin, view: viewRef.current, source: board, board,
      ids: [], mode: 'draw', turn: 0, moved: true, snap: false, frame, drawingId: crypto.randomUUID(),
      samples: [{x: clamp(point.x), y: clamp(point.y), pressure: e.pointerType === 'pen' && Number.isFinite(e.pressure) ? clamp(e.pressure, 0, 1) : .5}]};
    gesture.current = g; el.setPointerCapture(e.pointerId); latest.current.onGesture?.(true); setGestureDraft(drawingBoard(g));
  }
  function move(e: PointerEvent) {
    const scrolling = touchScroll.current;
    if (scrolling?.pointer === e.pointerId && root.current) {
      scrollCanvasPage(root.current, scrolling.point.x - e.clientX, scrolling.point.y - e.clientY);
      scrolling.point = {x: e.clientX, y: e.clientY}; return;
    }
    const g = gesture.current, el = root.current;
    if (!g || !el || g.pointer !== e.pointerId) return;
    if (g.mode !== 'pan' && (latest.current.disabled || latest.current.preview || latest.current.board !== g.source)) {cancelGesture(); return;}
    if (g.mode === 'draw') {appendStroke(e, g); return;}
    const origin = originFor(el), screenX = e.clientX - g.start.x - (origin.x - g.origin.x), screenY = e.clientY - g.start.y - (origin.y - g.origin.y);
    if (!g.moved && Math.hypot(screenX, screenY) < 3) return;
    g.moved = true;
    if (g.mode === 'pan') {setView({...g.view, x: g.view.x + screenX, y: g.view.y + screenY}); return;}
    const dx = screenX / g.view.zoom, dy = screenY / g.view.zoom;
    if (g.mode === 'move') {setGestureDraft(moveBoard(g.board, g.ids, dx, dy, g.snap, g.frame)); return;}
    const card = g.board.cards.find(c => c.id === g.ids[0]); if (!card?.placement) return;
    const p = card.placement;
    let next: WorkspaceBoardPlacement;
    if (g.mode === 'resize') next = resizeBoardPlacement(p, g.corner!, dx, dy, {ratio: resizeRatio(card, p), snap: g.snap ? 20 : undefined});
    else {
      const point = worldPoint({x: e.clientX, y: e.clientY}, origin, g.view), center = g.center!;
      const angle = Math.atan2(point.y - center.y, point.x - center.x);
      g.turn += normalizedRotation((angle - g.angle!) * 180 / Math.PI); g.angle = angle;
      const rotation = p.rotation + g.turn;
      next = {...p, rotation: normalizedRotation(g.snap || e.shiftKey ? Math.round(rotation / 15) * 15 : rotation)};
    }
    setGestureDraft(samePlacement(p, next) ? null : {...g.board, cards: g.board.cards.map(c => c.id === card.id ? {...c, placement: next} : c)});
  }
  function end(e: PointerEvent, cancel = false) {
    if (touchScroll.current?.pointer === e.pointerId) {touchScroll.current = null; if (root.current?.hasPointerCapture(e.pointerId)) root.current.releasePointerCapture(e.pointerId); return;}
    const g = gesture.current; if (!g || g.pointer !== e.pointerId) return;
    if (cancel) {cancelGesture(); return;}
    // Pointerup may arrive before React renders the last move (or without a final move).
    move(e);
    if (gesture.current !== g) return;
    const next = draftRef.current; gesture.current = null; setGestureDraft(null);
    if (root.current?.hasPointerCapture(g.pointer)) root.current.releasePointerCapture(g.pointer);
    if (g.mode !== 'pan') {
      latest.current.onGesture?.(false);
      if (!g.moved && g.mode === 'move' && g.clickId && !latest.current.preview && latest.current.board === g.source) onSelect(selectionFor(g.source, [], g.clickId, !!g.individual, false));
      if (next && !latest.current.disabled && !latest.current.preview && latest.current.board === g.source) {latest.current.onChange(next); if (g.mode === 'draw') onSelect([g.drawingId!]);}
    }
  }
  function keyboardTransform(e: KeyboardEvent, card: WorkspaceMoodboardCard, operation?: BoardResizeCorner | 'rotate') {
    if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    e.preventDefault(); e.stopPropagation();
    if (disabled || preview || gesture.current || cardLocked(board, card)) return;
    const base = spatialBoard(board), p = placementFor(card, board.cards.indexOf(card));
    const step = e.shiftKey ? 20 : 2, dx = e.key === 'ArrowRight' ? step : e.key === 'ArrowLeft' ? -step : 0, dy = e.key === 'ArrowDown' ? step : e.key === 'ArrowUp' ? -step : 0;
    if (!operation) {
      const ids = selectionFor(board, selection, card.id, e.altKey, false).filter(id => {const c = board.cards.find(a => a.id === id); return c && c.kind !== 'connector' && !cardLocked(board, c);});
      const next = moveBoard(base, ids, dx, dy, false); if (next) onChange(next); return;
    }
    const next = operation === 'rotate' ? {...p, rotation: normalizedRotation(p.rotation + (dx > 0 || dy > 0 ? 1 : -1) * (e.shiftKey ? 15 : 1))} : resizeBoardPlacement(p, operation, dx, dy, {ratio: resizeRatio(card, p)});
    if (!samePlacement(p, next)) onChange({...base, cards: base.cards.map(c => c.id === card.id ? {...c, placement: next} : c)});
  }

  const inFrame = new Set(content.cards.filter(c => !preview || !frame || c.groupId?.toLowerCase() === frame?.toLowerCase()).map(c => c.id.toLowerCase()));
  const visible = content.cards.filter(c => c.kind === 'connector' ? inFrame.has(c.from.toLowerCase()) && inFrame.has(c.to.toLowerCase()) : inFrame.has(c.id.toLowerCase()));
  const frames = (content.groups ?? []).filter(g => !preview || !frame || g.id === frame).map(g => {
    const cards = content.cards.filter(c => c.groupId?.toLowerCase() === g.id.toLowerCase()), b = boardBounds(content, cards.map(c => c.id));
    return {...g, box: g.placement ?? {...b, rotation: 0, layer: -10, locked: false}};
  });
  const gridStep = 20 * Math.max(1, Math.ceil(12 / (20 * view.zoom))) * view.zoom;
  return <div ref={area} className={s.canvasArea} data-preview={preview} data-tools={!!tools} style={{'--board-zoom': view.zoom} as CSSProperties}>
    {tools && <div className={s.insertDock} data-board-interactive data-board-hud>{tools}</div>}
    <div className={s.canvasStage}>
      {!preview && <div className={s.canvasControls} data-board-interactive>
        <div className={`${s.canvasTop} ${interaction.toolRow}`} data-board-hud>
          <div className={s.segment}>
            <button type="button" title={ut('selectHint')} data-tooltip={ut('selectHint')} aria-label={t('select')} aria-pressed={!hand && !drawing} onClick={() => {cancelGesture(); setHand(false); setDrawing(false);}}><MousePointer2 size={18}/><span>{t('select')}</span></button>
            <button type="button" title={ut('panHint')} data-tooltip={ut('panHint')} aria-label={t('pan')} aria-pressed={hand} onClick={() => {cancelGesture(); setHand(true); setDrawing(false);}}><Hand size={18}/><span>{t('pan')}</span></button>
          </div>
          <button type="button" title={ut('drawHint')} data-tooltip={ut('drawHint')} aria-label={ut('draw')} aria-pressed={drawing} disabled={disabled || board.cards.length >= WORKSPACE_MOODBOARD_CARD_LIMIT} onClick={() => {cancelGesture(); setHand(false); setDrawing(v => !v);}}><Pencil size={18}/><span>{ut('draw')}</span></button>
          <button type="button" title={ut('gridHint')} data-tooltip={ut('gridHint')} aria-label={t('grid')} aria-pressed={grid} onClick={() => setGrid(v => !v)}><Grid2X2 size={18}/><span>{t('grid')}</span></button>
          <button type="button" title={ut('snapHint')} data-tooltip={ut('snapHint')} aria-label={ut('snap')} aria-pressed={snap} onClick={() => setSnap(v => !v)}><Magnet size={18}/><span>{ut('snap')}</span></button>
        </div>
        {selectionTools && <div className={interaction.selectionSlot} data-board-hud>{selectionTools}</div>}
      </div>}
      <div ref={root} className={s.canvas} role="group" aria-label={t('canvas')} tabIndex={0} data-board-canvas data-grid={grid && !preview} data-hand={hand} data-snap={snap} data-draw={inkActive}
        style={{touchAction: inkActive ? 'pinch-zoom' : undefined, cursor: inkActive ? 'crosshair' : undefined, backgroundPosition: `${view.x}px ${view.y}px`, backgroundSize: `${gridStep}px ${gridStep}px`}}
        onPointerDownCapture={startStroke} onPointerDown={e => start(e)} onPointerMove={move} onPointerUp={e => end(e)} onPointerCancel={e => end(e, true)} onLostPointerCapture={e => end(e, true)}
        onDragStart={e => {if (!(e.target as HTMLElement).closest(interactiveTarget)) e.preventDefault();}}
        onDragOver={e => {if (!Array.from(e.dataTransfer.types).includes('Files')) return; e.preventDefault(); e.stopPropagation(); e.dataTransfer.dropEffect = !disabled && !preview && onDropFiles ? 'copy' : 'none';}}
        onDrop={e => {if (!Array.from(e.dataTransfer.types).includes('Files')) return; e.preventDefault(); e.stopPropagation(); if (disabled || preview || gesture.current || !onDropFiles || !root.current) return; const files = Array.from(e.dataTransfer.files); if (files.length) onDropFiles(files, worldPoint({x: e.clientX, y: e.clientY}, originFor(root.current), viewRef.current));}}
        onKeyDown={e => {
          if ((e.target as HTMLElement).closest(interactiveTarget) || e.ctrlKey || e.metaKey || e.altKey || gesture.current) return;
          if (e.key === '0') {e.preventDefault(); fit();} if (e.key === '1') {e.preventDefault(); fit(selection.length ? selection : undefined);}
          if (e.key === '+' || e.key === '=') {e.preventDefault(); zoom(1.2);} if (e.key === '-') {e.preventDefault(); zoom(1 / 1.2);}
        }}>
        <span id={rotateDescription} className={interaction.srOnly}>{ut('rotateHint')}</span>
        <div className={s.world} data-board-world style={{transform: `translate(${view.x}px,${view.y}px) scale(${view.zoom})`}}>
          {frames.map(g => <section key={g.id} className={s.frame} style={{left: g.box.x, top: g.box.y, width: g.box.width, height: g.box.height}} aria-label={g.title}>
            <button type="button" style={{minHeight: 44 / view.zoom, minWidth: 44 / view.zoom, fontSize: 12 / view.zoom, top: -44 / view.zoom, maxWidth: g.box.width, overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis'}} title={g.title} aria-label={g.title} disabled={preview} onPointerDown={e => start(e, undefined, undefined, g.id)}>{g.title}{g.box.locked && <Lock size={14}/>}</button>
          </section>)}
          <svg className={s.connections} aria-hidden="true"><defs><marker id={marker} markerWidth="10" markerHeight="10" refX="9" refY="5" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="#c8f42a"/></marker></defs>{visible.filter(c => c.kind === 'connector').map(c => {
            if (c.kind !== 'connector') return null;
            const a = content.cards.find(x => x.id.toLowerCase() === c.from.toLowerCase()), b = content.cards.find(x => x.id.toLowerCase() === c.to.toLowerCase()); if (!a || !b) return null;
            const p = placementFor(a, content.cards.indexOf(a)), q = placementFor(b, content.cards.indexOf(b)), line = boardConnection(p, q);
            return <g key={c.id}><line x1={line.from.x} y1={line.from.y} x2={line.to.x} y2={line.to.y} stroke="#c8f42a" strokeWidth="2" markerEnd={`url(#${marker})`}/><text x={(p.x + p.width / 2 + q.x + q.width / 2) / 2} y={(p.y + p.height / 2 + q.y + q.height / 2) / 2 - 10} fill="#e7f1ce" fontSize="14">{c.label}</text></g>;
          })}</svg>
          {visible.filter(c => c.kind !== 'connector').map(c => {
            const p = placementFor(c, content.cards.indexOf(c)), selected = !preview && selection.includes(c.id), locked = cardLocked(content, c);
            const handleStyle = {width: 44 / view.zoom, height: 44 / view.zoom, minWidth: 44 / view.zoom, minHeight: 44 / view.zoom, transform: `translate(-50%, -50%) rotate(${-p.rotation}deg)`, '--handle-dot': `${12 / view.zoom}px`, '--handle-border': `${2 / view.zoom}px`} as CSSProperties;
            return <article key={c.id} className={s.item} data-card-id={c.id} data-kind={c.kind} data-selected={selected} data-locked={locked}
              style={{left: p.x, top: p.y, width: p.width, height: p.height, transform: `rotate(${p.rotation}deg)`, zIndex: p.layer, touchAction: inkActive ? 'pinch-zoom' : disabled || preview || locked ? 'pan-y pinch-zoom' : undefined, cursor: inkActive ? 'crosshair' : undefined}}
              onPointerDown={e => start(e, c.id)} onDoubleClick={e => {
                if ((e.target as HTMLElement).closest(interactiveTarget) || hand || drawing || space.current) return;
                if (!preview) onSelect(selectionFor(board, [], c.id, e.altKey, false));
                if (e.altKey) return;
                if (!disabled && !preview && !locked && ['note', 'image', 'shape'].includes(c.kind)) onEdit?.(c); else fit([c.id]);
              }} role="button" tabIndex={preview ? -1 : 0} aria-label={t('element', {number: content.cards.indexOf(c) + 1})} aria-pressed={selected}
              onKeyDown={e => {
                if ((e.target as HTMLElement).closest(interactiveTarget)) return;
                if (e.key === 'Enter') {e.preventDefault(); e.stopPropagation(); if (!preview) onSelect(selectionFor(board, selection, c.id, e.altKey, e.shiftKey)); if (!disabled && !preview && !locked && !e.altKey && !e.shiftKey) onEdit?.(c);}
                keyboardTransform(e, c);
              }}>
              {renderCard(c, view.zoom)}{c.favorite && <span className={s.favorite}>★</span>}{locked && !preview && <span className={s.locked}><Lock size={14}/></span>}
              {selected && !disabled && !locked && !drawing && <>
                {corners.map(corner => <button type="button" key={corner} className={interaction.cornerHandle} data-board-interactive data-resize-corner={corner}
                  style={{...handleStyle, left: corner.endsWith('w') ? 0 : '100%', top: corner.startsWith('n') ? 0 : '100%'}}
                  aria-label={ut(`resize_${corner}`)} title={ut(`resize_${corner}`)} onPointerDown={e => start(e, c.id, corner)} onKeyDown={e => keyboardTransform(e, c, corner)}/>)}
                <button type="button" className={interaction.rotationHandle} data-board-interactive data-rotate-handle style={{...handleStyle, left: '50%', top: -40 / view.zoom}}
                  aria-label={ut('rotate')} title={ut('rotateHint')} data-tooltip={ut('rotateHint')} aria-describedby={rotateDescription}
                  onPointerDown={e => start(e, c.id, 'rotate')} onKeyDown={e => keyboardTransform(e, c, 'rotate')}
                  onClick={e => {if (e.detail === 0 && !disabled && !preview && !gesture.current && !locked) {const base = spatialBoard(board); onChange({...base, cards: base.cards.map(card => card.id === c.id ? {...card, placement: {...p, rotation: normalizedRotation(p.rotation + 15)}} : card)});}}}><RotateCw aria-hidden="true" size={18 / view.zoom}/></button>
              </>}
            </article>;
          })}
        </div>
        {!board.cards.length && <div className={s.emptyCanvas}><MousePointer2 size={32}/><h2>{preview ? wt('emptySelection') : t('emptyTitle')}</h2>{!preview && <p>{t('emptyHint')}</p>}</div>}
      </div>
      <div className={s.canvasBottom} data-board-interactive><span>{t(preview ? 'presentationHint' : 'navigationHint')}</span><div className={s.segment} data-board-hud>
        <button type="button" onClick={() => zoom(1 / 1.2)} title={t('zoomOut')} aria-label={t('zoomOut')}><Minus size={17}/></button><output>{Math.round(view.zoom * 100)}%</output>
        <button type="button" onClick={() => zoom(1.2)} title={t('zoomIn')} aria-label={t('zoomIn')}><Plus size={17}/></button>
        <button type="button" onClick={() => fit(selection.length && !preview ? selection : undefined)} title={t('focus')} aria-label={t('focus')}><Scan size={18}/></button>
        <button type="button" onClick={() => fit()} title={t('fit')} aria-label={t('fit')}><Maximize size={18}/></button>
      </div></div>
    </div>
  </div>;
}
