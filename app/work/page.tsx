import {auth} from '@clerk/nextjs/server';
import {redirect} from 'next/navigation';
import {getTranslations} from 'next-intl/server';
import WorkWorkspaceSurface from '@/components/workspace/WorkWorkspaceSurface';
import {canUseWorkspaceBrowser} from '@/lib/workspace-browser-access';
import {teamDocumentFeatureFormats} from '@/lib/work-team-document-content';

export const dynamic='force-dynamic';
export async function generateMetadata(){const t=await getTranslations('BrowserWorkspace');return {title:t('brand'),robots:{index:false,follow:false}};}
export default async function WorkspacePage() {
  const {userId}=await auth();
  if(!userId)redirect('/sign-in?redirect_url='+encodeURIComponent('/work'));
  // The document service authorizes registered accounts independently. Explicit
  // legacy links retain the existing pilot gate; presentation grants no rights.
  return <WorkWorkspaceSurface accountId={userId} formats={teamDocumentFeatureFormats()} legacyEnabled={canUseWorkspaceBrowser(userId,process.env.WORKSPACE_BROWSER_USER_IDS)}/>;
}
