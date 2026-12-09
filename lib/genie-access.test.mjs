import test from 'node:test';
import assert from 'node:assert/strict';
import {isGenieBetaAccount,hasPersonalGenieAccess} from './genie-access.ts';
import {unifiedSearchAccess} from './unified-search-access.ts';
import {isConfiguredAdmin} from './admin-policy.ts';

const owner='user_OwnerFixture',a='user_BetaA',b='user_BetaB',stranger='user_OtherFixture';
const beta=` ${a}, ${b} `;

test('two exact configured accounts gain product access without admin or owner replacement',()=>{
 for(const id of [a,b]){
  assert.equal(isGenieBetaAccount(id,beta),true);
  assert.equal(hasPersonalGenieAccess(id,owner,beta),true);
  assert.equal(unifiedSearchAccess(id,owner,beta).canInterpret,true);
  assert.equal(unifiedSearchAccess(id,owner,beta).canReadResults,true);
  assert.equal(isConfiguredAdmin(id,owner),false);
 }
 assert.equal(hasPersonalGenieAccess(owner,` ${owner} `,beta),true);
 assert.equal(isConfiguredAdmin(owner,owner),true);
 // Quality ownership has never itself granted Smart/admin permissions.
 assert.equal(unifiedSearchAccess(owner,undefined,beta).canReadResults,false);
 for(const id of [null,stranger,a+'1','USER_BetaA','BetaA',' '+a,a+'\n']){
  assert.equal(isGenieBetaAccount(id,beta),false);
  assert.equal(hasPersonalGenieAccess(id,owner,beta),false);
  assert.equal(unifiedSearchAccess(id,owner,beta).canReadResults,false);
 }
});

test('invalid/missing beta configuration closes the whole beta grant but preserves the owner/admin',()=>{
 for(const ids of [undefined,'',' ',a+',',','+a,a+',,'+b,a+',*',a+',Mathias',a+',user_bad-id',a+';'+b,JSON.stringify([a,b]),a+'\n'+b,Array(65).fill(a).join(','),' '.repeat(8193)+a]){
  assert.equal(isGenieBetaAccount(a,ids),false,String(ids).slice(0,60));
  assert.equal(hasPersonalGenieAccess(owner,owner,ids),true);
  assert.equal(unifiedSearchAccess(owner,owner,ids).canInterpret,true);
 }
 assert.equal(isGenieBetaAccount(a,`${a},${a},${b}`),true);
});

test('capabilities are recomputed from current server configuration with no membership cache',()=>{
 assert.equal(hasPersonalGenieAccess(a,owner,beta),true);
 assert.equal(hasPersonalGenieAccess(a,owner,b),false);
 assert.equal(unifiedSearchAccess(a,owner,b).canReadResults,false);
 assert.equal(hasPersonalGenieAccess(b,owner,b),true);
});

test('an exact Smart-only grant enables search without granting admin or personal Genie quality',()=>{
 const smart='user_SmartOnly';
 assert.deepEqual(unifiedSearchAccess(smart,owner,beta,smart),{canReadResults:true,canInterpret:true,tier:'development'});
 assert.equal(isConfiguredAdmin(smart,owner),false);
 assert.equal(hasPersonalGenieAccess(smart,owner,beta),false);
 for(const actor of [null,stranger,smart+'Extra','USER_SmartOnly',' '+smart])assert.equal(unifiedSearchAccess(actor,owner,beta,smart).canReadResults,false);
 assert.equal(unifiedSearchAccess(owner,owner,beta,smart).canReadResults,true);
 assert.equal(unifiedSearchAccess(a,owner,beta,smart).canReadResults,true);
});

test('malformed and revoked Smart grants fail closed independently of older permissions',()=>{
 const smart='user_SmartOnly';
 for(const ids of [undefined,'',' ',smart+',',','+smart,smart+',*',smart+',name',smart+';user_Other',Array(65).fill(smart).join(','),' '.repeat(8193)+smart]){
  assert.equal(unifiedSearchAccess(smart,owner,beta,ids).canInterpret,false);
  assert.equal(unifiedSearchAccess(owner,owner,beta,ids).canInterpret,true);
  assert.equal(unifiedSearchAccess(a,owner,beta,ids).canInterpret,true);
 }
 assert.equal(unifiedSearchAccess(smart,owner,beta,'user_Other').canReadResults,false);
});
