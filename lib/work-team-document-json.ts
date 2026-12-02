/** Bounded UTF-8 JSON with no duplicate (including escaped-equivalent) keys. */
export function parseTeamDocumentJSON(bytes:Buffer):unknown {
 const fail=():never=>{throw new Error('invalid');};
 if(!bytes.length||bytes.length>25*1024*1024)fail();
 const source=new TextDecoder('utf-8',{fatal:true}).decode(bytes);
 let offset=0,nodes=0;
 const whitespace=()=>{while(offset<source.length&&/[\t\n\r ]/.test(source[offset]))offset++;};
 const string=():string=>{
  if(source[offset]!=='"')fail();const start=offset++;
  while(offset<source.length){const c=source[offset++];if(c==='"'){const result=JSON.parse(source.slice(start,offset)) as string;if(/[\uD800-\uDFFF]/u.test(result))fail();return result;}if(c==='\\'){if(offset>=source.length)fail();offset++;}else if(c.charCodeAt(0)<32)fail();}
  return fail();
 };
 const number=/-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?/y;
 const value=(depth:number):void=>{
  if(depth>32||++nodes>500_000)fail();whitespace();const c=source[offset];
  if(c==='{'){
   offset++;whitespace();const keys=new Set<string>();if(source[offset]==='}'){offset++;return;}
   for(;;){whitespace();const key=string();if(keys.has(key)||keys.size>=128)fail();keys.add(key);whitespace();if(source[offset++]!==':')fail();value(depth+1);whitespace();const end=source[offset++];if(end==='}')return;if(end!==',')fail();}
  }
  if(c==='['){offset++;whitespace();if(source[offset]===']'){offset++;return;}for(;;){value(depth+1);whitespace();const end=source[offset++];if(end===']')return;if(end!==',')fail();}}
  if(c==='"'){string();return;}
  for(const literal of ['true','false','null'])if(source.startsWith(literal,offset)){offset+=literal.length;return;}
  number.lastIndex=offset;const match=number.exec(source);if(!match||!Number.isFinite(Number(match[0])))fail();offset=number.lastIndex;
 };
 value(0);whitespace();if(offset!==source.length)fail();return JSON.parse(source);
}
