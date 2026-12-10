import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {generate,isoTime,loadBundle,semanticSHA,sha} from './operator.mjs';

test('only timezone-aware ISO dates are accepted; RFC comments cannot terminate a dollar-quoted body',()=>{
 const rfc='Thu, 10 Dec 2026 12:48:58 GMT ($cg$)';
 assert.ok(Number.isFinite(Date.parse(rfc)));
 for(const value of [rfc,'2026-12-10T12:48:58','2026-12-10T12:48:58Z ($cg$)','2026-13-10T12:48:58Z',null,123])assert.throws(()=>isoTime(value),/timestamp|timezone-aware/);
 for(const value of ['2026-12-10T12:48:58Z','2026-12-10T12:48:58.123Z','2026-12-10T13:48:58.123456+01:00'])assert.equal(isoTime(value),Date.parse(value));
});

test('final timestamp guard rejects comments in all four inputs and preserves both proven SQL pairs byte-for-byte',()=>{
 const directory=process.env.CG_OPERATOR_VERIFIED_OUTPUT,bundle=loadBundle(process.env.CG_OPERATOR_BUNDLE);
 const migration=readFileSync('supabase/migrations/20261210142248_workspace_project_collaboration_context.sql','utf8');
 for(const suffix of ['','registry']){
  const path=resolve(directory,suffix),baselineRaw=readFileSync(resolve(path,'baseline.synthetic.json'),'utf8'),reviewRaw=readFileSync(resolve(path,'review.synthetic.json'),'utf8');
  const review=JSON.parse(reviewRaw),baseline=JSON.parse(baselineRaw),now=Date.parse(review.reviewedAt);
  const output=generate({baselineRaw,reviewRaw,reviewSHA256:sha(reviewRaw),bundle,migration,now});
  for(const mode of ['rehearsal','apply'])assert.equal(output[mode],readFileSync(resolve(path,mode+'.sql'),'utf8'));
  for(const field of ['capturedAt','reviewedAt','expiresAt','valid_until']){
   const b=structuredClone(baseline),r=structuredClone(review);
   const old=field==='capturedAt'?b[field]:field==='valid_until'?b.controls.activeRuntime[0][field]:r[field];
   const malicious=new Date(old).toUTCString()+' ($cg$)';assert.ok(Number.isFinite(Date.parse(malicious)));
   if(field==='capturedAt')b[field]=malicious;else if(field==='valid_until')b.controls.activeRuntime[0][field]=malicious;else r[field]=malicious;
   const raw=JSON.stringify(b);r.baselineSHA256=sha(raw);r.baselineCatalogStableJSONSHA256=semanticSHA(b.catalog);const reviewed=JSON.stringify(r);
   assert.throws(()=>generate({baselineRaw:raw,reviewRaw:reviewed,reviewSHA256:sha(reviewed),bundle,migration,now}),/timezone-aware ISO/);
  }
 }
});
