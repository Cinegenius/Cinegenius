/** Isolated test child. Loads a complete embedded PostgreSQL data directory
 * snapshot; never connects to a hosted database or a provider. */
import {PGlite} from '@electric-sql/pglite';import {readFileSync} from 'node:fs';import assert from 'node:assert/strict';
import {createRestoreDenyLedger} from './restore-deny-ledger.mjs';import {replayRestoreQuarantine} from './app-restore-replay.ts';
const [snapshot,proofFile]=process.argv.slice(2);if(!snapshot||!proofFile||process.argv.length!==4)throw Error('synthetic_probe_arguments');
const proof=JSON.parse(readFileSync(proofFile,'utf8')),objects=new Map(Object.entries(proof.objects).map(([key,b])=>[key,Buffer.from(b,'base64')]));
const pg=new PGlite({loadDataDir:new Blob([readFileSync(snapshot)])});
const value=async(sql,args=[])=>(await pg.query(sql,args)).rows[0]?.v;
try{
 assert.equal(await value('select count(*)::int v from workspace_team_folders where id=$1',[proof.folder]),1);
 assert.equal(await value('select count(*)::int v from workspace_team_file_purge_private.requests'),0);
 const ledger=createRestoreDenyLedger({ledgerID:'a0000000-0000-4000-8000-000000000001',projectID:'prj_SyntheticProject',hmacKey:Buffer.alloc(32,7)},{async readFresh(path){return objects.get(path)??null},async writeImmutable(){throw Error('replay must be read-only outside the restored database')}});
 assert.equal(await value("select workspace_team_right($1,'peer','read') v",[proof.conversation]),true);
 const result=await replayRestoreQuarantine({assertMaintenance:async()=>{},probeLedger:()=>ledger.probe(),inspect:s=>ledger.inspect(s),page:(kind,cursor)=>value('select workspace_team_file_restore_page($1,$2) v',[kind,cursor]),quarantine:(scope,hash)=>value('select workspace_team_file_restore_quarantine($1::jsonb,$2,$3) v',[JSON.stringify(scope),'a0000000-0000-4000-8000-000000000001',hash])});
 assert.equal(await value("select workspace_team_right($1,'peer','read') v",[proof.conversation]),false);
 await assert.rejects(()=>value("select workspace_teams_v1('peer','team',$1::jsonb) v",[JSON.stringify({teamId:proof.team})]),e=>e.code==='PT404');
 assert.equal(result.quarantined.folder,1);assert.equal(result.trafficReleased,false);assert.equal(result.deletionCompleted,false);
 const teams=await value("select workspace_teams_v1('actor','list','{}'::jsonb) v");assert.equal(teams.teams.some(t=>t.id===proof.team),false);assert.equal(teams.teams.some(t=>t.id===proof.other),true);
 await assert.rejects(()=>value("select workspace_team_files_v1('actor',$1,'list',$2::jsonb) v",['a'.repeat(64),JSON.stringify({teamId:proof.team})]),e=>e.code==='PT404');
 assert.equal(await value('select count(*)::int v from workspace_team_folders where id=$1',[proof.folder]),1);
 assert.equal(await value('select count(*)::int v from workspace_team_file_purge_private.requests'),0);
 console.log(JSON.stringify({oldRowRestored:true,quarantineEnforced:true,legacyChatDenied:true,directTeamDenied:true,otherTeamPreserved:true,rowsRetainedForReview:true,trafficReleased:false,deletionCompleted:false,actualSeparateProcess:true,actualBinaryDataDirectory:true,hostedProvider:false}));
}finally{await pg.close();}
