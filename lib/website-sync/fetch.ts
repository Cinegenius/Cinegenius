import 'server-only';
import {lookup} from 'node:dns/promises';
import {request} from 'node:https';
import {isIP} from 'node:net';
import {sameWebsite, websiteUrl} from './source';
export function publicAddress(address:string): boolean {
  if (isIP(address)===4) {
    const [a,b,c]=address.split('.').map(Number);
    return !(a===0||a===10||a===127||a>=224||(a===100&&b>=64&&b<=127)||(a===169&&b===254)||(a===172&&b>=16&&b<=31)||(a===192&&(b===168||b===0||(b===88&&c===99)))||(a===198&&(b===18||b===19||(b===51&&c===100)))||(a===203&&b===0&&c===113));
  }
  if (isIP(address)===6) {
    const s=new URL(`https://[${address}]/`).hostname.slice(1,-1).toLowerCase();const parts=s.split(':');return /^[23]/.test(s)&&parts[0]!=='2002'&&parts[0]!=='3fff'&&!(parts[0]==='2001'&&(parseInt(parts[1]||'0',16)<=0x1ff||parts[1]==='db8'));
  }
  return false;
}
export async function fetchWebsite(input:string, approvedWebsite:string, signal?:AbortSignal):Promise<{text:string;url:string}> {
  let url=websiteUrl(input);if(!url||!sameWebsite(url,approvedWebsite))throw new Error('source_url');
  for(let redirect=0;redirect<4;redirect++) {
    const u=new URL(url);if(isIP(u.hostname.replace(/^\[|\]$/g,'')))throw new Error('source_url');
    if(signal?.aborted)throw new Error('source_timeout');
    let timer:ReturnType<typeof setTimeout>|undefined;
    const addresses=await Promise.race([lookup(u.hostname,{all:true,verbatim:true}),new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(new Error('source_timeout')),5000);})]).finally(()=>clearTimeout(timer));
    if(signal?.aborted)throw new Error('source_timeout');
    if(!addresses.length||addresses.some(a=>!publicAddress(a.address)))throw new Error('source_url');
    const address=addresses.find(a=>a.family===4)||addresses[0];
    const result=await new Promise<{status:number;location?:string;text:string}>((resolve,reject)=>{
      // Pin the validated address in the actual TLS connection, retaining hostname certificate verification.
      const req=request(u,{method:'GET',agent:false,signal,headers:{'User-Agent':'CineGenius-School-Sync/1.0 (+https://www.cinegenius.co)','Accept':'text/html, application/ld+json, text/calendar, application/json','Accept-Encoding':'identity'},lookup:(_host,options,callback)=>{if(typeof options==='object'&&options.all) callback(null,[address]);else callback(null,address.address,address.family);}},res=>{
        const status=res.statusCode||0;if(status>=300&&status<400){res.resume();resolve({status,location:res.headers.location,text:''});return;}
        if(status!==200){res.resume();reject(new Error('source_unavailable'));return;}
        if(res.headers['content-encoding']&&res.headers['content-encoding']!=='identity'){res.destroy();reject(new Error('source_encoding'));return;}
        if(!/text\/html|application\/(?:ld\+)?json|text\/calendar|application\/ics|text\/plain/i.test(res.headers['content-type']||'')){res.destroy();reject(new Error('source_type'));return;}
        const chunks:Buffer[]=[];let size=0;res.on('data',(chunk:Buffer)=>{size+=chunk.length;if(size>2_000_000){res.destroy();reject(new Error('source_large'));}else chunks.push(chunk);});res.on('end',()=>resolve({status,text:Buffer.concat(chunks).toString('utf8')}));res.on('error',()=>reject(new Error('source_unavailable')));
      });req.setTimeout(10_000,()=>req.destroy(new Error('source_timeout')));req.on('error',()=>reject(new Error('source_unavailable')));req.end();
    });
    if(result.status===200)return{text:result.text,url};
    const next=websiteUrl(result.location,url);if(!next||!sameWebsite(next,approvedWebsite))throw new Error('source_url');url=next;
  }
  throw new Error('source_redirect');
}
