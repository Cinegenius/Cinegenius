import 'server-only';
import {db} from '@/lib/db';

const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
class TeamMediaWriteUnavailable extends Error {constructor(){super('team_media_write_unavailable');}}
function unavailable():never{throw new TeamMediaWriteUnavailable();}

/** One shared-writer admission, including writes initiated outside the Team UI. */
export async function withTeamFileMediaWrite<T>(path:string,sha256:string,mime:string,write:()=>Promise<T>):Promise<T>{
  const begin=await db.rpc('workspace_team_file_media_write_begin',{p_path:path,p_sha256:sha256,p_mime:mime});
  if(!begin||begin.error||!begin.data||typeof begin.data!=='object'||Array.isArray(begin.data))unavailable();
  const value=begin.data as Record<string,unknown>;
  if(value.team===false){
    if(Object.keys(value).length!==1)unavailable();
    return write();
  }
  if(value.team!==true||Object.keys(value).sort().join(',')!=='attemptId,path,team,uploadId'
    ||typeof value.attemptId!=='string'||!UUID.test(value.attemptId)
    ||typeof value.uploadId!=='string'||!UUID.test(value.uploadId)||value.path!==path
    ||!/^[A-Za-z0-9_-]{1,128}\/[a-f0-9]{32}\.(?:jpg|png|webp)$/.test(path)
    ||!/^[a-f0-9]{64}$/.test(sha256)||!['image/jpeg','image/png','image/webp'].includes(mime))unavailable();
  const attempt=value.attemptId;
  const finish=async(state:'stored'|'unknown')=>{
    const result=await db.rpc('workspace_team_file_media_write_end',{p_attempt:attempt,p_state:state});
    if(!result||result.error||!result.data||typeof result.data!=='object'
      ||Array.isArray(result.data)||(result.data as {recorded?:unknown}).recorded!==true)unavailable();
  };
  let result:T;
  try{result=await write();}
  catch(cause){
    // A rejected transfer can still be in progress remotely. Its durable attempt
    // stays unresolved; neither session nor timer expiry proves cancellation.
    await finish('unknown').catch(()=>{});
    throw cause;
  }
  try{await finish('stored');}
  catch{
    await finish('unknown').catch(()=>{});
    unavailable();
  }
  return result;
}
