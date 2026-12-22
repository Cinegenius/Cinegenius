import test from 'node:test';import assert from 'node:assert/strict';import{createHash,randomUUID}from'node:crypto';
import{createProfileArtReviewer}from'./profile-art-reviewer.ts';
import{profileArtGenerationRequest,profileArtPrompt}from'./profile-art-producer.ts';
import{AVATAR_STYLE_VERSION,COVER_STYLE_VERSION}from'./profile-art-selected-styles.ts';
import{validProfileArtSave}from'./profile-art-save.ts';
const job={id:randomUUID(),kind:'avatar',presentation:'feminine',mediaKey:randomUUID(),token:randomUUID(),expiresAt:new Date(Date.now()+90_000).toISOString()};
const result=review=>Response.json({status:'completed',output:[{type:'message',content:[{type:'output_text',text:JSON.stringify(review)}]}]});
test('fixed reviewer has no storage, private member data, arbitrary instructions or tools',async()=>{
 let request;const review=await createProfileArtReviewer({apiKey:'fixture-only',fetcher:async(url,init)=>{assert.equal(url,'https://api.openai.com/v1/responses');request=JSON.parse(init.body);assert.equal(init.redirect,'error');return result({accepted:true,description:'Dark silhouette with swept hair on a quiet green backdrop.'});}})(job,new Uint8Array([1,2,3]));
 assert.equal(review.accepted,true);assert.equal(review.policy,'cg-silhouette-nature-v1');assert.equal(request.store,false);assert.equal(request.model,'gpt-5.4-mini');assert.ok(request.max_output_tokens<=1200);assert.equal(request.tools,undefined);assert.match(request.input[0].content[0].text,/feminine-presenting/);assert.match(request.input[0].content[1].image_url,/^data:image\/webp;base64,/);
});
test('review keeps previous requests byte-identical and applies distinct handmade rules to new avatars and covers',async()=>{
 const digest=value=>createHash('sha256').update(value).digest('hex');
 const bytes=new Uint8Array([1,2,3]);
 let request;
 const review=createProfileArtReviewer({apiKey:'fixture',fetcher:async(_,init)=>{
  request=init.body;
  return result({accepted:true,description:'Silhouette with hand-drawn contours on a simple background.'});
 }});
 // c282bfaa: generation JSONL digest followed by full review request digest for these same three bytes.
 for(const [suffix,presentation,styleId,generationSHA,reviewSHA] of [
  ['0','feminine','woodcut','71ef3f5581e5c3bbd4b88d38ed34d6decba42b76d9ddba7e300a1db0603b2644','6caa6671e96b6cfef124452ee155e034ae8261b81745ddb8e70b571cfd0ca97a'],
  ['2','neutral','mecha-pencil','44feabdad3d11be2a1741763772ffc30a77dba2a8c0ba1e2faf75c61abb2189c','ebfb695973446c88ca59846e42ff6502847b2eb87eea3d5444e17d62ac2c6c7b'],
  ['3','neutral','ink-cat','c2083a084e0e160ec56dbb1960077e144d2f57701a89d36cc167b1d07d17e0c3','3edcffa745d4cfc07783b5451a6729ef3a4b0995dcdd263a88e607bd90c9d0a7'],
  ['0',null,'rhythm','32dd64abb0fa55f13f7c48c22b45c9ed913dc9072b6aed1f3a32064b3e97877d','66afe7fb6de3a017a3bbdb9022670d8efe36aac6fcf18c611f5b7ad24c0d5676'],
 ]){
  const id='00000000-0000-4000-8000-00000000000'+suffix;
  const pending={...job,id,kind:presentation?'avatar':'cover',presentation,outputFileId:'file-output'};
  const prior=await review({...pending,generationSHA},bytes);
  assert.equal(digest(request),reviewSHA);
  assert.equal(prior.styleVersion,presentation?'cg-drawn-20261219':'cg-panorama-20261219');
  assert.equal(prior.styleId,styleId);
  const current=digest(JSON.stringify({custom_id:id,method:'POST',url:'/v1/images/generations',body:profileArtGenerationRequest(pending)})+'\n');
  assert.notEqual(current,generationSHA);
  const updated=await review({...pending,generationSHA:current},bytes);
  assert.equal(updated.styleVersion,presentation?AVATAR_STYLE_VERSION:COVER_STYLE_VERSION);
  assert.notEqual(updated.styleVersion,prior.styleVersion);
  assert.equal(updated.styleId,prior.styleId);
  const {instructions,input}=JSON.parse(request);
  assert.equal(input[0].content[0].text,profileArtPrompt(pending));
  if(!presentation){
   for(const rule of [/rough handmade marks/,/grain overlay/,/centered 5:2 crop/,/Reject any film set, camera, tripod/,/props, people, animals/])
    assert.match(instructions,rule);
   assert.doesNotMatch(instructions,/Allow front-facing|Animal faces and mecha visors/);
   continue;
  }
  for(const rule of [/rough handmade marks/,/hint of expression/,/Allow front-facing/,/Reject rear views/,/blank faces and detailed portraits/,/Animal faces and mecha visors/,/visible hands, held objects, cameras/])
   assert.match(instructions,rule);
 }
 request=null;
 for(const generationSHA of [undefined,'0'.repeat(64)])await assert.rejects(review({...job,outputFileId:'file-output',generationSHA},bytes),/batch_prompt_changed/);
 assert.equal(request,null);
});
test('a rejected style stays rejected; invalid, incomplete, refusal, oversized and unavailable reviews fail closed',async()=>{
 const good={accepted:false,description:'Busy portrait with visible facial features and technical patterns.'};
 assert.equal((await createProfileArtReviewer({apiKey:'fixture',fetcher:async()=>result(good)})(job,new Uint8Array([1]))).accepted,false);
 for(const fetcher of [async()=>result({accepted:'yes',description:good.description}),async()=>result({accepted:true,description:'ok'}),async()=>Response.json({status:'incomplete',output:[]}),async()=>Response.json({status:'completed',output:[{type:'message',content:[{type:'refusal',refusal:'no'}]}]}),async()=>new Response(' '.repeat(33000),{headers:{'content-type':'application/json'}}),async()=>new Response('',{status:429})])await assert.rejects(createProfileArtReviewer({apiKey:'fixture',fetcher})(job,new Uint8Array([1])));
 await assert.rejects(createProfileArtReviewer({fetcher:()=>{throw Error('must not call')}})(job,new Uint8Array([1])),/review_unavailable/);
});
test('all optional presentations have specific briefs; covers reject discarded styles',()=>{
 for(const presentation of ['feminine','masculine','neutral'])assert.match(profileArtPrompt({...job,presentation}),/silhouette/);
 const cover=profileArtPrompt({...job,kind:'cover',presentation:null});assert.match(cover,/wide CineGenius cover/);assert.match(cover,/no animals or people/);assert.match(cover,/No text, logos/);
});
test('deletion is explicit and bounded, separate from ordinary empty image fields',()=>{
 const base={requestKey:randomUUID(),expectedUpdatedAt:new Date().toISOString(),choices:[],deletions:[{kind:'avatar',mediaKey:randomUUID()}]};assert.equal(validProfileArtSave(base),true);
 assert.equal(validProfileArtSave({...base,deletions:[]}),false);assert.equal(validProfileArtSave({...base,deletions:[...base.deletions,...base.deletions]}),false);assert.equal(validProfileArtSave({...base,deletions:[{kind:'avatar',mediaKey:randomUUID(),userId:'other'}]}),false);
});
