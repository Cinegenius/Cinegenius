import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {setImmediate as turn} from 'node:timers/promises';
import ts from 'typescript';
import {createTranslator} from 'next-intl';
import {fetchSetup} from './setup-fetch.ts';
const require=createRequire(import.meta.url);
const source=readFileSync(new URL('../app/company-setup/page.tsx',import.meta.url),'utf8');
const syntax=ts.createSourceFile('company.tsx',source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
const compiled=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
const libs={};
for(const s of syntax.statements){if(!ts.isImportDeclaration(s)||s.importClause?.isTypeOnly)continue;const n=s.moduleSpecifier.text;if(n.startsWith('@/lib/')&&!['use-form-draft','use-form-router','compressImage'].includes(n.split('/').at(-1)))libs[n]=await import(new URL(`../${n.slice(2)}.ts`,import.meta.url));}
const messages=JSON.parse(readFileSync(new URL('../messages/de.json',import.meta.url),'utf8'));
const translate=namespace=>createTranslator({locale:'de',messages,namespace,onError(e){throw e;}});
const original={name:'Own test company',city:'Berlin, Deutschland',description:'Preserve my description',responsible:{firstName:'Own',lastName:'Contact',function:'owner',customFunction:'',public:false},step:3};
const nodes=n=>!n||typeof n!=='object'?[]:Array.isArray(n)?n.flatMap(nodes):[n,...nodes(n.props?.children)];
const text=n=>n==null||typeof n==='boolean'?'':typeof n==='string'||typeof n==='number'?String(n):Array.isArray(n)?n.map(text).join(' '):text(n.props?.children);

/** Real company page handlers; isolated account/draft and network fixtures. */
async function fixture({handler,privateDraft=null,flush=true,companyDraft=original,timeoutMs=1000,search='?onboarding=1'}={}){
 let cursor=0,dirty=true,tree,effects=[],draftOptions,restored=false;
 const slots=[],requests=[],snapshots=[],navigation=[],focus=[];
 const equal=(a,b)=>a?.length===b?.length&&Array.isArray(b)&&b.every((v,i)=>Object.is(v,a[i]));
 const react={
  useState(value){const i=cursor++;slots[i]??={value:typeof value==='function'?value():value};return[slots[i].value,next=>{slots[i].value=typeof next==='function'?next(slots[i].value):next;dirty=true;}];},
  useRef(value){const i=cursor++;return slots[i]??={current:value};},
  useEffect(run,deps){const i=cursor++,old=slots[i];if(!old||!equal(old.deps,deps)){slots[i]={deps,cleanup:old?.cleanup};effects.push(()=>{old?.cleanup?.();slots[i].cleanup=run();});}},
 };
 const transport=async(url,init={})=>{const r={url,method:init.method??'GET',body:init.body?JSON.parse(init.body):null};requests.push(r);const custom=await handler?.(r,init);if(custom)return custom;
  if(url==='/api/companies?mine=true')return Response.json({data:[]});
  if(url==='/api/onboarding'&&r.method==='GET')return Response.json({draft:{companyDraft:structuredClone(companyDraft)}});
  if(url==='/api/companies'&&r.method==='POST')return Response.json({data:{id:'own-company',slug:'own-test-company'}});
  if(r.method==='DELETE')return Response.json({completed:true});
  throw Error('Unexpected request '+url);
 };
 const imports={...libs,react,'react/jsx-runtime':require('react/jsx-runtime'),'next-intl':{useTranslations:translate},'@clerk/nextjs':{useUser:()=>({isLoaded:true,user:{id:'own-account'}})},
 '@/lib/setup-fetch':{fetchSetup:(url,init)=>fetchSetup(url,init,transport,timeoutMs)},
 '@/lib/use-form-router':{useFormRouter:()=>({replace:href=>navigation.push(href)})},
 '@/lib/compressImage':{safeObjectURL(){throw Error('No uploads');}},
 '@/lib/use-form-draft':{useFormDraft(options){draftOptions=options;react.useEffect(()=>{if(options.ready&&privateDraft&&!restored){restored=true;options.restore(privateDraft);}},[options.ready]);return{loaded:options.ready&&(!privateDraft||restored),status:'saved',complete:async()=>{},flush:async()=>{snapshots.push(structuredClone(draftOptions.value));return flush;}};}},
 };
 for(const s of syntax.statements){if(!ts.isImportDeclaration(s)||s.importClause?.isTypeOnly)continue;const n=s.moduleSpecifier.text;if(n.startsWith('@/components/')||n==='lucide-react'){imports[n]={__esModule:true,default:n.split('/').at(-1)};for(const b of s.importClause?.namedBindings?.elements??[])imports[n][b.propertyName?.text??b.name.text]=b.name.text==='focusResponsiblePerson'?()=>focus.push('responsible'):b.name.text;}}
 const mod={exports:{}};new Function('require','module','exports','window','document','requestAnimationFrame',compiled)(n=>{assert.ok(Object.hasOwn(imports,n),`Unknown import ${n}`);return imports[n];},mod,mod.exports,{location:{search}},{getElementById:id=>({scrollIntoView(){},focus(){focus.push(id);}})},run=>run());
 function render(){for(let n=0;n<30;n++){cursor=0;dirty=false;tree=mod.exports.default();const pending=effects;effects=[];pending.forEach(fn=>fn());if(!dirty)return;}assert.fail('Effects must settle');}
 async function settle(){for(let n=0;n<8;n++){await turn();if(dirty)render();}}
 render();await settle();
 return {requests,snapshots,navigation,focus,render,settle,tree:()=>tree,fields:()=>draftOptions.value,alerts:()=>nodes(tree).filter(n=>n.props?.role==='alert').map(text),
 async submit(){const form=nodes(tree).find(n=>n.type==='form');assert.ok(form,'editable form');await form.props.onSubmit({preventDefault(){}});await settle();},
 async retryLoad(){const b=nodes(tree).find(n=>n.type==='button'&&text(n)===translate()('notifications.retry'));assert.ok(b);b.props.onClick();await settle();},
 cleanup(){slots.forEach(s=>s.cleanup?.());}};
}

test('catalog map link only focuses the requested company after draft recovery and never enables or saves it',async()=>{
 const locationSettings={version:1,primary:{mapVisible:false,label:'Office'},additional:[]};
 for(const [search,focused] of [['?company_id=own&focus=map',true],['?company_id=own',false],['?company_id=other&focus=map',false]]){
  const company={id:'own',name:'Original',owner_user_id:'own-account',location_settings:locationSettings};
  const f=await fixture({search,privateDraft:{...original,locationSettings},handler:r=>r.url.startsWith('/api/companies?')
   ?Response.json({data:[company],permissionRole:'owner'}):Response.json({data:[]})});
  try{
   const editor=nodes(f.tree()).find(n=>n.type==='ProfileLocationsEditor');
   assert.equal(editor.props.primaryMapId,'company-primary-map');
   assert.deepEqual(f.focus,focused?[editor.props.primaryMapId]:[]);
   assert.deepEqual(editor.props.value,locationSettings);
   assert.equal(f.fields().name,original.name);
   assert.ok(f.requests.every(r=>r.method==='GET'));
   assert.equal(f.snapshots.length,0);
  }finally{f.cleanup();}
 }
});

test('company retry uses the previously persisted creation key after a lost response, and cleanup cannot undo success',async()=>{
 let creates=0;
 const f=await fixture({handler:r=>{if(r.url==='/api/companies'&&++creates===1)throw new TypeError('Failed to fetch');if(r.method==='DELETE')throw new TypeError('Failed to fetch');}});
 try{await f.submit();assert.ok(f.alerts().length);assert.equal(f.fields().description,original.description);assert.equal(f.navigation.length,0);await f.submit();const posts=f.requests.filter(r=>r.method==='POST');assert.equal(posts.length,2);assert.ok(posts[0].body.onboarding_request_key);assert.equal(posts[0].body.onboarding_request_key,posts[1].body.onboarding_request_key);assert.equal(f.snapshots[0].creationKey,posts[0].body.onboarding_request_key);assert.deepEqual(f.navigation,['/companies/own-test-company?welcome=1']);}finally{f.cleanup();}
});

test('reopening a private company draft retains its request key and content',async()=>{
 const key='10000000-0000-4000-8000-000000000007';const f=await fixture({privateDraft:{...original,creationKey:key}});
 try{await f.submit();assert.equal(f.requests.find(r=>r.method==='POST').body.onboarding_request_key,key);assert.equal(f.snapshots[0].description,original.description);}finally{f.cleanup();}
});

test('failed company read cannot show/save an empty replacement and supports reload',async()=>{
 let reads=0;const f=await fixture({handler:r=>r.url==='/api/companies?mine=true'&&++reads===1?Response.json({error:'Temporary failure'},{status:503}):null});
 try{assert.ok(f.alerts().length);assert.equal(nodes(f.tree()).some(n=>n.type==='form'),false);assert.equal(f.requests.some(r=>r.method==='POST'),false);await f.retryLoad();assert.equal(f.fields().name,original.name);await f.submit();assert.equal(f.navigation.length,1);}finally{f.cleanup();}
});

test('company creation waits for durable recovery, instead of risking duplicates after reload',async()=>{
 const f=await fixture({flush:false});try{await f.submit();assert.ok(f.alerts().length);assert.equal(f.requests.some(r=>r.method==='POST'),false);assert.equal(f.fields().name,original.name);}finally{f.cleanup();}
});

test('invalid company basics return to the editable field instead of a silently disabled finish button',async()=>{
 const f=await fixture({companyDraft:{...original,city:''}});try{await f.submit();assert.ok(f.alerts().length);assert.deepEqual(f.focus,['company-city']);assert.equal(f.requests.some(r=>r.method==='POST'),false);}finally{f.cleanup();}
});

test('a timed-out company save releases the form and retains the same retry key',async()=>{
 let first=true;const f=await fixture({timeoutMs:30,handler:(r,init)=>{if(r.method==='POST'&&first){first=false;return new Promise((_resolve,reject)=>init.signal.addEventListener('abort',()=>reject(init.signal.reason),{once:true}));}}});
 const keepAlive=setTimeout(()=>{},1000);try{await f.submit();assert.ok(f.alerts().length);assert.equal(nodes(f.tree()).find(n=>n.type==='fieldset').props.disabled,false);await f.submit();assert.equal(f.navigation.length,1);const p=f.requests.filter(r=>r.method==='POST');assert.equal(p[0].body.onboarding_request_key,p[1].body.onboarding_request_key);}finally{clearTimeout(keepAlive);f.cleanup();}
});

test('logo background is retained in restored private drafts and the real company save payload',async()=>{
 for(const choice of ['auto','light','dark','none']){
  const f=await fixture({privateDraft:{...original,logoBackground:choice}});
  try{await f.submit();assert.equal(f.fields().logoBackground,choice);assert.equal(f.snapshots[0].logoBackground,choice);assert.equal(f.requests.find(r=>r.method==='POST').body.logo_background,choice);}finally{f.cleanup();}
 }
 const old=await fixture();try{await old.submit();assert.equal(old.requests.find(r=>r.method==='POST').body.logo_background,'auto');}finally{old.cleanup();}
});

test("guided video editor blocks submission during upload and resumes the complete pair from a private draft", async () => {
  const portfolioVideos = [{project:"Blaue Stunde", role:"Licht", year:"2026", description:"Ein Test.\nBei Nacht.", credits:[{name:"Alex",href:"/profile/alex"}], coverTime:0.52, title:"Grade", after:"/api/media/own-account/" + "a".repeat(32) + ".webp", before:"/api/media/own-account/" + "b".repeat(32) + ".webp"}];
  const f = await fixture({privateDraft:{...original, step:2, portfolioVideos}});
  try {
    const editor = nodes(f.tree()).find(n => n.type === "CompanyVideoEditor");
    assert.equal(editor.props.scope, "company");
    assert.equal(editor.props.accountId, "own-account");
    assert.deepEqual(editor.props.value, portfolioVideos);
    editor.props.onBusyChange(true);
    await f.settle();
    await f.submit();
    assert.equal(f.snapshots.length, 0);
    editor.props.onBusyChange(false);
    editor.props.onInvalidChange(true);
    await f.settle();
    await f.submit();
    assert.equal(f.snapshots.length, 0);
    assert.equal(nodes(f.tree()).find(n => n.key === "continue").props.disabled,true);
    editor.props.onInvalidChange(false);
    await f.settle();
    const next = nodes(f.tree()).find(n => n.key === "continue");
    next.props.onClick({preventDefault() {}});
    await f.settle();
    await f.submit();
    assert.deepEqual(f.snapshots[0].portfolioVideos, portfolioVideos);
    assert.deepEqual(f.requests.find(r => r.method === "POST").body.portfolio_videos, portfolioVideos);
  } finally { f.cleanup(); }
});

const channel = "https://vimeo.com/example-studio";
const film = { url: "https://vimeo.com/12345/abc123", title: "Langfilm" };
const clip = { url: "https://www.youtube.com/watch?v=abcDEf0_1-2", title: "Trailer" };
const editor = f => {
  const found = nodes(f.tree()).filter(n => n.type === "ExternalReelEditor");
  assert.equal(found.length, 1, "the current step offers one external video editor");
  return found[0].props;
};
async function continueToSubmit(f) {
  const next = nodes(f.tree()).find(n => n.key === "continue");
  assert.equal(next.props.disabled, false);
  next.props.onClick({preventDefault() {}});
  await f.settle();
  await f.submit();
  return f.requests.find(r => r.method === "POST").body;
}

test("company setup blocks channel, incomplete and duplicate links, then saves titled videos separately from the social channel", async () => {
  const f = await fixture({privateDraft:{...original, step:2, socialLinks:{vimeo:channel}}});
  try {
    assert.deepEqual(editor(f).value, []);
    const player = {...film, url:"https://player.vimeo.com/video/12345?h=abc123&autoplay=0"};
    for (const rows of [[{...film, url:channel}], [{...film, url:""}], [film, player]]) {
      editor(f).onChange(rows);
      await f.settle();
      assert.deepEqual(editor(f).value, rows);
      assert.equal(nodes(f.tree()).find(n => n.key === "continue").props.disabled, true);
      await f.submit();
      assert.equal(f.snapshots.length, 0);
      assert.ok(f.requests.every(r => r.method === "GET"));
    }
    const rows = [player, {...clip, url:"https://youtu.be/abcDEf0_1-2"}, {url:"",title:""}];
    editor(f).onChange(rows);
    await f.settle();
    const body = await continueToSubmit(f);
    assert.deepEqual(f.snapshots[0].videoReels, rows);
    assert.equal(f.snapshots[0].reelsEdited, true);
    assert.deepEqual(body.social_links, {vimeo:channel});
    assert.deepEqual(body.video_reels, [film, clip]);
    assert.ok(!Object.hasOwn(body, "portfolio_videos"));
  } finally { f.cleanup(); }
});

test("onboarding and private company drafts preserve the chosen order, titles and explicit removal of all reels", async () => {
  for (const key of ["companyDraft", "privateDraft"]) {
    for (const videoReels of [[clip, film], []]) {
      const f = await fixture({[key]:{...original, step:2, videoReels, reelsEdited:true, socialLinks:{vimeo:channel, vimeo_showreel:film.url}}});
      try {
        assert.deepEqual(editor(f).value, videoReels);
        assert.equal(f.fields().reelsEdited, true);
        const body = await continueToSubmit(f);
        assert.deepEqual(body.video_reels, videoReels);
        assert.equal(body.social_links.vimeo, channel);
      } finally { f.cleanup(); }
    }
  }
});

test("unfinished company video links reopen in the editable step even when the draft recorded another step", async () => {
  const videoReels = [{...film, url:"https://vimeo.com/"}];
  for (const key of ["companyDraft", "privateDraft"]) {
    for (const step of [1, 3]) {
      const f = await fixture({[key]:{...original, step, videoReels, reelsEdited:true}});
      try {
        assert.equal(f.fields().step, 2);
        assert.deepEqual(editor(f).value, videoReels);
        await f.submit();
        assert.ok(f.requests.every(r => r.method === "GET"));
        editor(f).onChange([film]);
        await f.settle();
        assert.deepEqual((await continueToSubmit(f)).video_reels, [film]);
      } finally { f.cleanup(); }
    }
  }
});

test("a legacy company draft restores a playable Vimeo link without treating the social channel as a video", async () => {
  const f = await fixture({privateDraft:{...original, step:2, socialLinks:{vimeo:channel, vimeo_showreel:film.url}}});
  try {
    const legacy = [{...film, title:""}];
    assert.deepEqual(editor(f).value, legacy);
    const body = await continueToSubmit(f);
    assert.deepEqual(body.video_reels, legacy);
    assert.equal(body.social_links.vimeo, channel);
  } finally { f.cleanup(); }
});

test("company updates omit untouched reels, respect a newer saved list and persist explicit title edits or removals", async () => {
  const social_links = {vimeo:channel, vimeo_showreel:film.url};
  for (const [stored, displayed, edited] of [
    [undefined, [{...film, title:""}], undefined],
    [[], [], undefined],
    [[film, clip], [film, clip], undefined],
    [[film, clip], [film, clip], [{...clip, title:"Kinotrailer"}, film]],
    [[film, clip], [film, clip], []],
  ]) {
    const company = {id:"own", owner_user_id:"own-account", name:original.name, city:original.city, social_links, video_reels:stored};
    const f = await fixture({
      search:"?company_id=own",
      privateDraft:{...original, reelsEdited:false, videoReels:[{...film, title:"Stale title"}], socialLinks:social_links},
      handler: r => {
        if (r.url === "/api/companies?company_id=own") return Response.json({data:[company], permissionRole:"owner"});
        if (r.url === "/api/company-members?company_id=own") return Response.json({data:[]});
      },
    });
    try {
      assert.deepEqual(editor(f).value, displayed);
      assert.equal(f.fields().reelsEdited, false);
      if (edited !== undefined) {
        editor(f).onChange(edited);
        await f.settle();
        assert.deepEqual(editor(f).value, edited);
      }
      assert.ok(f.requests.every(r => r.method === "GET"));
      await f.submit();
      const body = f.requests.find(r => r.method === "POST").body;
      assert.equal(body.id, "own");
      assert.equal(body.social_links.vimeo, channel);
      assert.equal(Object.hasOwn(body, "video_reels"), edited !== undefined);
      assert.deepEqual(body.video_reels, edited);
      assert.ok(!Object.hasOwn(body, "portfolio_videos"));
    } finally { f.cleanup(); }
  }
});
