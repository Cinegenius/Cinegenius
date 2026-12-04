/** Run only under the separately closed web + provider Data API maintenance
 * gates. This command NEVER restores a database, changes either gate, deletes
 * content or grants traffic. Requires a private operator configuration file. */
import {openSync,closeSync,fstatSync,readFileSync,writeFileSync,constants} from 'node:fs';
import {createHash} from 'node:crypto';
import {get,put} from '@vercel/blob';
import {createRestoreDenyLedger,createPrivateBlobRestoreIO} from '../lib/restore-deny-ledger.mjs';
import {replayRestoreQuarantine} from '../lib/app-restore-replay.ts';
import {createRestoreOperatorIO} from '../lib/app-restore-operator.ts';
const args=process.argv.slice(2);if(args.length!==4||args[0]!=='--config'||args[2]!=='--receipt')throw Error('restore_operator_arguments_required');
let fd,config;try{fd=openSync(args[1],constants.O_RDONLY|constants.O_NOFOLLOW);const stat=fstatSync(fd);if(!stat.isFile()||stat.size<2||stat.size>16384||(stat.mode&0o077)!==0||stat.uid!==process.getuid())throw Error();config=JSON.parse(readFileSync(fd,'utf8'));}catch{throw Error('private_restore_configuration_required');}finally{if(fd!==undefined)closeSync(fd);}
try{
 if(!/^[a-f0-9]{64}$/.test(config.ledgerHmacKey??''))throw Error();
 const ledger=createRestoreDenyLedger({ledgerID:config.ledgerID,projectID:config.ledgerProjectID,hmacKey:Buffer.from(config.ledgerHmacKey,'hex')},createPrivateBlobRestoreIO({get,put},{token:config.ledgerToken,expectedOrigin:config.ledgerOrigin}));
 const operator=createRestoreOperatorIO(config);
 const result=await replayRestoreQuarantine({...operator,probeLedger:()=>ledger.probe(),inspect:scope=>ledger.inspect(scope)});
 const receipt={...result,verifiedAtUTC:new Date().toISOString(),sourceSHA256:createHash('sha256').update(readFileSync(new URL(import.meta.url))).digest('hex'),providerGate:'PostgREST exposes only empty cg_restore_closed; public PGRST106',webGate:'both production domains return maintenance503',fingerprints:config.expectedFingerprints};
 writeFileSync(args[3],JSON.stringify(receipt,null,2)+'\n',{mode:0o600,flag:'wx'});console.log(JSON.stringify({readyForOperatorReview:true,trafficReleased:false,deletionCompleted:false}));
}catch{console.error('Restore review could not be verified. Maintenance must remain enabled.');process.exitCode=1;}
