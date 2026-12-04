/** Reproducible isolated suite. No production environment or network credentials. */
import {readFileSync,readdirSync,existsSync} from 'node:fs';import {resolve} from 'node:path';import {fileURLToPath} from 'node:url';import {createHash} from 'node:crypto';import {spawn} from 'node:child_process';
const root=fileURLToPath(new URL('../',import.meta.url));
const spec=JSON.parse(readFileSync(new URL('./team-collaboration-migrations.json',import.meta.url),'utf8'));
const env={...process.env};
const variables={'working-documents.sql':'CG_WORKING_SQL','active-cleanup.sql':'CG_ACTIVE_SQL','restore-fence.sql':'CG_RESTORE_SQL','restore-quarantine.sql':'CG_QUARANTINE_SQL'};
for(const [key,name]of Object.entries(variables)){const pin=spec.migrations[key],path=resolve(root,pin.path);if(!path.startsWith(root)||createHash('sha256').update(readFileSync(path)).digest('hex')!==pin.sha256)throw Error('team_test_migration_binding');env[name]=path;}
env.CG_WORKING_FIXTURES=resolve(root,'lib/fixtures/team-working');if(!existsSync(env.CG_WORKING_FIXTURES))throw Error('team_test_fixtures_missing');
const files=readdirSync(resolve(root,'lib')).filter(name=>name.endsWith('.test.mjs')&&(/^(work-team-|account-|country-admin-|managed-service|app-restore-|restore-deny-ledger|native-work-team-container)/.test(name)||['private-api-auth.test.mjs','proxy-localization.test.mjs'].includes(name))).map(name=>'lib/'+name);
if(files.length<40)throw Error('team_test_suite_incomplete');
const child=spawn(process.execPath,['--experimental-strip-types','--import','./scripts/register-test-aliases.mjs','--test','--test-concurrency=2',...files],{cwd:root,env,stdio:'inherit'});
const timeout=setTimeout(()=>child.kill('SIGTERM'),600000);child.once('exit',(code,signal)=>{clearTimeout(timeout);process.exitCode=code??(signal?1:0);});
