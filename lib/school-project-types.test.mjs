import test from 'node:test';import assert from 'node:assert/strict';import{readFileSync,readdirSync}from'node:fs';import{createTranslator}from'next-intl';
import {EDUCATION_PROJECT_TYPES,projectTypeLabel} from './project-type-labels.ts';import{projectCategoryForType}from'./project-category-filter.ts';
test('student project types retain canonical values, reach film discovery and have real labels in every supported language',()=>{
 for(const type of EDUCATION_PROJECT_TYPES){assert.equal(projectCategoryForType(type),'film');
  for(const f of readdirSync(new URL('../messages',import.meta.url)).filter(f=>f.endsWith('.json'))){const locale=f.slice(0,-5),t=createTranslator({locale,messages:JSON.parse(readFileSync(new URL('../messages/'+f,import.meta.url))),onError:e=>{throw e}});assert.ok(projectTypeLabel(type,t));assert.notEqual(projectTypeLabel(type,t),'ProjectTypeLabels.schoolProject');}
 }
});
