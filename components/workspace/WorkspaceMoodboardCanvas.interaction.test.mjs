import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import {randomUUID} from 'node:crypto';
import * as layout from '../../lib/workspace-moodboard-layout.ts';
import * as geometry from '../../lib/workspace-moodboard-geometry.ts';
import * as shapes from '../../lib/workspace-moodboard-shapes.ts';
import * as model from '../../lib/browser-workspace-moodboard.ts';

// Run the real component handlers with a deterministic hook/DOM adapter. These
// are event/state regressions, not a browser or physical stylus acceptance test.
const source = readFileSync(new URL('./WorkspaceMoodboardCanvas.tsx', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, {compilerOptions: {module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022}}).outputText;
const place = (patch = {}) => ({x: 100.25, y: 80.75, width: 240, height: 160, rotation: 0, layer: 0, locked: false, ...patch});
const card = (patch = {}) => ({id: randomUUID(), kind: 'note', span: 1, text: 'Synthetic', tone: 'plain', placement: place(), ...patch});
const board = (cards = [card()], extra = {}) => ({format: 'cinegenius.workspace.moodboard', version: 5, id: randomUUID(), title: 'SYNTHETIC canvas', description: '', groups: [], cards, ...extra});
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-7, `${actual} != ${expected}`);
const plain = value => JSON.parse(JSON.stringify(value));
const walk = tree => !tree || typeof tree !== 'object' ? [] : [tree, ...[tree.props?.children].flat(Infinity).flatMap(walk)];
function rectNode(x, y, width, height, styles = {}) {
  return {clientLeft: 0, clientTop: 0, clientWidth: width, clientHeight: height, scrollWidth: width, scrollHeight: height, scrollTop: 0, scrollLeft: 0, parentElement: null,
    styles: {overflowX: 'visible', overflowY: 'visible', visibility: 'visible', ...styles},
    getBoundingClientRect: () => ({left: x, top: y, width, height, right: x + width, bottom: y + height}),
    getClientRects: () => [1], closest: () => null, querySelectorAll: () => []};
}
function harness(input = {}) {
  let index = 0, tree, props, frameId = 0;
  const hooks = [], pendingLayout = [], pendingEffects = [], frames = new Map(), listeners = new Map(), commits = [], selections = [], gestures = [], viewports = [], drops = [];
  const captured = new Set(), root = rectNode(100, 50, 900, 600), area = rectNode(0, 0, 1000, 800), doc = {documentElement: {clientWidth: 1200}, querySelector: () => null, querySelectorAll: () => [], activeElement: null};
  root.focus = () => {doc.activeElement = root;}; root.contains = node => node === root;
  root.setPointerCapture = id => captured.add(id); root.hasPointerCapture = id => captured.has(id); root.releasePointerCapture = id => captured.delete(id);
  root.addEventListener = (type, cb) => listeners.set(type, cb); root.removeEventListener = (type, cb) => {if (listeners.get(type) === cb) listeners.delete(type);};
  const win = {innerHeight: 900, addEventListener: (type, cb) => listeners.set(type, cb), removeEventListener: (type, cb) => {if (listeners.get(type) === cb) listeners.delete(type);}};
  function effect(fn, deps, queue) {
    const i = index++, before = hooks[i];
    if (!before || !deps || deps.some((v, n) => !Object.is(v, before.deps?.[n]))) queue.push(() => {before?.cleanup?.(); hooks[i] = {deps, cleanup: fn()};});
  }
  const react = {
    useState(value) {const i = index++; if (!(i in hooks)) hooks[i] = typeof value === 'function' ? value() : value; return [hooks[i], next => {hooks[i] = typeof next === 'function' ? next(hooks[i]) : next;}];},
    useRef(value) {const i = index++; return hooks[i] ??= {current: value};},
    useCallback(fn, deps) {const i = index++, before = hooks[i]; if (!before || deps.some((v, n) => !Object.is(v, before.deps[n]))) hooks[i] = {fn, deps}; return hooks[i].fn;},
    useId() {const i = index++; return hooks[i] ??= `id-${i}`;},
    useLayoutEffect: (fn, deps) => effect(fn, deps, pendingLayout), useEffect: (fn, deps) => effect(fn, deps, pendingEffects),
  };
  const css = new Proxy({}, {get: (_, key) => key}), jsx = (type, props, key) => ({type, props, key}), exports = {};
  const context = vm.createContext({exports, module: {exports}, console, Math, Set, Map, JSON, Array, Number, window: win, document: doc, crypto: {randomUUID},
    getComputedStyle: node => node.styles, requestAnimationFrame: cb => {frames.set(++frameId, cb); return frameId;}, cancelAnimationFrame: id => frames.delete(id), ResizeObserver: class {observe() {} disconnect() {}},
    require(name) {
      if (name === 'react') return react;
      if (name === 'react/jsx-runtime') return {jsx, jsxs: jsx, Fragment: 'fragment'};
      if (name === 'next-intl') return {useTranslations: () => key => key};
      if (name === 'lucide-react') return new Proxy({}, {get: (_, key) => key});
      if (name.endsWith('.css')) return {default: css};
      if (name.endsWith('workspace-moodboard-layout')) return layout;
      if (name.endsWith('workspace-moodboard-geometry')) return geometry;
      if (name.endsWith('workspace-moodboard-shapes')) return shapes;
      if (name.endsWith('browser-workspace-moodboard')) return model;
      throw Error(name);
    }});
  vm.runInContext(compiled, context);
  props = {board: board(), selection: [], disabled: false, preview: false, renderCard: () => null, focus: 0,
    onChange: value => commits.push(value), onSelect: ids => {selections.push(ids); props.selection = ids;}, onGesture: active => gestures.push(active),
    onViewportChange: viewport => viewports.push(viewport), onDropFiles: (files, point) => drops.push({files, point}), ...input};
  function render(patch = {}) {
    props = {...props, ...patch}; index = 0; tree = exports.default(props);
    for (const node of walk(tree)) if (node.props?.ref) node.props.ref.current = node.props['data-board-canvas'] !== undefined ? root : area;
    pendingLayout.splice(0).forEach(fn => fn()); pendingEffects.splice(0).forEach(fn => fn());
    return tree;
  }
  function find(predicate) {const found = walk(tree).find(predicate); assert.ok(found, 'Element exists'); return found;}
  const canvas = () => find(n => n.props?.['data-board-canvas'] !== undefined);
  const item = id => find(n => n.props?.['data-card-id'] === (id ?? props.board.cards[0]?.id));
  const button = name => find(n => n.type === 'button' && n.props['aria-label'] === name);
  function event(node = canvas(), patch = {}) {
    const target = {closest: selector => node.type === 'button' && selector.includes('button') ? target : null, focus() {doc.activeElement = target;}};
    return {pointerId: 7, pointerType: 'mouse', button: 0, clientX: 350, clientY: 240, pressure: .5, target, currentTarget: node.props?.['data-board-canvas'] !== undefined ? root : target,
      preventDefault() {this.prevented = true;}, stopPropagation() {this.stopped = true;}, ...patch};
  }
  const fire = (node, type, patch) => {const e = event(node, patch); node.props[type]?.(e); return e;};
  const flushFrames = () => {const tasks = [...frames.values()]; frames.clear(); tasks.forEach(fn => fn());};
  render();
  return {render, find, canvas, item, button, event, fire, flushFrames, root, area, doc, win, listeners, commits, selections, gestures, viewports, drops, captured,
    get props() {return props;}, get tree() {return tree;}};
}
function move(h, dx = 40, dy = 24, extras = {}) {
  h.fire(h.item(), 'onPointerDown', extras);
  h.fire(h.canvas(), 'onPointerMove', {clientX: 350 + dx, clientY: 240 + dy, ...extras});
  h.fire(h.canvas(), 'onPointerUp', {clientX: 350 + dx, clientY: 240 + dy, ...extras});
}

test('click and subthreshold jitter select without a commit; moving back is also a no-op', () => {
  const h = harness(); h.fire(h.item(), 'onPointerDown'); h.fire(h.canvas(), 'onPointerUp', {clientX: 351});
  assert.equal(h.commits.length, 0); assert.deepEqual(plain(h.props.selection), [h.props.board.cards[0].id]);
  h.fire(h.item(), 'onPointerDown'); h.fire(h.canvas(), 'onPointerMove', {clientX: 400}); h.fire(h.canvas(), 'onPointerUp');
  assert.equal(h.commits.length, 0); assert.equal(h.captured.size, 0);
});
test('original fractional grip is preserved and a batched final pointerup commits exactly once', () => {
  const h = harness(), before = plain(h.props.board);
  h.fire(h.item(), 'onPointerDown'); h.fire(h.canvas(), 'onPointerMove', {clientX: 358, clientY: 244});
  h.fire(h.canvas(), 'onPointerUp', {clientX: 390, clientY: 264});
  assert.equal(h.commits.length, 1); const p = h.commits[0].cards[0].placement;
  close(p.x, before.cards[0].placement.x + 50); close(p.y, before.cards[0].placement.y + 30);
  assert.deepEqual(plain(h.props.board), before); assert.deepEqual(h.gestures, [true, false]);
  h.fire(h.canvas(), 'onLostPointerCapture'); assert.equal(h.commits.length, 1);
});
test('pointercancel, lost capture, Escape and revoked edit rights discard drafts', () => {
  for (const mode of ['onPointerCancel', 'onLostPointerCapture', 'escape', 'disabled', 'replacement']) {
    const h = harness(); h.fire(h.item(), 'onPointerDown'); h.fire(h.canvas(), 'onPointerMove', {clientX: 410});
    if (mode === 'escape') h.listeners.get('keydown')({key: 'Escape', preventDefault() {}});
    else if (mode === 'disabled') h.render({disabled: true});
    else if (mode === 'replacement') h.render({board: {...h.props.board, title: 'External change'}});
    else h.fire(h.canvas(), mode);
    h.fire(h.canvas(), 'onPointerUp', {clientX: 410}); assert.equal(h.commits.length, 0, mode); assert.equal(h.captured.size, 0, mode);
    h.render(); close(h.item().props.style.left, h.props.board.cards[0].placement.x);
  }
});
test('unrelated pointer events cannot move or finish another pointer gesture', () => {
  const h = harness(); h.fire(h.item(), 'onPointerDown'); h.fire(h.canvas(), 'onPointerMove', {pointerId: 8, clientX: 800}); h.fire(h.canvas(), 'onPointerUp', {pointerId: 8});
  assert.equal(h.commits.length, 0); h.fire(h.canvas(), 'onPointerUp', {clientX: 390}); assert.equal(h.commits.length, 1);
});
test('read-only, presentation, card locks and area locks protect pointer and keyboard writes', () => {
  const id = randomUUID();
  for (const input of [{disabled: true}, {preview: true}, {board: board([card({placement: place({locked: true})})])}, {board: board([card({groupId: id})], {groups: [{id, title: 'Locked', placement: place({locked: true})}]})}]) {
    const h = harness(input); move(h); h.fire(h.item(), 'onKeyDown', {key: 'ArrowRight'}); assert.equal(h.commits.length, 0);
    assert.equal(walk(h.tree).filter(n => n.props?.['data-resize-corner']).length, 0);
  }
});
test('bundle selection, Shift toggling and Alt individual selection stay separate from panning', () => {
  const bundleId = randomUUID(), a = card({bundleId}), b = card({bundleId}), c = card(), h = harness({board: board([a, b, c])});
  h.fire(h.item(a.id), 'onPointerDown'); h.fire(h.canvas(), 'onPointerUp'); assert.deepEqual(plain(h.props.selection), [a.id, b.id]);
  h.render(); h.fire(h.item(c.id), 'onPointerDown', {shiftKey: true}); assert.deepEqual(plain(h.props.selection), [a.id, b.id, c.id]);
  h.render(); h.fire(h.item(a.id), 'onPointerDown', {shiftKey: true}); assert.deepEqual(plain(h.props.selection), [c.id]);
  h.render(); h.fire(h.item(b.id), 'onPointerDown', {altKey: true}); h.fire(h.canvas(), 'onPointerUp'); assert.deepEqual(plain(h.props.selection), [b.id]);
  assert.equal(h.commits.length, 0);
});
test('group movement shares a bounded delta and preserves relative placement', () => {
  const bundleId = randomUUID(), a = card({bundleId, placement: place({x: 19990})}), b = card({bundleId, placement: place({x: 18000})}), h = harness({board: board([a, b])});
  move(h, 80, 0); assert.equal(h.commits.length, 1); const [p, q] = h.commits[0].cards.map(c => c.placement);
  close(p.x, 20000); close(q.x, 18010); close(p.x - q.x, a.placement.x - b.placement.x);
});
test('four corner handles stay 44 screen pixels across zoom; resizing uses the selected rotated corner', () => {
  for (const corner of ['nw', 'ne', 'sw', 'se']) {
    const c = card({placement: place({rotation: 37})}), h = harness({board: board([c]), selection: [c.id]});
    const handles = walk(h.tree).filter(n => n.props?.['data-resize-corner']); assert.equal(handles.length, 4);
    for (const handle of handles) {close(handle.props.style.width * .8, 44); close(handle.props.style.height * .8, 44);}
    h.fire(h.button('resize_' + corner), 'onPointerDown'); h.fire(h.canvas(), 'onPointerUp', {clientX: 398, clientY: 264});
    assert.equal(h.commits.length, 1); assert.deepEqual(plain(h.commits[0].cards[0].placement), geometry.resizeBoardPlacement(c.placement, corner, 60, 30));
    h.fire(h.button('zoomIn'), 'onClick'); h.render(); close(h.button('resize_' + corner).props.style.width * .96, 44);
  }
});
test('circle/square ratio is 1, images preserve their starting ratio or explicit crop ratio', () => {
  for (const [extra, ratio] of [[{kind: 'shape', shape: 'circle', color: '#c8f42a', text: ''}, 1], [{kind: 'shape', shape: 'square', color: '#c8f42a', text: ''}, 1], [{kind: 'image', assetId: randomUUID(), caption: '', alt: ''}, 1.5], [{kind: 'image', assetId: randomUUID(), caption: '', alt: '', crop: {aspect: '16:9', x: 50, y: 50, fit: 'cover'}}, 16 / 9]]) {
    const c = card(extra), h = harness({board: board([c]), selection: [c.id]});
    h.fire(h.button('resize_ne'), 'onPointerDown'); h.fire(h.canvas(), 'onPointerUp', {clientX: 430, clientY: 190});
    assert.equal(h.commits.length, 1); const p = h.commits[0].cards[0].placement; close(p.width / p.height, ratio);
  }
});
test('rotation supports pen pointer gestures and keyboard arrows without moving the center', () => {
  const c = card(), h = harness({board: board([c]), selection: [c.id]}), center = {x: 100 + 40 + (c.placement.x + 120) * .8, y: 50 + 40 + (c.placement.y + 80) * .8};
  h.fire(h.button('rotate'), 'onPointerDown', {pointerType: 'pen', clientX: center.x, clientY: center.y - 100});
  h.fire(h.canvas(), 'onPointerMove', {pointerType: 'pen', clientX: center.x + 100, clientY: center.y});
  h.fire(h.canvas(), 'onPointerUp', {pointerType: 'pen', clientX: center.x + 100, clientY: center.y});
  close(h.commits[0].cards[0].placement.rotation, 90); close(h.commits[0].cards[0].placement.x, c.placement.x);
  h.fire(h.button('rotate'), 'onKeyDown', {key: 'ArrowRight'}); close(h.commits[1].cards[0].placement.rotation, 1);
  h.fire(h.button('rotate'), 'onKeyDown', {key: 'ArrowLeft', shiftKey: true}); close(h.commits[2].cards[0].placement.rotation, -15);
});
test('grid and explicit snap are independent; hand mode never writes a card', () => {
  const h = harness(); h.fire(h.button('grid'), 'onClick'); h.render(); assert.equal(h.canvas().props['data-grid'], false); assert.equal(h.canvas().props['data-snap'], false);
  h.fire(h.button('snap'), 'onClick'); h.render(); move(h, 8, 8); const p = h.commits[0].cards[0].placement; close(p.x % 20, 0); close(p.y % 20, 0);
  h.fire(h.button('pan'), 'onClick'); h.render(); move(h); assert.equal(h.commits.length, 1);
});
test('ordinary wheel and first touch keep page scrolling; Ctrl wheel zooms around the pointer', () => {
  const h = harness(), touch = h.fire(h.item(), 'onPointerDown', {pointerType: 'touch'}); assert.equal(touch.prevented, undefined); assert.equal(h.captured.size, 0);
  const wheel = h.event(h.canvas(), {deltaX: 0, deltaY: 20}); h.listeners.get('wheel')(wheel); assert.equal(wheel.prevented, undefined);
  const ctrl = h.event(h.canvas(), {ctrlKey: true, deltaX: 0, deltaY: -20}); h.listeners.get('wheel')(ctrl); assert.equal(ctrl.prevented, true); h.render();
  assert.notEqual(h.find(n => n.props?.['data-board-world'] !== undefined).props.style.transform, 'translate(40px,40px) scale(0.8)');
});
test('viewport excludes parent clipping, HUDs and actual screen bounds; drop uses the root world transform', () => {
  const h = harness(); h.flushFrames(); h.render(); // settle opening fit before measuring
  h.root.parentElement = rectNode(150, 100, 700, 400, {overflowX: 'hidden', overflowY: 'auto'});
  h.area.querySelectorAll = () => [rectNode(150, 100, 700, 60), rectNode(150, 450, 700, 50)];
  h.render(); h.flushFrames(); const v = h.viewports.at(-1), transform = h.find(n => n.props?.['data-board-world'] !== undefined).props.style.transform;
  const [, x, y, zoom] = /translate\(([^p]+)px,([^p]+)px\) scale\(([^)]+)\)/.exec(transform).map(Number);
  close(v.x, (50 - x) / zoom); close(v.y, (110 - y) / zoom); close(v.width, 700 / zoom); close(v.height, 290 / zoom);
  const file = {name: 'synthetic.png'}, event = h.fire(h.canvas(), 'onDrop', {clientX: 420, clientY: 280, dataTransfer: {types: ['Files'], files: [file]}});
  assert.equal(event.stopped, true); assert.equal(h.drops.length, 1); close(h.drops[0].point.x, (320 - x) / zoom); close(h.drops[0].point.y, (230 - y) / zoom);
  h.render({disabled: true}); h.fire(h.canvas(), 'onDrop', {dataTransfer: {types: ['Files'], files: [file]}}); assert.equal(h.drops.length, 1);
});
test('opening fits, document and selection changes do not reset the viewport, explicit focus does', () => {
  const h = harness(), world = () => h.find(n => n.props?.['data-board-world'] !== undefined).props.style.transform;
  h.flushFrames(); h.render(); assert.notEqual(world(), 'translate(40px,40px) scale(0.8)');
  h.fire(h.button('zoomIn'), 'onClick'); h.render(); const current = world();
  h.render({board: {...h.props.board, cards: [...h.props.board.cards, card({placement: place({x: 2000})})]}, selection: []}); h.flushFrames(); h.render(); assert.equal(world(), current);
  h.render({focus: 1}); h.flushFrames(); h.render(); assert.notEqual(world(), current);
});
test('pen drawing captures coalesced pressure, commits once, and keeps normalized bounds', () => {
  const h = harness(); h.fire(h.button('draw'), 'onClick'); h.render();
  h.fire(h.canvas(), 'onPointerDownCapture', {pointerType: 'pen', pressure: .2});
  h.fire(h.canvas(), 'onPointerMove', {pointerType: 'pen', clientX: 430, clientY: 300, nativeEvent: {clientX: 430, clientY: 300, pressure: .9, getCoalescedEvents: () => [{clientX: 380, clientY: 250, pressure: .6}]}});
  assert.equal(h.commits.length, 0);
  h.fire(h.canvas(), 'onPointerUp', {pointerType: 'pen', clientX: 450, clientY: 320, pressure: 0});
  assert.equal(h.commits.length, 1); const b = h.commits[0], c = b.cards.at(-1); assert.equal(b.version, 5); assert.equal(c.kind, 'drawing'); assert.equal(c.strokes.length, 1);
  assert.deepEqual(plain(c.strokes[0].points.map(p => p.pressure)), [.2, .6, .9, 0]); assert.ok(c.placement.width >= 80 && c.placement.height >= 60);
  for (const p of c.strokes[0].points) assert.ok(p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1);
  const start = c.strokes[0].points[0]; close(c.placement.x + start.x * c.placement.width, (350 - 100 - 40) / .8); close(c.placement.y + start.y * c.placement.height, (240 - 50 - 40) / .8);
  assert.equal(c.strokes[0].color, '#c8f42a'); assert.equal(c.strokes[0].width, 3); assert.equal(c.strokes[0].opacity, 1);
  assert.deepEqual(plain(h.props.selection), [c.id]); model.validateWorkspaceMoodboard(plain(b));
});
test('Draw leaves touch scrolling, rejects readonly, and cancellation loses no committed content', () => {
  const h = harness(); h.fire(h.button('draw'), 'onClick'); h.render();
  const scroll = rectNode(0, 0, 1000, 800, {overflowY: 'auto'}); scroll.scrollHeight = 1600; scroll.scrollTop = 100; h.root.parentElement = scroll;
  const touch = h.fire(h.canvas(), 'onPointerDownCapture', {pointerType: 'touch'}); assert.equal(touch.prevented, undefined);
  h.fire(h.canvas(), 'onPointerMove', {pointerType: 'touch', clientY: 190}); close(scroll.scrollTop, 150); h.fire(h.canvas(), 'onPointerUp', {pointerType: 'touch', clientY: 190}); assert.equal(h.captured.size, 0); assert.equal(h.commits.length, 0);
  assert.equal(h.canvas().props.style.touchAction, 'pinch-zoom');
  h.fire(h.canvas(), 'onPointerDownCapture', {pointerType: 'pen'}); h.fire(h.canvas(), 'onPointerMove', {pointerType: 'pen', clientX: 440}); h.fire(h.canvas(), 'onPointerCancel', {pointerType: 'pen'}); assert.equal(h.commits.length, 0);
  h.render({disabled: true}); h.fire(h.canvas(), 'onPointerDownCapture', {pointerType: 'pen'}); h.fire(h.canvas(), 'onPointerUp', {pointerType: 'pen'}); assert.equal(h.commits.length, 0);
});
test('long mouse strokes remain within strict sample and document bounds, retaining the final endpoint', () => {
  const h = harness(); h.fire(h.button('draw'), 'onClick'); h.render(); h.fire(h.canvas(), 'onPointerDownCapture');
  const samples = Array.from({length: 1100}, (_, i) => ({clientX: 350 + i * 8, clientY: 240 + Math.sin(i / 20) * 100, pressure: .5}));
  h.fire(h.canvas(), 'onPointerMove', {clientX: 350 + 1100 * 8, clientY: 240, nativeEvent: {clientX: 350 + 1100 * 8, clientY: 240, pressure: .5, getCoalescedEvents: () => samples}});
  h.fire(h.canvas(), 'onPointerUp', {clientX: 350 + 1100 * 8, clientY: 240}); const b = h.commits[0], c = b.cards.at(-1);
  assert.ok(c.strokes[0].points.length <= 512); assert.ok(c.placement.width <= 6000 && c.placement.height <= 6000); model.validateWorkspaceMoodboard(plain(b));
});

test('Draw retains middle-button/Space panning and pure pen taps; empty-frame panning never mutates props', () => {
  const h = harness(); h.fire(h.button('draw'), 'onClick'); h.render();
  h.fire(h.canvas(), 'onPointerDownCapture', {button: 1}); h.fire(h.canvas(), 'onPointerDown', {button: 1});
  h.fire(h.canvas(), 'onPointerMove', {button: 1, clientX: 400}); h.fire(h.canvas(), 'onPointerUp', {button: 1, clientX: 400}); assert.equal(h.commits.length, 0);
  h.render(); h.root.focus(); h.listeners.get('keydown')({code: 'Space', target: h.root, preventDefault() {}});
  h.fire(h.canvas(), 'onPointerDownCapture'); h.fire(h.canvas(), 'onPointerDown'); h.fire(h.canvas(), 'onPointerUp', {clientX: 400}); assert.equal(h.commits.length, 0);
  h.listeners.get('keyup')({code: 'Space'}); h.render();
  h.fire(h.canvas(), 'onPointerDownCapture', {pointerType: 'pen', pressure: .8}); h.fire(h.canvas(), 'onPointerUp', {pointerType: 'pen', pressure: 0});
  assert.equal(h.commits.length, 1); assert.ok(h.commits[0].cards.at(-1).strokes[0].points.some(p => p.pressure === .8)); model.validateWorkspaceMoodboard(plain(h.commits[0]));
  const id = randomUUID(), framed = board([card({groupId: id})], {groups: [{id, title: 'Frame'}]}), f = harness({board: framed}), before = plain(framed);
  f.fire(f.button('pan'), 'onClick'); f.render(); f.fire(f.button('Frame'), 'onPointerDown'); f.fire(f.canvas(), 'onPointerUp', {clientX: 400}); assert.deepEqual(plain(framed), before); assert.equal(f.commits.length, 0);
});

 test('click collapses an unbundled multi-selection; dragging retains the group selection',()=>{
 const a=card(),b=card(),h=harness({board:board([a,b]),selection:[a.id,b.id]});
 h.fire(h.item(a.id),'onPointerDown');h.fire(h.canvas(),'onPointerUp');assert.deepEqual(plain(h.props.selection),[a.id]);assert.equal(h.commits.length,0);
 const d=harness({board:board([a,b]),selection:[a.id,b.id]});move(d);assert.deepEqual(plain(d.props.selection),[a.id,b.id]);assert.equal(d.commits.length,1);
 });
