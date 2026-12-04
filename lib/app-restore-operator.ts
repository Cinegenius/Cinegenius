import type {RestoreScope} from './restore-deny-ledger.mjs';
export type RestoreOperatorConfig={projectRef:string;supabaseURL:string;managementToken:string;serviceKey:string;ledgerID:string;expectedFingerprints:Record<'database'|'team'|'restore',string>};
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
function fail():never{throw Error('restore_operator_unverified');}
/** Only metadata and the fixed scoped RPCs below. No arbitrary SQL/URL, no gate
 * mutation and no secret/provider error returned in an evidence record. */
export function createRestoreOperatorIO(config:RestoreOperatorConfig,fetcher:typeof fetch=fetch){
 config={...config,expectedFingerprints:{...config.expectedFingerprints}};
 if(!/^[a-z]{20}$/.test(config.projectRef)||config.supabaseURL!=='https://'+config.projectRef+'.supabase.co'||!config.managementToken||!config.serviceKey||!/^[a-f0-9-]{36}$/.test(config.ledgerID))fail();
 for(const key of ['database','team','restore'] as const)if(!/^[a-f0-9]{32}(?:[a-f0-9]{32})?$/.test(config.expectedFingerprints[key]??''))fail();
 async function request(url:string,init:RequestInit,limit=65536){
  const r=await fetcher(url,{...init,cache:'no-store',redirect:'error',signal:AbortSignal.timeout(12000)});
  if(r.url&&new URL(r.url).href!==new URL(url).href)fail();
  const reader=r.body?.getReader();if(!reader)fail();const parts:Uint8Array[]=[];let count=0;
  try{for(;;){const v=await reader.read();if(v.done)break;count+=v.value.length;if(count>limit){await reader.cancel();fail();}parts.push(v.value);}}finally{reader.releaseLock();}
  const bytes=Buffer.concat(parts);let body:unknown;try{body=JSON.parse(bytes.toString('utf8'));}catch{fail();}return {status:r.status,body,headers:r.headers};
 }
 async function query(sql:string){const r=await request('https://api.supabase.com/v1/projects/'+config.projectRef+'/database/query',{method:'POST',headers:{Authorization:'Bearer '+config.managementToken,'Content-Type':'application/json'},body:JSON.stringify({query:sql})});if(![200,201].includes(r.status)||!Array.isArray(r.body)||r.body.length!==1||!record(r.body[0])||Object.keys(r.body[0]).join(',')!=='v')fail();return r.body[0].v;}
 const literal=(s:string)=>"'"+s.replaceAll("'","''")+"'";
 async function pins(){const value=await query("select jsonb_build_object('database',account_erasure_private.fingerprint(),'team',account_erasure_private.team_fingerprint(),'restore',public.workspace_team_file_restore_fingerprint(),'closed',NOT EXISTS(SELECT 1 FROM pg_class WHERE relnamespace='cg_restore_closed'::regnamespace) AND NOT EXISTS(SELECT 1 FROM pg_proc WHERE pronamespace='cg_restore_closed'::regnamespace)) v");if(!record(value)||value.closed!==true||Object.keys(value).sort().join(',')!=='closed,database,restore,team'||['database','team','restore'].some(k=>value[k]!==config.expectedFingerprints[k as keyof typeof config.expectedFingerprints]))fail();}
 return {
  async assertMaintenance(){
   for(const origin of ['https://www.cinegenius.co','https://cinegenius.co']){const r=await request(origin+'/api/account',{method:'GET',headers:{'Cache-Control':'no-cache'}},8192);if(r.status!==503||r.headers.get('X-CineGenius-Restore-Maintenance')!=='v1'||!r.headers.get('Cache-Control')?.includes('no-store')||!record(r.body)||r.body.code!=='restore_maintenance')fail();}
   // Closing only a new web deployment is insufficient: old deployments/direct
   // Data API clients must also be unable to read the restored public schema.
   const cfg=await request('https://api.supabase.com/v1/projects/'+config.projectRef+'/postgrest',{headers:{Authorization:'Bearer '+config.managementToken}});if(cfg.status!==200||!record(cfg.body)||cfg.body.db_schema!=='cg_restore_closed')fail();
   const probe=await request(config.supabaseURL+'/rest/v1/workspace_teams?select=id&limit=0',{headers:{apikey:config.serviceKey,Authorization:'Bearer '+config.serviceKey,'Accept-Profile':'public'}},8192);if(probe.status!==406||!record(probe.body)||probe.body.code!=='PGRST106')fail();
   await pins();
  },
  page:(kind:'account'|'team'|'folder'|'file',cursor:string|null)=>{if(!['account','team','folder','file'].includes(kind)||(cursor!==null&&(typeof cursor!=='string'||cursor.length>128)))return Promise.reject(Error('restore_operator_unverified'));return query('select public.workspace_team_file_restore_page('+literal(kind)+','+(cursor===null?'null':literal(cursor))+') v');},
  quarantine:(scope:RestoreScope,subjectHash:string)=>{if(!record(scope)||!['account','team','folder','file'].includes(scope.kind)||typeof scope.id!=='string'||scope.id.length>128||!Object.keys(scope).every(k=>['kind','id','teamID'].includes(k))||!/^[a-f0-9]{64}$/.test(subjectHash))return Promise.reject(Error('restore_operator_unverified'));return query('select public.workspace_team_file_restore_quarantine('+literal(JSON.stringify(scope))+'::jsonb,'+literal(config.ledgerID)+'::uuid,'+literal(subjectHash)+') v');},
 };
}
