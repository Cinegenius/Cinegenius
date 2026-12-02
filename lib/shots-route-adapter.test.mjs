import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';

test('Next route context cannot accidentally select the private archive for the public feed',async()=>{
 const calls=[],mocks={shotsFeedRoute:async(...args)=>{calls.push(args);return new Response(null,{status:204})},shotsPublishRoute:async()=>new Response()};
 function route(path){const m={exports:{}};const code=ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;new Function('require','module','exports',code)(id=>{assert.equal(id,'@/lib/shots-server');return mocks},m,m.exports);return m.exports}
 const context={params:Promise.resolve({})},request=new Request('https://cinegenius.co/api/shots?audience=community');
 assert.equal((await route('app/api/shots/route.ts').GET(request,context)).status,204);
 assert.deepEqual(calls[0],[request]);
 assert.equal((await route('app/api/shots/archive/route.ts').GET(request,context)).status,204);
 assert.deepEqual(calls[1],[request,true]);
});
