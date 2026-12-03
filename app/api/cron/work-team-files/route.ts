import { createAppServiceCron } from "@/lib/app-service-cron";
import { cleanupExpiredTeamFileStages } from "@/lib/work-team-file-cleanup";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 150;

const handle = createAppServiceCron("WORK_TEAM_FILES_ENABLED", async () => {
  const { examined, cleaned, failed } = await cleanupExpiredTeamFileStages(20);
  if (![examined, cleaned, failed].every(value => Number.isSafeInteger(value) && value >= 0 && value <= 20) || cleaned + failed > examined) {
    throw new Error("invalid_team_file_cleanup_result");
  }
  return { examined, cleaned, failed };
});
export const GET = handle;
export const HEAD = handle;
