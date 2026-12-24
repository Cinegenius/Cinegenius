import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import ts from 'typescript';
import * as options from './auth-options.ts';
import * as redirects from './auth-redirect.ts';
import * as flow from './sign-in-flow.ts';
import * as terms from './registration-terms.ts';

const require=createRequire(import.meta.url);
const providers=options.socialStrategies;
const settings={authenticatableSocialStrategies:providers,
  social:Object.fromEntries(providers.map(p=>[p,{enabled:true,authenticatable:true}])),
  attributes:{passkey:{enabled:true,used_for_first_factor:true}}};

test('only explicit, selectable and authenticatable connections appear on the web',()=>{
  assert.deepEqual(options.availableAuthOptions(settings,false,true),{providers,passkey:true});
  for(const patch of [{enabled:false},{authenticatable:false},{not_selectable:true}]){
    const staged={...settings,social:{...settings.social,oauth_apple:{...settings.social.oauth_apple,...patch}}};
    assert.deepEqual(options.availableAuthOptions(staged,false,false),{providers:['oauth_google'],passkey:false});
  }
  assert.deepEqual(options.availableAuthOptions(undefined,false,true),{providers:[],passkey:false});
  assert.deepEqual(options.availableAuthOptions(settings,true,true),{providers:[],passkey:false});
  assert.equal(options.availableAuthOptions({...settings,attributes:{passkey:{enabled:true}}},false,true).passkey,false);
});

test('native sign-in without the appearance marker and embedded browsers still suppress web options', () => {
  const code = ts.transpileModule(readFileSync(new URL('./auth-options.ts', import.meta.url), 'utf8'),
    {compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;
  function read({markers = {}, userAgent = 'Safari', secure = true, get = () => {}} = {}) {
    const exports = {};
    const root = {hasAttribute: key => Object.hasOwn(markers, key), getAttribute: key => markers[key]};
    new Function('exports','window','document','navigator',code)(exports,
      {isSecureContext:secure, PublicKeyCredential:class {}}, {documentElement:root}, {userAgent, credentials:{get}});
    return exports.browserAuthOptions({__internal_environment:{userSettings:settings}});
  }
  assert.deepEqual(read(), {providers, passkey:true});
  assert.deepEqual(read({secure:false}), {providers, passkey:false});
  assert.deepEqual(read({get:null}), {providers, passkey:false});
  for (const context of [{markers:{'data-cg-native-simple-app':'v1'}}, {markers:{'data-cg-native-community-appearance':'app'}},
    {userAgent:'(iPhone) AppleWebKit/605.1.15 Mobile/15E148'}, {userAgent:'Android; wv)'}]) {
    assert.deepEqual(read(context), {providers:[], passkey:false});
  }
});

test('only the pending password attempt with an outstanding email verification is restored',()=>{
  const pending={id:'attempt',status:'missing_requirements',hasPassword:true,emailAddress:'test@example.invalid',unverifiedFields:['email_address'],missingFields:[]};
  assert.equal(options.canResumeRegistration(pending),true);
  for(const patch of [{id:null},{status:'complete'},{status:'abandoned'},{hasPassword:false},{emailAddress:''},{unverifiedFields:[]},{missingFields:['legal_accepted']}]){
    assert.equal(options.canResumeRegistration({...pending,...patch}),false);
  }
});

test('provider callbacks retain the intended internal path and reject untrusted destinations',()=>{
  for(const bad of ['//invalid.example','/..//invalid.example','/sign-in/provider','/sign-up','https://invalid.example']){
    assert.equal(redirects.safeAuthRedirect(bad,'/dashboard',['/sign-in','/sign-up']),'/dashboard');
  }
  for(const value of ['oauth_unknown',null,['oauth_google'],'https://invalid.example'])assert.equal(options.isSocialStrategy(value),false);
  const target='/schools/manage?tab=events&year=2027#new';
  const url=new URL(options.providerRedirect('oauth_google',target).redirectCallbackUrl,'https://www.cinegenius.co');
  assert.equal(url.pathname,'/sign-in/provider');
  assert.equal(url.searchParams.get('redirect_url'),target);
});

function compile(filename){
  return ts.transpileModule(readFileSync(new URL('../components/'+filename+'.tsx',import.meta.url),'utf8'),
    {compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
}
const code=compile('ProviderReturn');
const enrollCode=compile('AuthOptions');
const tick=()=>new Promise(resolve=>setImmediate(resolve));

test('only an explicit choice inside the closed sign-in menu starts a passkey request', () => {
  const mod = {exports:{}}, calls = [];
  const available = {providers:['oauth_google'],passkey:true};
  const deps = {
    'react':require('react'), 'react/jsx-runtime':require('react/jsx-runtime'),
    '@clerk/nextjs':{useClerk:()=>({})}, 'lucide-react':{ChevronDown:'svg',KeyRound:'svg'},
    'next-intl':{useTranslations:()=>key=>key},
    '@/lib/auth-options':{browserAuthOptions:()=>available},
  };
  new Function('require','module','exports',enrollCode)(name=>deps[name],mod,mod.exports);
  const render = (props={}) => mod.exports.AuthOptions({busy:false,onProvider:assert.fail,
    onPasskey:()=>calls.push('passkey'),...props}).props.children.flat().filter(Boolean);
  const items = render();
  assert.ok(items.some(item=>item.props['data-provider']==='oauth_google'));
  const disclosure = items.find(item=>item.type==='details');
  assert.ok(!disclosure.props.open);
  const [summary, button] = disclosure.props.children;
  assert.equal(summary.type,'summary');
  assert.equal(summary.props.onClick,undefined);
  assert.equal(button.type,'button');
  assert.equal(button.props.type,'button');
  assert.equal(button.props.children.at(-1),'usePasskey');
  assert.deepEqual(calls,[]);
  button.props.onClick();
  assert.deepEqual(calls,['passkey']);
  assert.equal(render({busy:true}).find(item=>item.type==='details').props.children[1].props.disabled,true);
  assert.ok(!render({onPasskey:undefined}).some(item=>item.type==='details'));
  available.passkey=false;
  assert.ok(!render().some(item=>item.type==='details'));
});

function instagramOptions(path, userAgent, clipboard) {
  const mod = {exports:{}};
  const location = new URL(path, 'https://www.cinegenius.co');
  let state = null;
  const deps = {
    'react': {useState: () => [state, value => {state = value}]},
    'react/jsx-runtime': require('react/jsx-runtime'),
    'next-intl': {useTranslations: () => (key, values) => values?.browser ?? key},
    '@clerk/nextjs': {useClerk: () => ({})},
    'lucide-react': {Check:'svg', Copy:'svg'},
    '@/lib/auth-options': {browserAuthOptions: () => ({providers:[], passkey:false})},
  };
  new Function('require','module','exports','window','navigator',enrollCode)(
    name => deps[name], mod, mod.exports, {location}, {userAgent, clipboard});
  return (busy = false) => {
    const hint = mod.exports.AuthOptions({busy, onProvider:assert.fail});
    return hint && hint.type(hint.props).props.children;
  };
}

test('Instagram copies only the clean sign-in or registration entry after an explicit tap', async () => {
  for (const [path, ua, browser] of [['/sign-in', 'iPhone Instagram 375', 'Safari'], ['/sign-up/', 'Android; wv) Instagram 375', 'Chrome']]) {
    const copies = [];
    const render = instagramOptions(path + '?redirect_url=/private&ticket=private#private', ua, {writeText: url => copies.push(url)});
    assert.equal(render(true).find(n => n?.type === 'button').props.disabled, true);
    const view = render();
    assert.equal(view[0].props.children, browser);
    assert.equal(view[1].props.children, path === '/sign-in' ? 'auth.instagramLoginHint' : 'auth.instagramHint');
    assert.deepEqual(copies, []);
    const button = view.find(n => n?.type === 'button');
    assert.equal(button.props.type, 'button');
    await button.props.onClick();
    assert.deepEqual(copies, ['https://www.cinegenius.co' + path.replace(/\/$/, '')]);
    assert.equal(render().find(n => n?.type === 'button').props.children[1].props.children, 'Feedback.copied');
  }
});

test('Instagram offers manual selection when clipboard access is denied or unavailable', async () => {
  for (const clipboard of [undefined, {writeText: async () => {throw Error('denied')}}]) {
    const render = instagramOptions('/sign-up?token=private', 'Instagram', clipboard);
    await render().find(n => n?.type === 'button').props.onClick();
    const input = render().find(n => n?.type === 'textarea');
    assert.equal(input.props.readOnly, true);
    assert.equal(input.props.value, 'https://www.cinegenius.co/sign-up');
    let selected = false;
    input.props.onFocus({currentTarget:{select: () => {selected = true}}});
    assert.ok(selected);
  }
});

test('other browsers, callbacks and security tasks never get the Instagram hint', () => {
  for (const ua of ['iPhone Safari','Chrome','Android; wv)','FBAV','']) assert.equal(instagramOptions('/sign-in', ua)(), null);
  for (const path of ['/sign-in/provider','/sign-in/tasks/setup-mfa','/sign-up/private','/dashboard']) {
    assert.equal(instagramOptions(path, 'Instagram')(), null);
  }
});

function fixture({strategy='oauth_google',status='needs_identifier',receipt=true,task=null,transfer=true,account=false}={}){
  const calls=[],hooks=[],effects=[],navigation=[];
  let cursor=0;
  const finalize=async({navigate})=>{calls.push('finalize');await navigate({session:{currentTask:task},decorateUrl:v=>v});return {error:null}};
  const signIn={status,id:'test_attempt',isTransferable:transfer,firstFactorVerification:{strategy},finalize};
  const signUp={status:'missing_requirements',create:async params=>{calls.push(params);signUp.status='complete';return {error:null}},finalize};
  const user={id:'member',createPasskey:async()=>{calls.push('enroll');return {id:'key'}}};
  const clerk={user:account?user:null,navigate:url=>navigation.push(url)};
  const t=k=>k;t.rich=k=>k;
  const deps={
    'react':{
      useState:value=>{const i=cursor++;if(!(i in hooks))hooks[i]=value;return [hooks[i],v=>{hooks[i]=v}]},
      useRef:value=>hooks[cursor++]??={current:value},
      useEffect:effect=>effects.push(effect)
    },
    '@clerk/nextjs':{useClerk:()=>clerk,useUser:()=>({user}),useReverification:fn=>fn,useAuth:()=>({isLoaded:true,isSignedIn:!!clerk.user}),useSignIn:()=>({signIn}),useSignUp:()=>({signUp})},
    'next-intl':{useTranslations:()=>t,useLocale:()=>'de'},'next/link':{default:'a'},'lucide-react':{KeyRound:'svg'},
    '@/lib/auth-options':{...options,browserAuthOptions:()=>({providers,passkey:true})},
    '@/components/AuthServiceNotice':{AuthServiceNotice:'service-notice'},
    '@/components/AuthForm':{default:'challenge'},'@/lib/auth-redirect':redirects,'@/lib/sign-in-flow':flow,'@/lib/registration-terms':terms,
    'react/jsx-runtime':require('react/jsx-runtime')
  };
  const mod={exports:{}};
  new Function('require','module','exports','fetch',account?enrollCode:code)(k=>deps[k],mod,mod.exports,async(_,opts)=>{
    calls.push(JSON.parse(opts.body));return Response.json(receipt?{receipt:'signed-test'}:{},{status:receipt?200:503});
  });
  const walk=node=>!node||typeof node!=='object'?[]:Array.isArray(node)?node.flatMap(walk):[node,...walk(node.props?.children)];
  const render=()=>{cursor=0;return walk(account?mod.exports.PasskeySettings({accountId:'member'}):mod.exports.default({provider:strategy,destination:'/schools/manage'}))};
  return {calls,render,navigation,clerk,signIn,async ready(){render();effects[0]();effects[0]();await tick();return render()}};
}

for(const strategy of providers){
  test(strategy+' existing login finalizes just once and never creates a second account',async()=>{
    const f=fixture({strategy,status:'complete',transfer:false});await f.ready();
    assert.deepEqual(f.calls,['finalize']);assert.deepEqual(f.navigation,['/schools/manage']);
  });
  test(strategy+' transfer waits for checkbox and signed consent, creates once and keeps setup return',async()=>{
    const f=fixture({strategy});const nodes=await f.ready();
    const button=nodes.find(n=>n.type==='button');assert.equal(button.props.disabled,true);await button.props.onClick();
    assert.deepEqual(f.calls,[]);
    nodes.find(n=>n.type==='input').props.onChange({target:{checked:true}});
    const submit=f.render().find(n=>n.type==='button').props.onClick;
    await Promise.all([submit(),submit()]);
    assert.deepEqual(f.calls,[{accepted:true,version:terms.REGISTRATION_TERMS_VERSION,provider:strategy,locale:'de'},
      {transfer:true,legalAccepted:true,locale:'de',unsafeMetadata:{[terms.REGISTRATION_TERMS_METADATA_KEY]:'signed-test'}},'finalize']);
    assert.deepEqual(f.navigation,['/profile-setup?welcome=1&redirect=%2Fschools%2Fmanage']);
  });
}

test('a provider return signals readiness only on a usable consent or recovery screen', async () => {
  for (const transfer of [true, false]) {
    const f = fixture({transfer});
    assert.equal(f.render()[0].props['data-native-auth-ready'], undefined);
    const nodes = await f.ready();
    assert.equal(nodes[0].props['data-native-auth-ready'], 'v1');
    assert.equal(nodes[0].props['data-native-auth-recovery'], transfer ? undefined : 'v1');
    assert.equal(nodes.find(n => n.type === 'a').props.href, redirects.getAuthSwitchDestination('sign-in','/schools/manage'));
    if (transfer) {
      nodes.find(n => n.type === 'input').props.onChange({target:{checked:true}});
      const pending = f.render().find(n => n.type === 'button').props.onClick();
      assert.equal(f.render()[0].props['data-native-auth-ready'], undefined);
      await pending;
    }
    f.clerk.user = {id:'member'};
    assert.equal(f.render()[0].props['data-native-auth-ready'], undefined);
  }
});

test('cancelled or interrupted OAuth never transfers the wrong attempt or bypasses consent',async()=>{
  for(const scenario of ['missing','cancel','switched','signed-in']){
    const f=fixture({receipt:scenario!=='missing',transfer:scenario!=='cancel'});const nodes=await f.ready();
    if(scenario!=='cancel'){
      nodes.find(n=>n.type==='input').props.onChange({target:{checked:true}});
      if(scenario==='switched')f.signIn.id='other';
      if(scenario==='signed-in')f.clerk.user={id:'other'};
      await f.render().find(n=>n.type==='button').props.onClick();
    }
    assert.ok(f.render().some(n=>n.props?.role==='alert'),scenario);
    assert.equal(f.calls.some(c=>c.transfer||c==='finalize'),false);assert.deepEqual(f.navigation,[]);
  }
});
test('provider sign-in preserves pending security steps and Clerk tasks',async()=>{
  for(const status of ['needs_client_trust','needs_second_factor','needs_new_password']){
    const f=fixture({status,transfer:false});assert.ok((await f.ready()).some(n=>n.props?.resumeChallenge));
    assert.deepEqual(f.calls,[]);assert.deepEqual(f.navigation,[]);
  }
  const f=fixture({status:'complete',task:{key:'setup-mfa'}});await f.ready();assert.deepEqual(f.navigation,[]);
});
test('passkey creation stays scoped to the active member, including after reverification',async()=>{
  for(const changed of [true,false]){
    const f=fixture({account:true});const add=f.render().find(n=>n.type==='button').props.onClick;
    if(changed)f.clerk.user={id:'other'};
    await Promise.all([add(),add()]);assert.deepEqual(f.calls,changed?[]:['enroll']);
    assert.ok(f.render().some(n=>n.props?.role===(changed?'alert':'status')));
  }
});
