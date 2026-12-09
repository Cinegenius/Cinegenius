import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {workspaceReadManifest,workspaceCheckSource,workspaceMakeManifest} from './workspace-browser-document.ts';
const root=new URL('./fixtures/team-documents/native37-working-map/',import.meta.url);
const pins=JSON.parse(readFileSync(new URL('manifest.safe.json',root))).payloads;
const observations=JSON.parse(readFileSync(new URL('result.safe.json',root))).rows;
for(const o of observations)test('actual native37 Working source reader/server binding agrees: '+o.case,async()=>{
 const manifest=readFileSync(new URL(o.manifestPath,root)),bytes=readFileSync(new URL(o.sourcePath,root));
 for(const path of [o.manifestPath,o.sourcePath]){const bytes=readFileSync(new URL(path,root)),pin=pins.find(v=>v.path===path);assert.equal(bytes.length,pin.size);assert.equal(createHash('sha256').update(bytes).digest('hex'),pin.sha256);}
 const check=async()=>workspaceCheckSource(workspaceReadManifest(manifest),bytes);
 // Native manifest decoding alone accepts all21. Compare the COMPLETE source
 // binding, not a claim that its generic manifest decoder rejects these files.
 assert.equal(o.manifestDecodeAccepted,true);
 if(o.nativeReaderAccepted){await check();assert.deepEqual((await workspaceMakeManifest(bytes)).manifest,JSON.parse(manifest));}
 else await assert.rejects(check);
});
