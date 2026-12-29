import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';
import { createTranslator } from 'next-intl';
import { hasCoordinates, inMapBounds } from './location-map.ts';
import { compactCount } from './compact-count.ts';
const require = createRequire(import.meta.url);
const messages = JSON.parse(readFileSync(new URL('../messages/de.json', import.meta.url)));
const translate = namespace => createTranslator({ locale:'de', messages, namespace });
const fixtures = () => [
 {id:'a',title:'Synthetic studio',type:'Studio',city:'Berlin',price:125,image:'/api/media/synthetic',lat:52,lng:13},
 {id:'b',title:'Synthetic loft',type:'Wohnen',city:'Berlin',price:0,image:'',lat:52,lng:13,metadata:{price_on_request:true}},
 {id:'unknown',title:'Unknown city',lat:null,lng:null},
 {id:'bad',title:'Invalid coordinates',lat:999,lng:13},
];
function walk(node) { return !React.isValidElement(node) ? [] : [node,...React.Children.toArray(node.props.children).flatMap(walk)]; }
function content(node) { return typeof node==='string' || typeof node==='number' ? String(node) : React.isValidElement(node) ? React.Children.toArray(node.props.children).map(content).join('') : ''; }
async function harness(locale = 'de', initialProps = {}, options = {}) {
 const localeMessages = JSON.parse(readFileSync(new URL(`../messages/${locale}.json`, import.meta.url)));
 const translators = new Map();
 const mapTranslate = namespace => { if(!translators.has(namespace))translators.set(namespace,createTranslator({locale, messages:localeMessages, namespace}));return translators.get(namespace); };
 let cursor=0, slots=[], effects=[], tree, props, instance, markers=[], observers=0;
 const surface={clientWidth:320,clientHeight:240},resizeCallbacks=new Set();
 const hooks={...React,
  useState(initial){const i=cursor++;if(!slots[i])slots[i]={value:initial};return [slots[i].value,v=>{slots[i].value=typeof v==='function'?v(slots[i].value):v;}];},
  useRef(initial){const i=cursor++;if(!slots[i])slots[i]={current:initial};return slots[i];},
  useEffect(fn,deps){const i=cursor++;const old=slots[i];if(!old||deps.some((v,j)=>v!==old.deps[j]))effects.push(()=>{old?.cleanup?.();slots[i]={deps,cleanup:fn()};});},
 };
 const listeners=new Map(),basemapListeners=new Map();
 const emit=name=>{for(const fn of [...(listeners.get(name)??[])])fn();};
 const viewport={south:50,north:54,west:10,east:15};
 const bounds={getSouth:()=>viewport.south,getNorth:()=>viewport.north,getWest:()=>viewport.west,getEast:()=>viewport.east};
 const map={scrollWheelZoom:{enable(){},disable(){}},dragging:{enable(){},disable(){}},attributionControl:{setPrefix(){}},zoom:6,fits:0,removed:false,viewport,projections:0,
  on(name,fn){const set=listeners.get(name)??new Set();set.add(fn);listeners.set(name,set);return this;},
  off(name,fn){listeners.get(name)?.delete(fn);return this;},
  getSize(){return {x:surface.clientWidth,y:surface.clientHeight};},
  getPixelWorldBounds(){return {getSize:()=>({x:256*2**this.zoom})};},
  setMaxBounds(value){this.options.maxBounds=value;},
  fitBounds(b,options){this.fits++;this.lastFit=b;this.zoom=options?.maxZoom??this.zoom;emit('moveend');emit('zoomend');return this;},
  getBounds:()=>bounds,getZoom(){return this.zoom;},invalidations:0,invalidateSize(){this.invalidations++;},remove(){this.removed=true;},
  eachLayer(fn){markers.forEach(fn);},latLngToLayerPoint([lat,lng]){this.projections++;return {lat,lng,distanceTo:other=>Math.hypot(lat-other.lat,lng-other.lng)*100};},
 };
 const leaflet={map:(_container,options)=>{instance=map;map.options=options;return map;},tileLayer:()=>({addTo(){}}),control:{zoom:()=>({addTo(){}})},latLngBounds:v=>v,
  layerGroup:()=>{const own=[];return {addTo(){return this;},clearLayers(){markers=markers.filter(m=>!own.includes(m));own.length=0;},remove(){this.clearLayers();},own};},
  circle:()=>({addTo(){return this;},remove(){}}),
  divIcon:v=>v,marker:(coords,options)=>{const events={},classes=new Set();const marker={coords,options,events,classes,on(n,f){events[n]=f;return this;},addTo(group){group.own.push(this);markers.push(this);return this;},getElement:()=>({classList:{toggle(name,active){if(active)classes.add(name);else classes.delete(name);}}}),getLatLng:()=>({equals:()=>false})};return marker;},
 };
 globalThis.ResizeObserver=class {constructor(callback){observers++;this.callback=callback;resizeCallbacks.add(callback);}observe(){}disconnect(){observers--;resizeCallbacks.delete(this.callback);}};
 globalThis.document={getElementById:()=>true};
 const mocks={'./LocationMap.module.css':{__esModule:true,default:{nativeActions:'native-actions',applyButton:'apply-button',nativeCopy:'native-copy',webCopy:'web-copy',resetButton:'reset-button',emptyState:'empty-state',errorState:'error-state'}},'leaflet/dist/leaflet.css':{},'maplibre-gl/dist/maplibre-gl.css':{},'@/lib/map-basemap':{createBasemap:()=>({addTo(){return this;},getMaplibreMap:()=>({on(name,callback){basemapListeners.set(name,callback);if(name==='load'&&options.autoLoad!==false)queueMicrotask(callback);},getStyle:()=>({layers:[]})})})},react:hooks,'next-intl':{useLocale:()=> locale,useTranslations:mapTranslate},'next/link':'a','@/components/MediaImage':'img','@/components/ListingImage':'img',leaflet};
 mocks['@/components/ContentTranslation']={TranslatedText:({children})=>children};
 const counterSource=ts.transpileModule(readFileSync(new URL('../components/BrowseResultCount.tsx',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText;
 const counter={exports:{}};new Function('require','module','exports',counterSource)(name=>name==='@/lib/compact-count'?{compactCount}:Object.hasOwn(mocks,name)?mocks[name]:require(name),counter,counter.exports);
 mocks['@/components/BrowseResultCount']=counter.exports;
 const source=ts.transpileModule(readFileSync(new URL('../components/LocationMap.tsx',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText;
 for(const [,name] of source.matchAll(/require\("([^"]+)"\)/g))if(name.startsWith('@/lib/')&&!Object.hasOwn(mocks,name))mocks[name]=await import(new URL(`./${name.slice(6)}.ts`,import.meta.url));
 const mod={exports:{}};new Function('require','module','exports',source)(n=>Object.hasOwn(mocks,n)?mocks[n]:require(n),mod,mod.exports);
 let hovered=null,applied=null;
 props={locations:fixtures(),activeId:null,onHover:id=>hovered=id,userLocation:null,radiusKm:50,appliedBounds:null,onApplyBounds:b=>applied=b,...initialProps};
 async function render(next={}){props={...props,...next};for(let i=0;i<4;i++){cursor=0;tree=mod.exports.default(props);for(const node of walk(tree))if(node.type==='div'&&node.props.ref&&node.props.ref.current===null)node.props.ref.current=surface;const pending=effects;effects=[];pending.forEach(fn=>fn());await Promise.resolve();await Promise.resolve();}return tree;}
 await render();
 return {render,get markers(){return markers;},map,emit,emitBasemap(name){basemapListeners.get(name)?.();},size(width,height){surface.clientWidth=width;surface.clientHeight=height;},resize(){for(const callback of resizeCallbacks)callback();},get hovered(){return hovered;},get applied(){return applied;},nodes:()=>walk(tree),text:()=>renderToStaticMarkup(tree),button(label){const n=walk(tree).find(n=>n.type==='button'&&(n.props['aria-label']===label||content(n)===label));assert.ok(n,`Missing button ${label}`);return n;},cleanup(){slots.forEach(s=>s?.cleanup?.());assert.equal(observers,0);assert.equal(instance.removed,true);assert.equal(markers.length,0);}};
}

test('Native43 controlled map selection follows pin, separate list selection and close without resetting viewport',async()=>{
 const rows=[{...fixtures()[0],id:'a'},{...fixtures()[1],id:'b',lat:53,lng:14}];
 const h=await harness('de',{locations:rows,selectionControlled:true,appliedBounds:{south:50,north:54,west:10,east:15}});
 h.markers.find(m=>m.coords[0]===52).events.click();assert.equal(h.hovered,'a');await h.render({activeId:h.hovered});assert.ok(h.nodes().some(n=>n.props.href==='/locations/a'));
 const fits=h.map.fits;await h.render({activeId:'b'});assert.ok(h.nodes().some(n=>n.props.href==='/locations/b'));assert.equal(h.nodes().some(n=>n.props.href==='/locations/a'),false);
 h.markers[0].events.mouseout();assert.equal(h.hovered,'a','hover does not erase an explicit selection');h.emit('moveend');assert.equal(h.hovered,'a');assert.equal(h.map.fits,fits);
 h.button(translate('locationMap')('closePreview')).props.onClick();assert.equal(h.hovered,null);await h.render({activeId:null});assert.equal(h.nodes().some(n=>n.props.href==='/locations/b'),false);
 await h.render({activeId:'unknown'});assert.equal(h.nodes().some(n=>n.props.href==='/locations/unknown'),false);h.cleanup();
});
test('coincident controlled pins clear prior preview before offering the real cluster members',async()=>{
 const h=await harness('de',{locations:fixtures().slice(0,2),selectionControlled:true,activeId:'a'});
 h.map.zoom=18;h.emit('zoomend');h.markers[0].events.click();assert.equal(h.hovered,null);await h.render({activeId:null});
 h.button('Synthetic loft').props.onClick();assert.equal(h.hovered,'b');await h.render({activeId:'b'});assert.ok(h.nodes().some(n=>n.props.href==='/locations/b'));h.cleanup();
});

test('a list-selected member highlights its aggregate cluster before and after redraw',async()=>{
 const rows=[{...fixtures()[0],id:'a'},{...fixtures()[1],id:'b',lat:52.1,lng:13.1}];
 const h=await harness('de',{locations:rows,selectionControlled:true});assert.equal(h.markers.length,1);
 await h.render({activeId:'b'});assert.ok(h.markers[0].classes.has('location-map-marker--active'));
 h.map.zoom=8;h.emit('zoomend');assert.ok(h.markers[0].classes.has('location-map-marker--active'));
 await h.render({activeId:null});assert.equal(h.markers[0].classes.has('location-map-marker--active'),false);h.cleanup();
});
