import 'server-only';
import {get,put} from '@vercel/blob';
import {createRestoreDenyLedger,createPrivateBlobRestoreIO,type RestoreScope} from './restore-deny-ledger.mjs';
/** A dedicated private store and identity, never auto-created or replaced here.
 * Missing configuration/readback makes deletion unavailable, not best-effort. */
export function appRestoreLedger(){
 const ledgerID=process.env.APP_RESTORE_LEDGER_ID??'',projectID=process.env.APP_RESTORE_LEDGER_PROJECT_ID??'',hex=process.env.APP_RESTORE_LEDGER_HMAC_KEY??'';
 if(!/^[a-f0-9]{64}$/.test(hex))throw Error('restore_ledger_unavailable');
 return createRestoreDenyLedger({ledgerID,projectID,hmacKey:Buffer.from(hex,'hex')},createPrivateBlobRestoreIO({get,put},{token:process.env.APP_RESTORE_LEDGER_TOKEN??'',expectedOrigin:process.env.APP_RESTORE_LEDGER_ORIGIN??''}));
}
export async function recordAppRestoreIntents(scopes:RestoreScope[]){return appRestoreLedger().recordMany(scopes);}
