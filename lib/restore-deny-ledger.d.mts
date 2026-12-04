export type RestoreScope={kind:'account'|'team';id:string}|{kind:'file'|'folder';id:string;teamID:string};
export type RestoreIO={readFresh:(path:string)=>Promise<Buffer|null>;writeImmutable:(path:string,bytes:Uint8Array)=>Promise<void>};
export type RestoreProof={version:1;state:'recorded';ledgerID:string;projectID:string;scopeKind:string;subjectHash:string;contentSHA256:string};
export class RestoreLedgerUnavailable extends Error {}
export function createRestoreDenyLedger(config:{ledgerID:string;projectID:string;hmacKey:Buffer},io:RestoreIO):Readonly<{probe:()=>Promise<void>;inspect:(scope:RestoreScope)=>Promise<{state:'none'|'recorded';subjectHash:string}>;recordIntent:(scope:RestoreScope)=>Promise<RestoreProof>;recordMany:(scopes:RestoreScope[])=>Promise<RestoreProof[]>;identityForProvisioning:()=>{path:string;bytes:Buffer}}>;
export function createPrivateBlobRestoreIO(sdk:Pick<typeof import('@vercel/blob'),'get'|'put'>,config:{token:string;expectedOrigin:string;timeoutMs?:number}):RestoreIO;
