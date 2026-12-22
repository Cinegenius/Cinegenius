import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {HUMAN_AVATAR_STYLES,ANIMAL_AVATAR_STYLES,ROBOT_AVATAR_STYLE,COVER_STYLES,COVER_STYLE_VERSION,AVATAR_STYLE_VERSION,selectedAvatarStyle,selectedCoverStyle} from './profile-art-selected-styles.ts';
import {profileArtPrompt} from './profile-art-producer.ts';
import {createProfileArtReviewer} from './profile-art-reviewer.ts';
const job=(id=randomUUID(),presentation='neutral')=>({id,kind:'avatar',presentation,mediaKey:randomUUID(),token:randomUUID(),expiresAt:new Date(Date.now()+90_000).toISOString()});
test('nine human styles, two animals and one original robot in the new collection',()=>{
 assert.deepEqual(HUMAN_AVATAR_STYLES.map(s=>s.number),[34,35,36,37,38,40,42,43,44]);
 assert.deepEqual(ANIMAL_AVATAR_STYLES.map(s=>s.number),[33,39]);
 assert.equal(new Set([...HUMAN_AVATAR_STYLES,...ANIMAL_AVATAR_STYLES,ROBOT_AVATAR_STYLE].map(s=>s.id)).size,12);
});
test('all selected styles are reachable; feminine and masculine stock remains human and neutral stock includes people, animals and mecha',()=>{
 const seen=new Set();
 for(let i=0;i<512;i++) {
  const id=`00000000-0000-4000-8000-${i.toString(16).padStart(12,'0')}`;
  const neutral=job(id);seen.add(selectedAvatarStyle(neutral).id);
  assert.equal(profileArtPrompt(neutral),profileArtPrompt({...neutral,token:randomUUID(),expiresAt:'later'}),'lease changes never change the image brief');
  for(const presentation of ['feminine','masculine'])assert.ok(!('subject' in selectedAvatarStyle({...neutral,presentation})));
 }
 assert.deepEqual(seen,new Set([...HUMAN_AVATAR_STYLES,...ANIMAL_AVATAR_STYLES,ROBOT_AVATAR_STYLE].map(s=>s.id)));
});
test('producer and independent reviewer share the selected animal subject and persist style provenance',async()=>{
 let animal;
 for(let i=0;i<512;i++) {const candidate=job(`00000000-0000-4000-8000-${i.toString(16).padStart(12,'0')}`);if('subject' in selectedAvatarStyle(candidate)){animal=candidate;break;}}
 assert.ok(animal);const style=selectedAvatarStyle(animal);let request;
 const review=await createProfileArtReviewer({apiKey:'fixture-only',fetcher:async(_url,init)=>{request=JSON.parse(init.body);return Response.json({status:'completed',output:[{type:'message',content:[{type:'output_text',text:JSON.stringify({accepted:true,description:'An original tilted animal head in loose expressive graphic shapes.'})}]}]});}})(animal,new Uint8Array([1]));
 assert.equal(request.input[0].content[0].text,profileArtPrompt(animal));
 assert.ok(request.input[0].content[0].text.includes(`one illustrated ${style.subject}`));
 assert.match(request.instructions,/Human and animal avatars/);assert.match(request.instructions,/misregistered ink/);
 assert.equal(review.styleVersion,AVATAR_STYLE_VERSION);assert.equal(review.styleId,style.id);
 assert.equal(review.policy,'cg-silhouette-nature-v1','database review protocol remains compatible');
 assert.equal(request.model,'gpt-5.4-mini');assert.equal(request.store,false);assert.equal(request.tools,undefined);
});
test('portrait mix is predominantly human, with visible craft and no equipment',()=>{
 const counts={human:0,animal:0,robot:0};
 for(let i=0;i<3000;i++){
  const current=job(`00000000-0000-4000-8000-${i.toString(16).padStart(12,'0')}`,['neutral','feminine','masculine'][i%3]);
  const style=selectedAvatarStyle(current),prompt=profileArtPrompt(current);
  counts[!('subject' in style)?'human':style.subject==='robot'?'robot':'animal']++;
  assert.match(prompt,/No visible hands or held objects, cameras, filmmaking equipment/);
  assert.match(prompt,/paper grain/);assert.ok(prompt.includes(style.direction));
 }
 assert.ok(counts.human>2100&&counts.human<2400);
 assert.ok(counts.animal>400&&counts.animal<600);
 assert.ok(counts.robot>180&&counts.robot<320);
});
test('rough portraits keep a hint of expression and vary the pose without turning away',()=>{
 const poses=new Set();
 let frontal=0,human=0;
 for(let i=0;i<360;i++){
  const current=job(`00000000-0000-4000-8000-${i.toString(16).padStart(12,'0')}`,['feminine','masculine','neutral'][i%3]);
  const prompt=profileArtPrompt(current);
  assert.match(prompt,/No back view/);
  assert.match(prompt,/broken contours, uneven pressure and visible corrections/);
  assert.doesNotMatch(prompt,/glance over one shoulder/);
  if('subject' in selectedAvatarStyle(current)){
   assert.match(prompt,/No human face/);
   assert.doesNotMatch(prompt,/crooked smile/);
   continue;
  }
  human++;
  assert.match(prompt,/two or three broken strokes/);
  assert.match(prompt,/No blank face, fully drawn portrait/);
  const pose=prompt.match(/Pose: ([^.]+)\./)?.[1];
  assert.ok(pose);
  poses.add(pose);
  if(/^(straight on|facing us)/.test(pose))frontal++;
 }
 assert.equal(poses.size,6);
 assert.ok(poses.has('side profile'));
 assert.ok(poses.has('gentle three-quarter view to the left')&&poses.has('gentle three-quarter view to the right'));
 assert.ok(frontal>human*0.4&&frontal<human*0.6,'about half the human portraits should face us');
});
test('all twelve panorama directions exclude film sets and use separate review provenance',async()=>{
 const seen=new Set();
 for(let i=0;i<256;i++){
  const cover={...job(`00000000-0000-4000-8000-${i.toString(16).padStart(12,'0')}`),kind:'cover',presentation:null};
  const text=profileArtPrompt(cover),style=selectedCoverStyle(cover);
  assert.match(text,/handmade sketchbook study/);assert.match(text,/real paper grain and irregular edges/);
  assert.ok(text.includes(style.direction));assert.match(text,/No film sets, stages, cameras, tripods/);
  assert.match(text,/no animals or people/);assert.equal(text,profileArtPrompt({...cover,token:randomUUID()}));
  seen.add(style.id);
 }
 assert.equal(seen.size,12);assert.equal(COVER_STYLES.length,12);
 const cover={...job(),kind:'cover',presentation:null};
 let request;
 const review=await createProfileArtReviewer({apiKey:'fixture',fetcher:async(_url,init)=>{
  request=JSON.parse(init.body);
  return Response.json({status:'completed',output:[{type:'message',content:[{type:'output_text',text:JSON.stringify({accepted:false,description:'A tripod stands in the background.'})}]}]});
 }})(cover,new Uint8Array([1]));
 assert.match(request.instructions,/Reject any film set, camera, tripod/);
 assert.equal(review.accepted,false);assert.equal(review.styleVersion,COVER_STYLE_VERSION);
 assert.equal(review.styleId,selectedCoverStyle(cover).id);
});

test('winter brief is durable, neutral and never consumes the seven finite holiday identities',()=>{
 for(let i=0;i<80;i++){
  const a={...job(),seasonalEdition:'winter-2026'},prompt=profileArtPrompt(a);
  assert.match(prompt,/Seasonal edition winter-2026/);assert.match(prompt,/No religious symbols or figures/);
  assert.match(prompt,/Santa\/Nikolaus, elves, reindeer/);assert.notEqual(selectedAvatarStyle(a).id,'deer-mosaic');
  assert.equal(prompt,profileArtPrompt({...a,expiresAt:'2027-01-01',token:randomUUID()}));
  assert.doesNotMatch(profileArtPrompt({...a,seasonalEdition:null}),/Seasonal edition/);
 }
});
