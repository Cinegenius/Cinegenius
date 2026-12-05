import ContextBackLink from '@/components/ContextBackLink';
import {notFound} from 'next/navigation';
import {getTranslations} from 'next-intl/server';
import DirectoryPage from '@/components/DirectoryPage';
import AppDetail from '@/components/apps/AppDetail';
import {browseApps} from '@/lib/app-catalog-server';
import {appUuid} from '@/lib/app-catalog';
export const dynamic='force-dynamic';
export default async function AppPage({params}:{params:Promise<{id:string}>}){
 const [{id},t]=await Promise.all([params,getTranslations('Apps')]);if(!appUuid(id))notFound();
 const {rows}=await browseApps({id});if(!rows.length)notFound();
 return <DirectoryPage area="apps"><main className="site-container max-w-5xl pb-10 pt-24"><ContextBackLink href="/apps" allowProfileHistory className="mb-3 inline-flex min-h-11 items-center text-gold">← {t('back')}</ContextBackLink><AppDetail app={rows[0]}/></main></DirectoryPage>;
}
