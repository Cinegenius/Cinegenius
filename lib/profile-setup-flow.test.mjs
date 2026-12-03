import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { shouldSkipProfileSetup } from "./profile-setup-flow.ts";

test("new registrations enter guided setup even if a profile row already exists", () => {
  assert.equal(shouldSkipProfileSetup({ hasExistingProfile: true, hasInProgressDraft: false, isNewRegistration: true }), false);
});

test("existing profile setup is skipped unless there is resumable progress", () => {
  assert.equal(shouldSkipProfileSetup({ hasExistingProfile: true, hasInProgressDraft: false, isNewRegistration: false }), true);
  assert.equal(shouldSkipProfileSetup({ hasExistingProfile: true, hasInProgressDraft: true, isNewRegistration: false }), false);
  assert.equal(shouldSkipProfileSetup({ hasExistingProfile: false, hasInProgressDraft: false, isNewRegistration: false }), false);
});

test("signup redirects and provider fallback both enter the guided setup", () => {
  const signUpPage = readFileSync(new URL("../app/sign-up/[[...sign-up]]/page.tsx", import.meta.url), "utf8");
  const layout = readFileSync(new URL("../app/layout.tsx", import.meta.url), "utf8");
  assert.match(signUpPage, /getSignUpSetupDestination\(destination\)/);
  assert.match(layout, /signUpForceRedirectUrl="\/profile-setup\?welcome=1"/);
});

test('empty and placeholder profiles enter welcome even with a stale personal completion flag', async () => {
  const { requiredSetupDestination, hasProfileBasics } = await import('./profile-setup-flow.ts');
  for (const profile of [null,{}, {display_name:''}, {display_name:'Alex',location:'',positions:['Kamera']}]) {
    assert.equal(hasProfileBasics(profile), false);
    assert.equal(requiredSetupDestination(profile,{setupComplete:true,intent:'crew'}),'/profile-setup?welcome=1');
  }
});

test('completed basic profiles, including private profiles without photos or bio, are not forced through setup', async () => {
  const { requiredSetupDestination, hasProfileBasics } = await import('./profile-setup-flow.ts');
  const profile={display_name:'Alex',location:'München',positions:['Kamera']};
  assert.equal(hasProfileBasics(profile),true);
  assert.equal(requiredSetupDestination(profile,null),null);
  assert.equal(requiredSetupDestination(profile,{setupComplete:true,intent:'crew'}),null);
  assert.equal(requiredSetupDestination({...profile,positions:[],profile_type:'actor'},null),null);
});

test('finished searchers and offer-only providers never require a personal Crew profile', async () => {
  const { requiredSetupDestination } = await import('./profile-setup-flow.ts');
  for (const intent of ['search','company','location','equipment']) assert.equal(requiredSetupDestination(null,{setupComplete:true,intent}),null);
});

test('unfinished multi-role setup resumes and old private provider drafts keep their editor', async () => {
  const { requiredSetupDestination } = await import('./profile-setup-flow.ts');
  assert.equal(requiredSetupDestination(null,{quickStart:{step:'details'},setupComplete:false}),'/profile-setup?resume=1');
  assert.equal(requiredSetupDestination({display_name:'Alex',location:'Wien',positions:['Ton']},{quickStart:{},setupComplete:false}),'/profile-setup?resume=1');
  assert.equal(requiredSetupDestination(null,{intent:'company',companyDraft:{name:'Firma'}}),'/company-setup?onboarding=1&resume=1');
});

test('a saved matching personal profile takes precedence over its unfinished single-goal snapshot', async () => {
  const { hasCompletedPersonalQuickStart, requiredSetupDestination } = await import('./profile-setup-flow.ts');
  for (const version of [2, 3]) for (const [intent, type] of [['crew', 'lighting'], ['crew', 'writer'], ['talent', 'actor']]) {
    const profile = {display_name: 'Saved member', location: 'München', positions: [], profile_type: type};
    for (const completed of [false, true]) {
      const saved = {intent, setupComplete: false, quickStart: {version, intents: [intent], step: 'location', completed: {profile: completed}}};
      const before = structuredClone(saved);
      assert.equal(hasCompletedPersonalQuickStart(profile, saved), true);
      assert.equal(requiredSetupDestination(profile, saved), null);
      assert.deepEqual(saved, before, 'Reading completion never deletes or rewrites a private draft');
    }
  }
  const mixed = {display_name: 'Saved member', location: 'Turin', positions: ['Key Grip'], profile_type: 'studio', profile_types: ['studio', 'camera']};
  assert.equal(requiredSetupDestination(mixed, {intent: 'crew', quickStart: {version: 3, intents: ['crew']}}), null);
});

test('existing personal profiles do not complete provider, mixed, unknown or conflicting setup goals', async () => {
  const { requiredSetupDestination } = await import('./profile-setup-flow.ts');
  const profile = {display_name: 'Saved member', location: 'Berlin', profile_type: 'lighting'};
  for (const intents of [['company'], ['equipment'], ['location'], ['search'], ['crew', 'company'], ['crew', 'equipment'], ['crew', 'location'], ['crew', 'talent'], ['crew', 'unknown'], [], ['talent']]) {
    assert.equal(requiredSetupDestination(profile, {setupComplete: false, quickStart: {version: 3, intents}}), '/profile-setup?resume=1');
  }
  for (const patch of [{version: 1}, {version: 4}, {intents: 'crew'}, {activeIntent: 'company'}]) {
    assert.equal(requiredSetupDestination(profile, {quickStart: {version: 3, intents: ['crew'], ...patch}}), '/profile-setup?resume=1');
  }
  assert.equal(requiredSetupDestination(profile, {intent: 'company', quickStart: {version: 3, intents: ['crew']}}), '/profile-setup?resume=1');
});

test('missing basics, offer-only and unknown profile types cannot finish a personal draft', async () => {
  const { requiredSetupDestination } = await import('./profile-setup-flow.ts');
  const saved = {intent: 'crew', quickStart: {version: 3, intents: ['crew'], completed: {profile: true}}};
  for (const profile of [null, {}, {display_name: 'Saved member', profile_type: 'lighting'}, {location: 'Berlin', profile_type: 'lighting'}, ...['equipment', 'studio', 'unknown', '__proto__'].map(profile_type => ({display_name: 'Saved member', location: 'Berlin', profile_type}))]) {
    assert.equal(requiredSetupDestination(profile, saved), '/profile-setup?resume=1');
  }
});

test('saved occupations distinguish crew jobs from talent even when the writer uses a shared profile type', async () => {
  const { requiredSetupDestination } = await import('./profile-setup-flow.ts');
  const saved = intent => ({intent, setupComplete: false, quickStart: {version: 3, intents: [intent]}});
  const profile = {display_name: 'Saved member', location: 'Berlin', profile_type: 'creator', positions: ['Social Media Manager']};
  assert.equal(requiredSetupDestination(profile, saved('crew')), null);
  assert.equal(requiredSetupDestination(profile, saved('talent')), '/profile-setup?resume=1');
  assert.equal(requiredSetupDestination({...profile, positions: []}, saved('talent')), '/profile-setup?resume=1');
  const talent = {...profile, profile_type: 'actor', positions: ['Hauptdarsteller/in']};
  assert.equal(requiredSetupDestination(talent, saved('talent')), null);
  assert.equal(requiredSetupDestination(talent, saved('crew')), '/profile-setup?resume=1');
  assert.equal(requiredSetupDestination({...talent, profile_type: 'lighting'}, saved('talent')), '/profile-setup?resume=1');
  for (const intent of ['crew', 'talent']) {
    assert.equal(requiredSetupDestination({...talent, positions: [...talent.positions, ...profile.positions]}, saved(intent)), '/profile-setup?resume=1');
  }
});
