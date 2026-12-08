import test from 'node:test';
import assert from 'node:assert/strict';
import {careerDepartmentIds, hasInvalidCareerStage, preserveCareerStage} from './career-stage.ts';
import {START_QUICK_START_DRAFT, createQuickStartIntentData} from './quick-start-flow.ts';
import {setupProfilePayload} from './provider-profile-setup.ts';
import {filterCrewOccupations, crewOccupationIds} from './crew-occupations.ts';
import {getProfileDisplayPositions} from './profile-display.ts';
import {PROFILE_TYPE_LABELS} from './profile-types.ts';

test('department-only learners remain searchable in their exact subject without acquiring a professional role',()=>{
 for(const department of ['kamera','grip','licht','ton','regie']) {
  const draft={...structuredClone(START_QUICK_START_DRAFT),intents:['crew'],careerStage:'student',sections:{crew:{...createQuickStartIntentData(),departmentIds:[department],roles:[]}}};
  const profile=setupProfilePayload(draft,null,[]);
  const card={careerStage:profile.crew.careerStage,careerDepartments:careerDepartmentIds(profile.crew),occupationIds:crewOccupationIds(profile),profile_types:profile.profile_types};
  assert.deepEqual(card.careerDepartments,[department]);assert.deepEqual(profile.positions,[]);assert.deepEqual(card.occupationIds,[]);
  assert.equal(filterCrewOccupations([card],department).length,1);
  assert.equal(filterCrewOccupations([card],department,['Director of Photography (DoP)']).length,0);
  if(department==='grip')assert.equal(filterCrewOccupations([card],'kamera').length,0);
  if(department==='kamera')assert.equal(filterCrewOccupations([card],'grip').length,0);
  const shown=getProfileDisplayPositions({positions:[],crew:profile.crew,profileTypes:profile.profile_types,labels:PROFILE_TYPE_LABELS,mode:'summary'});
  assert.equal(shown.length,1);assert.ok(!shown.join(' ').includes('Gaffer'));assert.ok(!shown.join(' ').includes('DoP'));
 }
});

test('older writers retain learning subjects while explicit clearing and stage removal take effect',()=>{
 const original={careerStage:'training',careerDepartments:['kamera','grip']};
 assert.deepEqual(preserveCareerStage(original,{certificates:['Keep']}),{...original,certificates:['Keep']});
 assert.deepEqual(preserveCareerStage(original,{careerDepartments:[]}),{careerStage:'training'});
 assert.deepEqual(preserveCareerStage(original,{careerStage:'none'}),{});
 assert.deepEqual(careerDepartmentIds({...original,careerStage:'none'}),[]);
 for(const value of ['kamera',['foreign-subject'],[null],Array(99).fill('kamera')])assert.equal(hasInvalidCareerStage({careerStage:'student',careerDepartments:value}),true);
 assert.equal(hasInvalidCareerStage({careerStage:'entry',careerDepartments:['ton']}),false);
});
