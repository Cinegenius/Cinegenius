import {Suspense} from 'react';
import {auth} from '@clerk/nextjs/server';
import {redirect} from 'next/navigation';
import WorkTeams from '@/components/work/WorkTeams';
import {canUseWorkspaceBrowser} from '@/lib/workspace-browser-access';
export const metadata={robots:{index:false,follow:false}};
export default async function TeamsPage({searchParams}:{searchParams:Promise<{account?:string}>}) {
  const requested=(await searchParams).account;
  const {userId}=await auth();
  if(!userId)redirect('/sign-in?redirect_url='+encodeURIComponent('/work/teams'+(requested?'?account='+encodeURIComponent(requested):'')));
  // A native presentation is bound to the account it was opened for.
  return <Suspense><WorkTeams key={userId} accountId={userId} accountMatches={!requested||requested===userId} workspaceEnabled={canUseWorkspaceBrowser(userId,process.env.WORKSPACE_BROWSER_USER_IDS)} filesEnabled={process.env.WORK_TEAM_FILES_ENABLED==='true'} documentsEnabled={process.env.WORK_TEAM_DOCUMENTS_ENABLED==='true'} deleteEnabled={process.env.WORK_TEAM_DELETE_ENABLED==='true'&&process.env.WORK_TEAM_CHAT_WRITES_TRACKED==='true'}/></Suspense>;
}
