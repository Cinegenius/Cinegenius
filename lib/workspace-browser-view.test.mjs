import test from 'node:test';
import assert from 'node:assert/strict';
import {readWorkspaceRoute,workspaceRouteHref,workspaceProjectGroups,filterWorkspaceProjects,emptyWorkspaceRoute} from './workspace-browser-view.ts';

const id='00000000-0000-4000-8000-000000000001',team='00000000-0000-4000-8000-000000000002',file='00000000-0000-4000-8000-000000000003';
const project=(p={})=>({id,teamId:null,scope:'mine',title:'Köln',revision:1,canEdit:true,...p});
test('legacy Meins/Teams URLs retain their meaning; Tools opens the actual tools view',()=>{
  assert.equal(readWorkspaceRoute(new URLSearchParams('view=mine')).filter,'mine');
  assert.equal(readWorkspaceRoute(new URLSearchParams('view=team')).view,'teams');
  assert.equal(readWorkspaceRoute(new URLSearchParams('view=tools')).view,'tools');
  assert.equal(emptyWorkspaceRoute().view,'projects');
});
test('project, saved file and selected tool survive a URL round trip without content',()=>{
  const route={...emptyWorkspaceRoute(),projectId:id,fileId:file,fileKind:'library',tool:'moodboard',filter:'shared',section:'moodboards'};
  const href=workspaceRouteHref(route);
  assert.deepEqual(readWorkspaceRoute(new URLSearchParams(href.split('?')[1])),route);
  assert.ok(!href.includes('Köln'));
});
test('malformed or orphan selection cannot become a request for another project',()=>{
  for(const query of ['project=javascript:alert(1)',`file=${file}&kind=library`,`project=${id}&file=${file}`,`project=${id}&folder=bad`])assert.equal(readWorkspaceRoute(new URLSearchParams(query)).invalid,true);
  const safe=readWorkspaceRoute(new URLSearchParams('view=https://evil.test&tool=<script>&section=unknown'));
  assert.equal(safe.view,'projects');assert.equal(safe.tool,null);assert.equal(safe.section,'overview');
});
test('virtual team file root is a collection while real projects keep their original identity',()=>{
  const items=[project(),project({id:team,scope:'team',teamId:team}),project({id:file,scope:'team',teamId:team})];
  const result=workspaceProjectGroups(items);
  assert.deepEqual(result.projects.map(p=>p.id),[id,file]);assert.deepEqual(result.collections.map(p=>p.id),[team]);
  assert.strictEqual(result.projects[0],items[0]);assert.throws(()=>workspaceProjectGroups([items[0],items[0]]));
});
test('accent-insensitive search and explicit team/scope filtering preserve independent projects',()=>{
  const items=[project(),project({id:file,scope:'team',teamId:team,title:'Köln Commercial'})];
  assert.equal(filterWorkspaceProjects(items,'all','koln',null).length,2);
  assert.deepEqual(filterWorkspaceProjects(items,'shared','koln',null).map(p=>p.id),[file]);
  assert.deepEqual(filterWorkspaceProjects(items,'all','',team).map(p=>p.id),[file]);
});


test('collaborative projects expose their logical material root without rewriting physical folder identities',async()=>{
 const {workspaceVisibleFolders}=await import('./workspace-browser-view.ts');
 const base={name:'Folder',revision:1,systemKey:null,tool:null,templateKey:null,usesSystemLabel:false,usesToolLabel:false};
 const root={...base,id:'wrapper',parentId:null,templateKey:'root'},child={...base,id:'brief',parentId:'wrapper',templateKey:'brief'},nested={...base,id:'nested',parentId:'brief'},tool={...base,id:'plans',parentId:null,tool:'plans'};
 const all=[root,child,nested,tool],before=JSON.stringify(all);
 assert.deepEqual(workspaceVisibleFolders({scope:'project'},all,null),[child]);
 assert.deepEqual(workspaceVisibleFolders({scope:'project'},[tool],null),[]);
 assert.deepEqual(workspaceVisibleFolders({scope:'project'},all,'brief'),[nested]);
 assert.deepEqual(workspaceVisibleFolders({scope:'project'},all,'wrapper'),[child]);
 assert.deepEqual(workspaceVisibleFolders({scope:'mine'},all,null),[root,tool]);
 assert.deepEqual(workspaceVisibleFolders({scope:'team'},all,null),[root,tool]);
 assert.equal(JSON.stringify(all),before);
});

import {workspaceLogicalRootId,workspaceFolderParentId,workspaceFolderTrail} from './workspace-browser-view.ts';
test('one logical root resolves creation and breadcrumb parents without changing physical IDs',()=>{
 const folders=[{id:'wrapper',parentId:null,templateKey:'root'},{id:'boards',parentId:'wrapper',templateKey:'moodboards'},{id:'child',parentId:'boards',templateKey:null}];
 const current=project({scope:'project'});
 assert.equal(workspaceLogicalRootId(current,folders),'wrapper');
 assert.equal(workspaceFolderParentId(current,folders,null),'wrapper');
 assert.equal(workspaceFolderParentId(current,[],null),null);
 assert.equal(workspaceFolderParentId(current,folders,'child'),'child');
 assert.deepEqual(workspaceFolderTrail(current,folders,'child').map(f=>f.id),['boards','child']);
 assert.deepEqual(workspaceFolderTrail(current,folders,'wrapper'),[]);
 for(const scope of ['mine','team']){assert.equal(workspaceFolderParentId(project({scope}),folders,null),null);assert.deepEqual(workspaceFolderTrail(project({scope}),folders,'child').map(f=>f.id),['wrapper','boards','child']);}
 assert.equal(folders[1].parentId,'wrapper');
});


test("task and calendar routes preserve project identity",()=>{for(const section of ["tasks","calendar"]){const route=readWorkspaceRoute(new URLSearchParams("project=11111111-1111-4111-8111-111111111111&section="+section));assert.equal(route.section,section);assert.equal(readWorkspaceRoute(new URL(workspaceRouteHref(route),"https://example.test").searchParams).section,section);}});
