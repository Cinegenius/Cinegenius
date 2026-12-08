import 'server-only';
import {clerkClient} from '@clerk/nextjs/server';
import {db} from './db';

/** Request-local lookup of already-authorized actors; no addresses or activity data. */
export async function workNames(ids:(string|null)[]) {
 const unique=[...new Set(ids.filter((id):id is string=>Boolean(id)&&id!=='deleted-account'))];
 const names=new Map<string,string>();let unavailable=false;
 if(!unique.length)return {names,unavailable};
 for(let offset=0;offset<unique.length;offset+=100){
  const batch=unique.slice(offset,offset+100);
  const rows=await Promise.all([db.from('service_profiles').select('user_id,display_name').in('user_id',batch),db.from('profiles').select('user_id,display_name').in('user_id',batch)]);
  for(const {data,error}of rows){if(error)unavailable=true;for(const row of data??[])if(row.display_name&&!names.has(row.user_id))names.set(row.user_id,row.display_name);}
  const missing=batch.filter(id=>!names.has(id)&&id.startsWith('user_'));
  if(missing.length)try{
   const {data}=await(await clerkClient()).users.getUserList({userId:missing,limit:100});
   for(const user of data){const name=[user.firstName,user.lastName].filter(Boolean).join(' ').trim();if(name)names.set(user.id,name);}
  }catch{unavailable=true;}
 }
 return {names,unavailable};
}
