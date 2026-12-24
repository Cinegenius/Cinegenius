import * as publicNewsEditions from './public-news-editions.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import ts from 'typescript';
import * as logic from './company-news.ts';
import {canCompanyRole} from './company-roles.ts';
const require=createRequire(import.meta.url);
const companyId='10000000-0000-4000-8000-000000000001';
const publisherId='20000000-0000-4000-8000-000000000001';
const otherId='20000000-0000-4000-8000-000000000002';
const company={id:companyId,name:'Fixture company',slug:'fixture-company',published:true};
const publisher={id:publisherId,name:'Fixture publisher',slug:'fixture-publisher'};
const now=Date.parse('2026-12-11T12:00:00Z');
function row(patch={}){return{id:'entry',slug:'studio-opening',title:'Studio opening',summary:'Fixture',created_at:'2026-12-10T00:00:00Z',entry_type:'news',moderation_status:'approved',ends_at:null,image_url:null,image_gallery:[],organization:{...publisher,moderation_status:'approved',links:[{company_id:companyId,status:'accepted',company:{id:companyId,published:true}}]},...patch};}
function load(file,mocks){const mod={exports:{}};const code=ts.transpileModule(readFileSync(new URL(file,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;new Function('require','module','exports',code)(name=>{if(name==='react/jsx-runtime')return require(name);assert.ok(Object.hasOwn(mocks,name),'Unmocked import '+name);return mocks[name];},mod,mod.exports);return mod.exports;}
function fixture(options={}){
 const calls=[];let workspaceReads=0;
 const db={from(table){const chain={};const query=[];calls.push({table,query});for(const method of ['select','eq','or','order','limit','maybeSingle'])chain[method]=(...args)=>{query.push([method,...args]);return chain;};chain.then=(yes,no)=>Promise.resolve({data:options.data?.[table]??(table==='companies'?company:table==='organization_company_links'?[{organization_id:publisherId,company_id:companyId,status:'accepted'}]:[row()]),error:options.errorTable===table?{code:'fixture-unavailable'}:null}).then(yes,no);return chain;}};
 const api=load('./company-news-server.ts',{'@/lib/public-news-editions':publicNewsEditions,'@/lib/news-language-server':{selectedNewsLocale:async()=>'de'},'server-only':{},'@/lib/db':{db},'@/lib/company-access':{getCompanyAccess:async()=>options.access===null?null:{role:options.role||'owner'}},'@/lib/company-roles':{canCompanyRole},'@/lib/organization-data':{organizationWorkspace:async()=>{workspaceReads++;return{organizations:options.organizations??[publisher],entries:[]};}},'@/lib/news-gallery':{newsPreviewImage:()=>null},'@/lib/company-news':logic});
 return{...api,calls,workspaceReads:()=>workspaceReads};
}

test('company association never adds a publisher without independent organization write access',()=>{
 const links=[{company_id:companyId,organization_id:publisherId,status:'accepted'},{company_id:companyId,organization_id:otherId,status:'accepted'}];
 assert.deepEqual(logic.writableCompanyPublishers(companyId,[publisher],links),[publisher]);
 assert.deepEqual(logic.writableCompanyPublishers(companyId,[],links),[]);
});
test('pending, revoked and cross-company links cannot start a company editor',()=>{
 for(const status of ['pending','revoked','declined'])assert.deepEqual(logic.writableCompanyPublishers(companyId,[publisher],[{company_id:companyId,organization_id:publisherId,status}]),[]);
 assert.deepEqual(logic.writableCompanyPublishers(companyId,[publisher],[{company_id:otherId,organization_id:publisherId,status:'accepted'}]),[]);
});
test('multiple publishers require selection; invalid selection never silently changes the author',()=>{
 assert.equal(logic.selectedCompanyPublisher([publisher,{...publisher,id:otherId}]),null);
 assert.equal(logic.selectedCompanyPublisher([publisher],otherId),null);
 assert.equal(logic.selectedCompanyPublisher([publisher]),publisher);
});
test('explicit publisher setup carries the company and only an internal return destination',()=>{
 const url=new URL(logic.companyPublisherSetupHref(companyId),'https://fixture.invalid');
 assert.equal(url.pathname,'/organization-dashboard');assert.equal(url.searchParams.get('create'),'1');assert.equal(url.searchParams.get('company_id'),companyId);
 assert.equal(url.searchParams.get('returnTo'),logic.companyNewsHref(companyId));
});
test('ordinary company members and missing company access are denied before workspace reads',async()=>{
 for(const opts of [{role:'member'},{access:null}]){const f=fixture(opts);assert.equal(await f.companyNewsWorkspace(companyId,'fixture-user'),null);assert.equal(f.workspaceReads(),0);assert.equal(f.calls.length,0);}
});
test('owner, admin and editor retain existing edit rights while only managers may confirm links',async()=>{
 for(const role of ['owner','admin','editor']){const f=fixture({role});const result=await f.companyNewsWorkspace(companyId,'fixture-user');assert.deepEqual(result.publishers,[publisher]);assert.equal(result.canManageLinks,role!=='editor');}
});
test('no publisher/link/account mutations are made by company setup reads',async()=>{
 const f=fixture({organizations:[]});const result=await f.companyNewsWorkspace(companyId,'fixture-user');assert.deepEqual(result.publishers,[]);
 assert.ok(f.calls.every(call=>call.query.every(([method])=>['select','eq','maybeSingle'].includes(method))));
});
test('invalid company IDs and revoked writer access fail closed',async()=>{
 const invalid=fixture();assert.equal(await invalid.companyNewsWorkspace('foreign-url','fixture-user'),null);assert.equal(invalid.calls.length,0);
 const revoked=fixture({organizations:[]});assert.deepEqual((await revoked.companyNewsWorkspace(companyId,'fixture-user')).publishers,[]);
});
test('link/database failures never masquerade as an unlinked company eligible for automatic setup',async()=>{
 for(const errorTable of ['companies','organization_company_links']){const f=fixture({errorTable});await assert.rejects(()=>f.companyNewsWorkspace(companyId,'fixture-user'),/company_news_unavailable/);}
});
for(const status of ['draft','submitted','hidden','ended','rejected'])test('public company news excludes '+status+' entries',()=>{
 assert.deepEqual(logic.publicCompanyNewsRows([row({moderation_status:status})],companyId,now),[]);
});
test('public company news requires both approval and a current published company/link',()=>{
 for(const change of [org=>org.moderation_status='hidden',org=>org.links[0].status='revoked',org=>org.links[0].status='pending',org=>org.links[0].company.published=false,org=>org.links[0].company_id=otherId,org=>org.links[0].company.id=otherId]){
  const item=row();change(item.organization);assert.deepEqual(logic.publicCompanyNewsRows([item],companyId,now),[]);
 }
});
test('expired or malformed expiry and non-news rows do not enter the company news section',()=>{
 for(const ends_at of ['2026-12-10T00:00:00Z','invalid'])assert.deepEqual(logic.publicCompanyNewsRows([row({ends_at})],companyId,now),[]);
 assert.equal(logic.publicCompanyNewsRows([row({ends_at:'2026-12-12T00:00:00Z'})],companyId,now).length,1);
 assert.deepEqual(logic.publicCompanyNewsRows([row({entry_type:'workshop'})],companyId,now),[]);
});
test('public projection removes private parent fields and accepts normal nested relation shapes',()=>{
 const item=row();item.organization.owner_user_id='private-owner';item.organization.public_contact_email='private@example.invalid';
 const [result]=logic.publicCompanyNewsRows([item],companyId,now);assert.deepEqual(result.publisher,publisher);assert.ok(!JSON.stringify(result).includes('private'));
 item.organization=[item.organization];assert.equal(logic.publicCompanyNewsRows([item],companyId,now).length,1);
});
test('public read enforces joined approval, link, company and expiry filters before its bounded limit',async()=>{
 const f=fixture();const result=await f.publicCompanyNews(companyId);assert.equal(result.length,1);
 const q=f.calls[0];assert.equal(q.table,'organization_entries');
 for(const expected of [['eq','entry_type','news'],['eq','moderation_status','approved'],['eq','organization.moderation_status','approved'],['eq','organization.links.company_id',companyId],['eq','organization.links.status','accepted'],['eq','organization.links.company.published',true],['limit',6]])assert.ok(q.query.some(call=>JSON.stringify(call)===JSON.stringify(expected)),JSON.stringify(expected));
 assert.ok(q.query.find(call=>call[0]==='select')[1].includes('links:organization_company_links!inner'));
 assert.ok(q.query.find(call=>call[0]==='or')[1].startsWith('ends_at.is.null,ends_at.gte.'));
 assert.equal(result[0].image,null);assert.ok(!('image_gallery' in result[0]));
});
test('public query failures throw rather than exposing partial/fallback results',async()=>{
 const f=fixture({errorTable:'organization_entries'});await assert.rejects(()=>f.publicCompanyNews(companyId),/company_news_unavailable/);
});
test('article backlink contains only an approved linked public company and follows revocation',async()=>{
 const link={status:'accepted',company:{...company,owner_user_id:'private'},organization:{moderation_status:'approved'}};
 const f=fixture({data:{organization_company_links:link}});assert.deepEqual(await f.publicCompanyForPublisher(publisherId),{id:company.id,name:company.name,slug:company.slug});
 for(const patch of [{status:'revoked'},{company:{...company,published:false}},{organization:{moderation_status:'hidden'}}]){
  const denied=fixture({data:{organization_company_links:{...link,...patch}}});assert.equal(await denied.publicCompanyForPublisher(publisherId),null);
 }
});

class Navigation extends Error{constructor(kind,destination){super(kind);this.kind=kind;this.destination=destination;}}
function routeFixture(file,{context={company,organizations:[publisher],publishers:[publisher],canManageLinks:true},userId='fixture-user'}={}){
 const Editor=()=>null,Setup=()=>null;
 const page=load(file,{'@clerk/nextjs/server':{auth:async()=>({userId})},'next/navigation':{notFound:()=>{throw new Navigation('notFound');},redirect:path=>{throw new Navigation('redirect',path);}},'next-intl/server':{getTranslations:async()=>((key)=>key)},'@/components/companies/CompanyNewsSetup':{default:Setup},'@/components/organizations/OrganizationDashboardClient':{default:Editor},'@/lib/responsible-person-server':{accountResponsiblePerson:async()=>({})},'@/lib/organization-data':{organizationWorkspace:async()=>({organizations:[publisher],entries:[]})},'@/lib/company-news-server':{companyNewsWorkspace:async()=>context},'@/lib/company-news':logic}).default;
 return{page,Editor,Setup};
}
test('company route passes only the confirmed writable publisher and a fixed company context to the editor',async()=>{
 const f=routeFixture('../app/company-dashboard/news/page.tsx');const result=await f.page({searchParams:Promise.resolve({company_id:companyId})});const editor=result.props.children.find(child=>child&&child.type===f.Editor);
 assert.deepEqual(editor.props.initialWorkspace,{organizations:[publisher],entries:[]});assert.equal(editor.props.publishingContext.kind,'company');assert.equal(editor.props.publishingContext.organizationId,publisherId);
});
test('forged publisher selection renders setup instead of switching to another author',async()=>{
 const f=routeFixture('../app/company-dashboard/news/page.tsx');const result=await f.page({searchParams:Promise.resolve({company_id:companyId,organization_id:otherId})});assert.equal(result.type,f.Setup);
});
test('explicit organization setup validates company access and ignores malicious returnTo',async()=>{
 const f=routeFixture('../app/organization-dashboard/page.tsx');const result=await f.page({searchParams:Promise.resolve({company_id:companyId,create:'1',returnTo:'https://evil.invalid'})});
 assert.equal(result.props.organizationSetup.companyId,companyId);assert.equal(result.props.organizationSetup.name,company.name);assert.equal(result.props.organizationSetup.backHref,logic.companyNewsHref(companyId));
 const denied=routeFixture('../app/organization-dashboard/page.tsx',{context:null});await assert.rejects(()=>denied.page({searchParams:Promise.resolve({company_id:companyId,create:'1'})}),error=>error.kind==='notFound');
});
test('signed-out company news preserves only an encoded internal destination',async()=>{
 const f=routeFixture('../app/company-dashboard/news/page.tsx',{userId:null});await assert.rejects(()=>f.page({searchParams:Promise.resolve({company_id:companyId,organization_id:publisherId})}),error=>error.kind==='redirect'&&new URL(error.destination,'https://fixture.invalid').searchParams.get('redirect_url')===logic.companyNewsHref(companyId,publisherId));
});

test('a company with existing but unusable publishers still offers explicit new publisher setup',()=>{
 const React=require('react'),{renderToStaticMarkup}=require('react-dom/server');
 const Setup=load('../components/companies/CompanyNewsSetup.tsx',{
  react:React,
  'next/link':{default:({href,children,...props})=>React.createElement('a',{href,...props},children)},
  '@clerk/nextjs':{useUser:()=>({isLoaded:true,user:{id:'fixture-user'}})},
  'next-intl':{useTranslations:()=>key=>key},
  '@/components/organizations/OrganizationAccessPanel':{default:()=>null},
  '@/lib/company-news':logic,
 }).default;
 const html=renderToStaticMarkup(React.createElement(Setup,{accountId:'fixture-user',company,organizations:[publisher],publishers:[],canManageLinks:true,checked:false}));
 assert.match(html,/<select/,'existing publisher selection remains available');
 assert.match(html,/createPublisher<\/a>/,'explicit creation must also remain available');
 const match=html.match(/href="([^"]+)"[^>]*>createPublisher<\/a>/);assert.ok(match);
 assert.equal(match[1].replaceAll('&amp;','&'),logic.companyPublisherSetupHref(companyId));
});

test('company cards expose the selected news headline and summary, with no raw translation payload', async () => {
 const localized = row({edition_title:'Die Premiere',edition_summary:'Im Kino'});
 const f = fixture({data:{organization_entries:[localized]}});
 const [card] = await f.publicCompanyNews(companyId);
 assert.equal(card.title,'Die Premiere');
 assert.equal(card.summary,'Im Kino');
 assert.ok(!('language_editions' in card || 'edition_title' in card));
});
