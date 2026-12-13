import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeWorkExternalPath,nativeWorkExternalHref} from './native-work-browser-path.ts';
const vectors=JSON.parse(readFileSync(new URL('../docs/contracts/native-work-browser-path-vectors.json',import.meta.url)));
for(const {path,allowed} of vectors)test('native browser path '+JSON.stringify(path),()=>assert.equal(nativeWorkExternalPath(path),allowed?path:null));
test('fixed-origin href conversion never forwards another origin, userinfo, fragments or unsupported paths',()=>{
 const origin='https://www.cinegenius.co';
 assert.equal(nativeWorkExternalHref('/dashboard?tab=listings',origin),'/dashboard?tab=listings');
 assert.equal(nativeWorkExternalHref(origin+'/dashboard',origin),'/dashboard');
 for(const href of ['https://cinegenius.co/dashboard','https://evil.test/dashboard','https://user@www.cinegenius.co/dashboard','/dashboard#private','/api/erase','blob:'+origin+'/x'])assert.equal(nativeWorkExternalHref(href,origin),null);
});
