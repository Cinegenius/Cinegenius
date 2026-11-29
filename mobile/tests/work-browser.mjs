// Browser checks of the packaged UI with an explicit synthetic native adapter.
// This does not run Android, Clerk, private account storage or a paid provider.
import assert from 'node:assert/strict';
import http from 'node:http';
import {readFile, mkdir, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const {chromium}=await import(process.env.CG_PLAYWRIGHT_MODULE ?? 'playwright');
const root=fileURLToPath(new URL('../www/',import.meta.url));
const output=process.env.CG_WORK_EVIDENCE ?? '/tmp/cinegenius-android-work-browser';await mkdir(output,{recursive:true});
const types={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.json':'application/json','.css':'text/css','.wasm':'application/wasm'};
const server=http.createServer(async(req,res)=>{try{const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname);const file=path.resolve(root,'.'+name);if(!file.startsWith(root))throw Error();const data=await readFile(file);res.writeHead(200,{'Content-Type':types[path.extname(file)]??'application/octet-stream'});res.end(data);}catch{res.writeHead(404);res.end();}});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const origin=`http://127.0.0.1:${server.address().port}`;
function pdfFixture(){
 const stream='BT /F1 16 Tf 40 740 Td (SYNTHETIC CALL SHEET) Tj 0 -24 Td (08:00 Start) Tj 0 -24 Td (Alex Example - Camera) Tj ET';
 const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`];
 let text='%PDF-1.4\n',offsets=[0];objects.forEach((o,i)=>{offsets.push(Buffer.byteLength(text));text+=`${i+1} 0 obj\n${o}\nendobj\n`;});const start=Buffer.byteLength(text);text+=`xref\n0 6\n0000000000 65535 f \n${offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${start}\n%%EOF`;return Buffer.from(text);
}
const bytes=pdfFixture(), fixture={base64:bytes.toString('base64'),sha256:createHash('sha256').update(bytes).digest('hex'),size:bytes.length};
const browser=await chromium.launch({headless:true});const errors=[];let checks=0;
async function pageFor(locale='de',width=393,height=852){
 const context=await browser.newContext({viewport:{width,height},locale});const page=await context.newPage();
 page.on('pageerror',error=>errors.push(String(error)));page.on('request',request=>{if(!request.url().startsWith(origin)&&!request.url().startsWith('blob:'))errors.push('Unexpected network origin: '+request.url());});
 await page.addInitScript(({locale,fixture})=>{
  const id='00000000-0000-4000-8000-000000000010';
  const makeState=()=>({schemaVersion:1,revision:0,projects:[]});
  window.mock={locale,account:'user_browserA',state:makeState(),docs:{},calls:[],failCreate:false,failSave:false,failBootstrap:false,holdAnalyze:false,held:null,destination:null};
  const clone=x=>JSON.parse(JSON.stringify(x));
  window.CineGeniusWork={postMessage(raw){const call=JSON.parse(raw),m=window.mock;m.calls.push(call.method);const reply=(value,error)=>window.CineGeniusWork.onmessage?.({data:JSON.stringify({id:call.id,...(error?{error}:{value:clone(value??{})})})});
   setTimeout(async()=>{try{
    if(call.method==='painted')return;
    if(call.method==='leave'){m.destination=call.args.destination??'back';return;}
    if(call.method==='bootstrap'){if(m.failBootstrap)return reply(null,'unavailable');return reply({account:m.account,locale:m.locale,state:m.state});}
    if(call.account!==m.account)return reply(null,'session_changed');
    const p=m.state.projects.find(p=>p.id===call.args.projectID);
    if(call.method==='preferences'){Object.assign(m.state,call.args);m.state.revision++;return reply(m.state);}
    if(call.method==='createProject'){if(m.failCreate)return reply(null,'storage_error');const project={id:crypto.randomUUID(),title:call.args.title,notes:'',archived:false,createdAt:1795940000000,updatedAt:1795940000000,documents:[]};m.state.projects.push(project);m.state.revision++;return reply({state:m.state,projectID:project.id});}
    if(call.method==='updateProject'){if(m.failSave)return reply(null,'storage_error');Object.assign(p,call.args);m.state.revision++;return reply(m.state);}
    if(call.method==='import'){
      window.workLock();await new Promise(r=>setTimeout(r,30));
      const metadata={id,title:'Synthetic call sheet.pdf',mime:'application/pdf',size:fixture.size,sha256:fixture.sha256,createdAt:1795940000000,analyzed:false};p.documents.push(metadata);m.docs[id]={metadata,base64:fixture.base64};m.state.revision++;
      window.workResume();setTimeout(()=>reply({state:m.state,documentID:id}),70);return;
    }
    if(call.method==='openDocument')return reply(m.docs[call.args.documentID]);
    if(call.method==='savePages'){m.docs[call.args.documentID].pages=call.args.pages;return reply(m.docs[call.args.documentID]);}
    if(call.method==='cancelAnalysis'){m.held=null;return reply({});}
    if(call.method==='analyze'){
      const doc=m.docs[call.args.documentID],evidence=[{page:1,quote:'08:00'}];
      const result={schemaVersion:1,documentID:doc.metadata.id,sourceSHA256:doc.metadata.sha256,days:[{id:'day1',dateLiteral:'29.11.2026',evidence,people:[{id:'person1',name:'Alex Example',department:'Camera',evidence:[{page:1,quote:'Alex Example'}]}],times:[{id:'time1',kind:'shootingStart',literal:'08:00',audience:{kind:'general',personIDs:[],departments:[],evidence},evidence}],locations:[],notes:[],contacts:[]}]};
      const complete=()=>{doc.analysis=result;p.documents[0].analyzed=true;m.state.revision++;reply({state:m.state,document:doc});};
      if(m.holdAnalyze){m.held=complete;m.lateReply=()=>reply({state:m.state,document:{...doc,analysis:{...result,days:[{...result.days[0],times:[{...result.days[0].times[0],literal:'STALE RESULT'}]}]}}});return;}complete();return;
    }
    reply(null,'invalid_request');
   }catch(e){reply(null,'unavailable');}},5);
  }};
 },{locale,fixture});
 await page.goto(origin+'/work/index.html');await page.waitForFunction(()=>document.querySelector('#lock').hidden);return {page,context};
}
async function create(page,title='Synthetic production'){
 await page.getByRole('button',{name:'Neues Projekt',exact:true}).last().click();await page.getByRole('textbox',{name:'Projektname'}).fill(title);await page.locator('#dialog-actions .primary').click();await page.getByRole('heading',{name:title,exact:true}).waitFor();
}
try{
 let {page,context}=await pageFor();await page.screenshot({path:path.join(output,'work-home-dark.png')});
 await create(page,'Test <img src=x onerror=alert(1)>');assert.equal(await page.locator('main img').count(),0);checks++;
 await page.getByRole('textbox',{name:'Notizen',exact:true}).fill('A saved synthetic note');await page.waitForFunction(()=>window.mock.state.projects[0]?.notes==='A saved synthetic note');checks++;
 await page.evaluate(()=>{window.workLock();window.workResume();});await page.waitForFunction(()=>document.querySelector('#lock').hidden);assert.equal(await page.locator('#project-notes').inputValue(),'A saved synthetic note');checks++;
 await page.screenshot({path:path.join(output,'work-project-dark.png')});
 await page.getByRole('button',{name:'Datei importieren',exact:true}).click();await page.locator('canvas').waitFor();await page.waitForFunction(()=>document.querySelector('canvas')?.height>0);assert.equal(await page.evaluate(()=>window.mock.calls.filter(x=>x==='analyze').length),0);checks++;
 await page.screenshot({path:path.join(output,'work-pdf.png')});
 await page.getByRole('button',{name:'Dispo analysieren',exact:true}).click();await page.locator('#dialog-actions .primary').click();await page.locator('strong').filter({hasText:'08:00'}).waitFor();assert.equal(await page.evaluate(()=>window.mock.calls.filter(x=>x==='analyze').length),1);checks++;
 const extracted=await page.evaluate(()=>Object.values(window.mock.docs)[0].pages);assert.ok(extracted[0].text.includes('Alex Example'));await writeFile(path.join(output,'synthetic-extraction.json'),JSON.stringify(extracted,null,2));
 await page.getByRole('combobox',{name:'Person suchen'}).selectOption('person1');assert.equal(await page.locator('strong').filter({hasText:'08:00'}).count(),1);checks++;
 await page.screenshot({path:path.join(output,'work-analysis.png')});
 await page.evaluate(()=>window.mock.holdAnalyze=true);
 await page.getByRole('button',{name:'Dispo analysieren',exact:true}).click();await page.locator('#dialog-actions .primary').click();await page.waitForFunction(()=>window.mock.held);
 await page.locator('.analysis-bar button').click();await page.evaluate(()=>window.mock.lateReply());assert.equal(await page.getByText('STALE RESULT',{exact:true}).count(),0);checks++;
 await page.getByRole('button',{name:'Dispo analysieren',exact:true}).click();await page.locator('#dialog-actions .primary').click();await page.waitForFunction(()=>window.mock.held);
 const attempts=await page.evaluate(()=>window.mock.calls.filter(x=>x==='analyze').length);
 await page.evaluate(()=>{window.workLock();window.workResume();});await page.waitForFunction(()=>document.querySelector('#lock').hidden);await page.locator('strong').filter({hasText:'08:00'}).waitFor();await page.evaluate(()=>window.mock.lateReply());
 assert.equal(await page.getByText('STALE RESULT',{exact:true}).count(),0);assert.equal(await page.evaluate(()=>window.mock.calls.filter(x=>x==='analyze').length),attempts);checks++;
 await page.locator('#notice .icon').click();
 await page.evaluate(()=>window.workBack());await page.locator('#project-notes').waitFor();
 await page.getByRole('button',{name:'Projekt archivieren',exact:true}).click();await page.locator('#dialog-actions .primary').click();await page.getByRole('button',{name:'Projekt wiederherstellen',exact:true}).waitFor();await page.getByRole('button',{name:'Projekt wiederherstellen',exact:true}).click();await page.getByRole('button',{name:'Datei importieren',exact:true}).waitFor();checks++;
 await page.evaluate(()=>window.mock.failSave=true);await page.locator('#project-notes').fill('Unsaved draft survives a failed save');await page.waitForFunction(()=>!document.querySelector('#notice').hidden);await page.locator('#back').click();await page.locator('#dialog[open]').waitFor();await page.locator('#dialog-actions button').first().click();assert.equal(await page.locator('#project-notes').inputValue(),'Unsaved draft survives a failed save');checks++;
 await page.evaluate(()=>{window.mock.failSave=false;window.workLock();window.workResume();});await page.waitForFunction(()=>document.querySelector('#lock').hidden);assert.equal(await page.locator('#project-notes').inputValue(),'Unsaved draft survives a failed save');checks++;
 await page.getByRole('button',{name:'Speichern',exact:true}).click();await page.waitForFunction(()=>window.mock.state.projects[0].notes.includes('Unsaved draft'));
 await page.evaluate(()=>{window.workLock();window.mock.account='user_browserB';window.mock.state={schemaVersion:1,revision:0,projects:[]};window.workResume();});await page.waitForFunction(()=>document.querySelector('#lock').hidden);assert.ok(!(await page.locator('#content').innerText()).includes('Synthetic'));assert.equal(await page.locator('#project-notes').count(),0);checks++;
 await page.evaluate(()=>{window.workLock();window.mock.failBootstrap=true;window.workResume();});await page.getByRole('button',{name:'Erneut versuchen',exact:true}).waitFor();assert.equal(await page.locator('#lock').isVisible(),true);await page.evaluate(()=>window.mock.failBootstrap=false);await page.locator('#lock-actions .primary').click();await page.waitForFunction(()=>document.querySelector('#lock').hidden);checks++;
 await page.evaluate(()=>window.mock.failCreate=true);
 await page.getByRole('button',{name:'Neues Projekt',exact:true}).last().click();await page.getByRole('textbox',{name:'Projektname'}).fill('Creation survives error');await page.locator('#dialog-actions .primary').click();await page.locator('#dialog [role=alert]').waitFor();assert.equal(await page.getByRole('textbox',{name:'Projektname'}).inputValue(),'Creation survives error');
 await page.evaluate(()=>window.mock.failCreate=false);await page.locator('#dialog-actions .primary').click();await page.getByRole('heading',{name:'Creation survives error',exact:true}).waitFor();checks++;
 await context.close();
 const locales=['de','en','es','it','cs','hu','nl','nl-BE','sv','fr','pl','pt-PT','zh-Hans','ja','ko','ru','uk'];
 for(const locale of locales){
  ({page,context}=await pageFor(locale,320,640));
  for(const theme of ['dark','light']){
   await page.evaluate(theme=>document.documentElement.dataset.theme=theme,theme);
   const geometry=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,targets:[...document.querySelectorAll('button')].filter(n=>n.getClientRects().length).map(n=>n.getBoundingClientRect().height)}));
   assert.ok(geometry.scroll<=geometry.width,locale+' overflow');assert.ok(geometry.targets.every(h=>h>=44),locale+' touch targets');checks++;
  }
  await page.locator('main .section-head button').first().click();await page.setViewportSize({width:320,height:280});await page.locator('#dialog-actions .primary').scrollIntoViewIfNeeded();
  const bounds=await page.locator('#dialog-actions .primary').boundingBox();assert.ok(bounds.y>=0&&bounds.y+bounds.height<=280,locale+' keyboard dialog');checks++;
  if(locale==='de'){await page.screenshot({path:path.join(output,'work-short-dialog.png')});}
  await context.close();
 }
 assert.deepEqual(errors,[]);await writeFile(path.join(output,'receipt.json'),JSON.stringify({checks,syntheticNativeAdapter:true,androidRuntime:false,providerCalls:0,errors},null,2));console.log(JSON.stringify({checks,output}));
}catch(error){for(const context of browser.contexts())for(const page of context.pages()){await page.screenshot({path:path.join(output,'failure.png')}).catch(()=>{});await writeFile(path.join(output,'failure.json'),JSON.stringify({error:String(error),page:await page.locator('body').innerText(),calls:await page.evaluate(()=>window.mock?.calls),errors},null,2));}throw error;}finally{await browser.close();server.close();}
