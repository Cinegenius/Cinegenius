import {createAppServiceCron} from '@/lib/app-service-cron';
import {runTeamFilePurgeSlice} from '@/lib/work-team-file-purge-worker';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export const maxDuration=150;
const handle=createAppServiceCron('WORK_TEAM_FILES_PURGE_CRON_ENABLED',runTeamFilePurgeSlice);
export const GET=handle;
export const HEAD=handle;
