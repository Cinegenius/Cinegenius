import {auth} from '@clerk/nextjs/server';
import {redirect} from 'next/navigation';
import {getTranslations} from 'next-intl/server';
import Link from 'next/link';
import BrowserWorkspace from '@/components/workspace/BrowserWorkspace';
import {canUseWorkspaceBrowser} from '@/lib/workspace-browser-access';
import {teamDocumentFeatureFormats} from '@/lib/work-team-document-content';

export const dynamic='force-dynamic';
export async function generateMetadata(){const t=await getTranslations('BrowserWorkspace');return {title:t('brand'),robots:{index:false,follow:false}};}
export default async function WorkspacePage() {
  const {userId}=await auth();
  if(!userId)redirect('/sign-in?redirect_url='+encodeURIComponent('/work'));
  if(!canUseWorkspaceBrowser(userId,process.env.WORKSPACE_BROWSER_USER_IDS)){
    const t=await getTranslations('BrowserWorkspace');
    return <section className="mx-auto max-w-xl px-6 py-16"><h1 className="text-2xl font-semibold">{t('brand')}</h1><p className="my-5 text-text-muted">{t('notEnabled')}</p><Link className="inline-flex min-h-11 items-center text-accent" href="/dashboard">{t('backToAccount')}</Link></section>;
  }
  return <BrowserWorkspace accountId={userId} formats={teamDocumentFeatureFormats()}/>;
}
