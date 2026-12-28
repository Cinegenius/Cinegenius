import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import ts from "typescript";
import * as external from "./external-jobs.ts";

const compiled=ts.transpileModule(readFileSync(new URL("./external-job-feed.ts",import.meta.url),"utf8"),{
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022},
}).outputText;
const rows=Array.from({length:252},(_,i)=>({
  id:String(i),title:"Costumes",city:"Stockholm",country:"SE",employer:"Studio",pay:"paid",
  source_url:"https://source.example/"+i, apply_url:"https://studio.example/"+i,deadline:"2035-02-02",
}));
function fixture({enabled=true,records=rows,failAt=-1}={}) {
  const reads=[];
  const db={from(table) {
    const read={table,sort:[]};
    reads.push(read);
    return {
      select(fields){read.fields=fields;return this;},
      order(key){read.sort.push(key);return this;},
      eq(key,id){read.eq=[key,id];return this;},
      async range(start,end){
        read.range=[start,end];
        if (start===failAt) return {error:{message:"sensitive failure"}};
        return {data:records.filter(row=>!read.eq || row[read.eq[0]]===read.eq[1]).slice(start,end+1)};
      }
    };
  }};
  const deps={"server-only":{},"@/lib/external-jobs":external,"@/lib/db":{db}};
  const exports={},errors=[];
  new Function("require","exports","process","console",compiled)(
    name=>deps[name],exports,{env:{EXTERNAL_JOB_NOTICES_ENABLED:enabled?"1":undefined}},{error:v=>errors.push(v)});
  return {...exports,reads,errors};
}
test("disabled external feed performs no database reads",async()=>{
  const f=fixture({enabled:false});
  assert.deepEqual(await f.externalFeed("home"),[]);
  assert.deepEqual(await f.externalFeed("jobs"),[]);
  assert.equal(f.reads.length,0);
});
test("home preview, paged directory and individual details only read the approved public fields",async()=>{
  const f=fixture();
  assert.deepEqual(await f.externalFeed("home"),rows.slice(0,5));
  assert.deepEqual(await f.externalFeed("jobs"),rows);
  assert.deepEqual(await f.noticePage(0,1,"241"),[rows[241]]);
  assert.deepEqual(f.reads.map(r=>r.range),[[0,4],[0,249],[250,499],[0,0]]);
  assert.deepEqual(f.reads.at(-1).eq,["id","241"]);
  for(const r of f.reads) {
    assert.equal(r.table,"external_job_notices");
    assert.equal(r.fields,"id,title,employer,city,country,pay,source_url,apply_url,deadline");
    assert.deepEqual(r.sort,["deadline","id"]);
  }
});
test("unsafe application or source links are excluded from both surfaces",async()=>{
  const f=fixture({records:[{...rows[0],apply_url:"javascript:void(0)"},{...rows[1],source_url:"https://crew-united.com/1"},rows[2]]});
  for(const surface of ["home","jobs"]) assert.deepEqual(await f.externalFeed(surface),[rows[2]]);
});
test("failed supplemental reads do not expose partial results or private errors",async()=>{
  for(const [surface,failAt] of [["home",0],["jobs",250]]) {
    const f=fixture({failAt});
    assert.deepEqual(await f.externalFeed(surface),[]);
    assert.deepEqual(f.errors,["[external-jobs] Public notices unavailable"]);
  }
});
