import test from 'node:test';
import assert from 'node:assert/strict';
import { jobExpiry, jobExpiryError, jobHasExpired } from './job-expiry.ts';
const deadline=(date,timeZone='Europe/Berlin')=>({job_expiry:{date,timeZone}});
for(const [date,zone,before,after] of [
 ['2026-12-19','Europe/Berlin','2026-12-19T22:59:59.999Z','2026-12-19T23:00:00Z'],
 ['2026-03-29','Europe/Berlin','2026-03-29T21:59:59.999Z','2026-03-29T22:00:00Z'],
 ['2026-10-25','Europe/Berlin','2026-10-25T22:59:59.999Z','2026-10-25T23:00:00Z'],
 ['2026-12-19','America/Los_Angeles','2026-12-20T07:59:59.999Z','2026-12-20T08:00:00Z'],
 ['2026-12-19','Pacific/Kiritimati','2026-12-19T09:59:59.999Z','2026-12-19T10:00:00Z'],
 ['2026-12-19','Asia/Kathmandu','2026-12-19T18:14:59.999Z','2026-12-19T18:15:00Z'],
 ['2026-12-19','UTC','2026-12-19T23:59:59.999Z','2026-12-20T00:00:00Z'],
])test(`${date} ${zone}: inclusive end of day, independent of viewer zone`,()=>{
 assert.equal(jobHasExpired(deadline(date,zone),new Date(before)),false);
 assert.equal(jobHasExpired(deadline(date,zone),new Date(after)),true);
});
for(const bad of [null,[],{}, {date:'2026-02-30',timeZone:'UTC'}, {date:'2026-2-3',timeZone:'UTC'}, {date:'2026-12-19',timeZone:'+01:00'}, {date:'2026-12-19',timeZone:'Invalid/Zone'}, {date:'2026-12-19',timeZone:'UTC',published:true}, {date:'infinity',timeZone:'UTC'}, {date:'9999-12-31',timeZone:'UTC'}])test(`invalid explicit expiry fails closed: ${JSON.stringify(bad)}`,()=>{
 assert.equal(jobExpiry(bad),null);assert.equal(jobHasExpired({job_expiry:bad}),true);
});
test('private/legacy absence is distinct from publication requirement and never derives from shoot dates',()=>{
 for(const metadata of [null,{}, {job:{startDate:'2020-01-01',endDate:'2020-01-02'}}])assert.equal(jobHasExpired(metadata),false);
 assert.equal(jobExpiryError(undefined,false),null);assert.equal(jobExpiryError(undefined,true),'required');
 const now=new Date('2026-12-19T12:00:00Z');assert.equal(jobExpiryError(deadline('2026-12-18').job_expiry,true,now),'past');assert.equal(jobExpiryError(deadline('2026-12-19').job_expiry,true,now),null);
});
