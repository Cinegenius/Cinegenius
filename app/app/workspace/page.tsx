import {auth} from '@clerk/nextjs/server';
import WorkspaceEntry from '@/components/workspace/WorkspaceEntry';
import BrowserWorkspace from '@/components/workspace/BrowserWorkspace';
import {canUseWorkspaceBrowser} from '@/lib/workspace-browser-access';
import {teamDocumentFeatureFormats} from '@/lib/work-team-document-content';

/** Native tools keep their existing independent account checks and protected local files. */
export default async function WorkspaceEntryPage() {
  const {userId}=await auth();
  const browser=userId&&canUseWorkspaceBrowser(userId,process.env.WORKSPACE_BROWSER_USER_IDS)?<BrowserWorkspace accountId={userId} formats={teamDocumentFeatureFormats()}/>:null;
  return <WorkspaceEntry browser={browser}/>;
}
