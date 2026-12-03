import test from 'node:test';
import assert from 'node:assert/strict';
import {nativeProfilePresentation, nativeProfileContractJSON, NATIVE_PROFILE_LINKS} from './native-profile-contract.ts';
import {translatorFor} from './i18n-test-fixture.mjs';
import {SUPPORTED_LOCALES} from './i18n/locales.ts';

function account(locale='de') {
 const t=translatorFor(locale),nav=translatorFor(locale,'nav');
 return {signedIn:true,ready:true,signingOut:false,identity:{accountId:'user_fixture',sessionId:'SESSION_SECRET_CANARY',locale},title:t('NativeAppChrome.profileMenuTitle'),displayName:'Synthetic member',email:'synthetic@example.invalid',signOutLabel:nav('signOut'),links:[
  {id:'profile',href:'/profile',label:nav('myProfile')},
  {id:'saved',href:'/favorites',label:nav('savedItems')},
  {id:'colleagues',href:'/messages?view=friends',label:t('NativeAppChrome.colleagues')},
  {id:'homies',href:'/messages?view=friends&homies=1',label:t('Contacts.homies')},
  {id:'settings',href:'/dashboard?tab=settings',label:t('PersonalArea.settings')},
 ]};
}
for(const locale of SUPPORTED_LOCALES)test('closed metadata uses current labels without session/URLs '+locale,()=>{
 const a=account(locale),result=nativeProfilePresentation(a),json=nativeProfileContractJSON(result.value,'22abe81a-2a7f-4533-acf2-507527ec3136'),dto=JSON.parse(json);
 assert.deepEqual(Object.keys(dto).sort(),['version','accountId','revision','title','displayName','email','actions'].sort());
 assert.deepEqual(dto.actions.map(a=>a.id),['identity','profile','saved','colleagues','homies','settings','signOut']);
 assert.deepEqual(dto.actions.map(a=>a.label),[a.title,...a.links.map(l=>l.label),a.signOutLabel]);
 for(const action of dto.actions)assert.deepEqual(Object.keys(action).sort(),['id','label']);
 assert.equal(dto.accountId,a.identity.accountId);assert.equal(dto.version,1);
 assert.ok(!json.includes('SESSION_SECRET_CANARY'));assert.doesNotMatch(json,/MISSING_MESSAGE|"href"|"sessionId"|"scope"/);
});
test('guest, pending, logout and incomplete identity provide no descriptor',()=>{
 for(const patch of [{signedIn:false},{ready:false},{signingOut:true},{identity:undefined},{identity:{accountId:'',sessionId:'s',locale:'de'}},{identity:{accountId:'user_fixture',sessionId:'',locale:'de'}},{identity:{accountId:'user_fixture',sessionId:'s',locale:''}}])assert.equal(nativeProfilePresentation({...account(),...patch}),null);
});
test('unknown, reordered, missing and redirected actions cannot enter native presentation',()=>{
 for(const change of [a=>a.links.pop(),a=>a.links.reverse(),a=>a.links.push({...a.links[0]}),a=>a.links[0].id='injected',a=>a.links[0].href='https://example.invalid',a=>a.links[4].href='/dashboard?tab=other']){const a=account();change(a);assert.equal(nativeProfilePresentation(a),null);}
 assert.equal(NATIVE_PROFILE_LINKS.length,5);
});
test('same-account new session, locale, labels and identity text require another keyed instance',()=>{
 const original=nativeProfilePresentation(account());
 for(const change of [a=>a.identity.accountId='user_second',a=>a.identity.sessionId='new_session',a=>a.identity.locale='en',a=>a.title='New title',a=>a.displayName='Changed name',a=>a.email='new@example.invalid',a=>a.links[1].label='Changed label',a=>a.signOutLabel='Changed signout']){const a=account();change(a);assert.notEqual(nativeProfilePresentation(a).scope,original.scope);}
 assert.equal(nativeProfilePresentation(account()).scope,original.scope);
});
test('untrusted text cannot close the inert script; parsed text remains literal',()=>{
 const a=account(),payload='</script><script>globalThis.UNTRUSTED_EXECUTED=true</script>\u2028\u2029';a.displayName=payload;a.links[0].label=payload;
 const json=nativeProfileContractJSON(nativeProfilePresentation(a).value,'22abe81a-2a7f-4533-acf2-507527ec3136');
 assert.doesNotMatch(json,/<|\u2028|\u2029/);assert.equal(JSON.parse(json).displayName,payload);assert.equal(JSON.parse(json).actions[1].label,payload);
});
