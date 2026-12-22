import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
function load(file, deps={}) { const m={exports:{}};const code=ts.transpileModule(readFileSync(new URL(file,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;new Function('require','module','exports',code)(key=>{if(!(key in deps))throw Error(key);return deps[key];},m,m.exports);return m.exports; }
const {accountErasureFiles:parse}=load('./account-erasure-files.ts',{'./protected-media':load('./protected-media.ts')});
const owner='user_fixture',name='a'.repeat(32),file=(bucket,path)=>({bucket,path});
test('images and document formats keep separate validated bucket identities',()=>{
 const files=[file('protected-media',owner+'/'+name+'.webp'),file('protected-media','profile-media/avatars/'+owner+'/'+name+'.png'),file('school-clips-v1',owner+'/'+name+'.mp4'),...['pdf','docx','txt'].map(ext=>file('message-documents',owner+'/'+name+'.'+ext))];assert.deepEqual(parse(files,owner),files);
});
test('school clip manifests accept only the exact owner and canonical immutable MP4 path',()=>{
 for(const path of ['user_peer/'+name+'.mp4',owner+'/../'+name+'.mp4',owner+'/nested/'+name+'.mp4',owner+'/'+name+'.webp',owner+'/'+name+'.MP4',owner+'/'+name+'.mp4?download=1',owner+'/'+name.toUpperCase()+'.mp4'])assert.throws(()=>parse([file('school-clips-v1',path)],owner));
});
test('a manifest from another owner, unsupported bucket or traversal is rejected before Storage',()=>{
 for(const entry of [file('protected-media','user_peer/'+name+'.webp'),file('message-documents','user_peer/'+name+'.pdf'),file('public',owner+'/'+name+'.webp'),file('message-documents',owner+'/../'+name+'.pdf'),file('protected-media',owner+'/'+name+'.webp?source=other'),file('message-documents',owner+'/'+name+'.exe'),file('message-documents',owner+'/'+name+'.webp'),file('protected-media',owner+'/'+name+'.pdf'),null,{}])assert.throws(()=>parse([entry],owner));
});
test('duplicate acknowledgements, oversized manifests and malformed owners fail closed',()=>{
 const entry=file('protected-media',owner+'/'+name+'.webp');assert.throws(()=>parse([entry,entry],owner));assert.throws(()=>parse(Array(101).fill(entry),owner));assert.throws(()=>parse([],'.*'));assert.throws(()=>parse(null,owner));assert.deepEqual(parse([],owner),[]);
});
