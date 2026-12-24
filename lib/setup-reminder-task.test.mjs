import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createTranslator} from 'use-intl/core';
import {setupReminderTask} from './setup-reminder-task.ts';
import {reminderEligibility} from './setup-reminder-policy.ts';
import {START_QUICK_START_DRAFT, createQuickStartIntentData, QUICK_START_CATEGORIES, getQuickStartDepartments} from './quick-start-flow.ts';

const user={id:'user_Test',createdAt:1796000000000,firstName:null,lastName:null,primaryEmailAddressId:'p',emailAddresses:[{id:'p',emailAddress:'test@example.invalid',verification:{status:'verified'}}],privateMetadata:{}};
const facts={profile:null,hasPublishedCompany:false,hasSubmittedOffer:false};
const account=saved=>({...user,privateMetadata:{cinegeniusOnboarding:saved,privateSentinel:'DO_NOT_RETURN'}});
function draft(intent){return {...structuredClone(START_QUICK_START_DRAFT),name:'Synthetic Member',intents:[intent],personCity:'Berlin',personCountry:'Deutschland',activeIntent:intent,sections:{[intent]:createQuickStartIntentData()}};}
const detail=d=>setupReminderTask(account({quickStart:d}),'incomplete');

test('saved company progress identifies missing title, place, category, responsible person and final review without demanding a Crew profile',()=>{
 const d=draft('company');
 assert.equal(detail(d).messageKey,'setup.companyNameRequired');
 d.sections.company.title='Synthetic Company';assert.equal(detail(d).messageKey,'setup.companyPlaceRequired');
 d.sections.company.city='Berlin';assert.equal(detail(d).messageKey,'setup.companyCategoryRequired');
 d.sections.company.categoryIds=[QUICK_START_CATEGORIES.company[0].value];assert.equal(detail(d).messageKey,'responsiblePerson.required');
 d.sections.company.responsible={firstName:'Synthetic',lastName:'Member',public:false};
 assert.deepEqual(detail(d),{areas:['company'],action:'finish',messageKey:null});
 assert.equal(d.sections.company.imageUrl,'');
 d.sections.company.locationSettings={version:1,primary:{label:'',mapVisible:false},additional:[{id:'studio',location:'',kind:'branch'}]};
 assert.deepEqual(detail(d),{areas:['company'],action:'finish',messageKey:null},'an unused optional row needs no reminder');
 d.sections.company.locationSettings.additional[0].location='Paris';
 assert.equal(detail(d).messageKey,'ProfileLocations.invalid');
 d.sections.company.locationSettings.additional[0].location='Paris, FR';
 assert.deepEqual(detail(d),{areas:['company'],action:'finish',messageKey:null});
});

test('Crew and talent explanations follow required occupations, never optional extra work or photos',()=>{
 const student={...draft('crew'),careerStage:'student'};
 assert.equal(detail(student).messageKey,'setup.departmentRequired');
 student.sections.crew.departmentIds=['kamera'];assert.equal(detail(student).action,'finish');
 const d=draft('crew');assert.equal(detail(d).messageKey,'setup.roleRequired');
 d.sections.crew.departmentIds=['kamera'];assert.equal(detail(d).messageKey,'setup.roleRequired');
 d.sections.crew.roles=[{departmentId:'kamera',role:'A-Kamera Operator'}];assert.equal(detail(d).action,'finish','single occupation is automatically the primary one');
 d.sections.crew.roles.push({departmentId:'kamera',role:'1st AC (Focus Puller)'});assert.equal(detail(d).messageKey,'setup.mainRequired');
 d.primaryOccupation={departmentId:'kamera',roleId:'kamera/'+encodeURIComponent('A-Kamera Operator')};
 assert.equal(detail(d).action,'finish');assert.equal(detail(d).messageKey,null);
 assert.equal(detail(draft('talent')).messageKey,'setup.roleRequired');
});

test('too many occupations identifies the actual blocker even when a valid primary occupation is already selected',()=>{
 const d=draft('crew'),department=getQuickStartDepartments().find(d=>d.roles.length>=5);
 d.sections.crew.departmentIds=[department.id];
 d.sections.crew.roles=department.roles.slice(0,5).map(role=>({departmentId:department.id,role}));
 d.primaryOccupation={departmentId:department.id,roleId:department.id+'/'+encodeURIComponent(department.roles[0])};
 assert.equal(detail(d).messageKey,'occupation.limit');
 d.sections.crew.roles.pop();assert.equal(detail(d).action,'finish','optional fourth occupation does not require an additional slot');
});

for(const intent of ['location','equipment'])test(intent+' has its own category/place/title and optional-later path',()=>{
 const d=draft(intent),s=d.sections[intent];assert.deepEqual(detail(d).areas,[intent]);
 assert.equal(detail(d).messageKey,intent==='location'?'setup.locationKindRequired':'setup.listingKindRequired');
 s.category=QUICK_START_CATEGORIES[intent][0].value;assert.equal(detail(d).messageKey,'setup.listingNameRequired');
 s.title='Synthetic Offer';assert.equal(detail(d).messageKey,'setup.listingPlaceRequired');
 s.city='Berlin';assert.equal(detail(d).action,'finish');
 s.priceOnRequest=false;assert.equal(detail(d).messageKey,'SetupReminders.tasks.price');
 s.priceNegotiable=true;assert.equal(detail(d).action,'finish');
 s.category='';s.title='';s.city='';s.offerLater=true;assert.equal(detail(d).action,'finish');
});

test('unselected, common identity and multiple area steps remain specific to the saved progress',()=>{
 assert.equal(setupReminderTask(user,'incomplete').action,'start');
 const d=draft('company');d.name='';assert.equal(detail(d).messageKey,'setup.nameRequired');
 d.name='Name';d.intents=[];assert.equal(detail(d).messageKey,'setup.goalRequired');
 d.intents=['crew','location','equipment','company'];d.personCity='';assert.equal(detail(d).messageKey,'setup.cityRequired');
 d.personCity='Berlin';d.personCountry='';assert.equal(detail(d).messageKey,'setup.countryRequired');
 assert.deepEqual(detail(d).areas,['crew','company','location','equipment']);
});

test('complete, submitted, unverified and restricted accounts never get a missing-field instruction',()=>{
 const u=account({quickStart:draft('crew')});
 for(const [change,reason]of[[{profile:{display_name:'Ready',location:'Berlin',role:'Kamera'}},'complete'],[{hasPublishedCompany:true},'complete'],[{hasSubmittedOffer:true},'review']]){
  const state=reminderEligibility(u,{...facts,...change});assert.equal(state.reason,reason);assert.equal(state.eligible,false);
  assert.equal(setupReminderTask(u,state.reason).action,reason);assert.equal(setupReminderTask(u,state.reason).messageKey,null);
 }
 for(const [change,reason]of[[{banned:true},'restricted'],[{locked:true},'restricted'],[{emailAddresses:[]},'unverified'],[{createdAt:NaN},'unavailable']]){
  const updated={...u,...change},state=reminderEligibility(updated,facts);assert.equal(state.reason,reason);assert.equal(setupReminderTask(updated,state.reason).action,reason);
 }
});

test('legacy editors and unknown draft versions get an honest area/resume hint rather than invented missing fields',()=>{
 for(const intent of ['company','crew','talent','location','equipment','search']){
  for(const quickStart of [undefined,{version:99,name:'<script>DO_NOT_RETURN</script>',intents:[intent]},[]]){
   const result=setupReminderTask(account({intent,quickStart,companyDraft:{private:'DO_NOT_RETURN'}}),'incomplete');
   assert.deepEqual(result,{areas:[intent],action:'resume',messageKey:null});assert.doesNotMatch(JSON.stringify(result),/DO_NOT_RETURN/);
  }
 }
 assert.equal(setupReminderTask(account({quickStart:{version:3,intents:['invented'],name:'Name'}}),'incomplete').messageKey,'setup.goalRequired');
 assert.equal(setupReminderTask(user,'future_status').action,'unavailable');
});

test('explanation never mutates saved progress, eligibility or email destination',()=>{
 const u=account({quickStart:draft('company')}),snapshot=structuredClone(u),before=reminderEligibility(u,facts);
 setupReminderTask(u,before.reason);assert.deepEqual(u,snapshot);assert.deepEqual(reminderEligibility(u,facts),before);
});

test('all supported languages render every new action and shared validation label without missing keys',()=>{
 const messages=['setup.nameRequired','setup.goalRequired','setup.cityRequired','setup.countryRequired','setup.departmentRequired','setup.roleRequired','setup.mainRequired','setup.companyNameRequired','setup.companyPlaceRequired','setup.companyCategoryRequired','setup.locationKindRequired','setup.listingKindRequired','setup.listingNameRequired','setup.listingPlaceRequired','responsiblePerson.required'];
 for(const locale of ['de','en','es','it','cs','hu','nl','nl-BE','sv','fr','pl','pt-PT','zh-Hans','ja','ko','ru','uk']){
  const errors=[],catalog=JSON.parse(readFileSync(new URL('../messages/'+locale+'.json',import.meta.url),'utf8')),t=createTranslator({locale,messages:catalog,onError:e=>errors.push(e)});
  for(const key of [...messages,...['limit','mainRequired','invalidAdditional','invalidSelection'].map(k=>'occupation.'+k),'SetupReminders.taskArea','SetupReminders.taskHeading','SetupReminders.taskInfo',...['start','resume','finish','complete','review','unverified','restricted','unavailable','price'].map(k=>'SetupReminders.tasks.'+k),...['crew','talent','company','location','equipment','search'].map(k=>'AdminAccounts.purposes.'+k)])assert.ok(t(key));
  assert.deepEqual(errors,[],locale);
 }
});
