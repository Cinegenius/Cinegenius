import {createAppServiceCron} from '@/lib/app-service-cron';
import {runTeamFilePurgeSlice} from '@/lib/work-team-file-purge-worker';
import {runWorkingExpiredCleanupSlice} from '@/lib/work-team-working-cleanup';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export const maxDuration=150;
const handle=createAppServiceCron('WORK_TEAM_FILES_PURGE_CRON_ENABLED',async()=>{
 const purge=await runTeamFilePurgeSlice();
 // Accepted user purges have priority. Keep this same bounded cron slice below
 // its existing budget instead of appending another unbounded provider loop.
 return purge.state==='idle'?{...purge,expiredTransfer:await runWorkingExpiredCleanupSlice()}:purge;
});
export const GET=handle;
export const HEAD=handle;
