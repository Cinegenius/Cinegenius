import styles from "@/components/PublicDetail.module.css";
import {publicPageMetadata} from '@/lib/public-page-metadata';
import ContextBackLink from '@/components/ContextBackLink';
import {notFound} from 'next/navigation';
import {getTranslations} from 'next-intl/server';
import DirectoryPage from '@/components/DirectoryPage';
import AppDetail from '@/components/apps/AppDetail';
import {browseApps} from '@/lib/app-catalog-server';
import {appUuid} from '@/lib/app-catalog';
import {getCurrentUser} from '@/lib/auth';
import {appProviderHref} from '@/lib/app-provider-server';
export const dynamic='force-dynamic';
export async function generateMetadata({params}:{params:Promise<{id:string}>}){
 const {id}=await params;if(!appUuid(id))notFound();const {rows}=await browseApps({id});if(!rows.length)notFound();
 return publicPageMetadata(`/apps/${rows[0].id}`,rows[0].content.name,rows[0].content.summary);
}

export default async function AppPage({params}:{params:Promise<{id:string}>}){
 const [{id},t]=await Promise.all([params,getTranslations('Apps')]);if(!appUuid(id))notFound();
 const [{rows},user]=await Promise.all([browseApps({id}),getCurrentUser()]);if(!rows.length)notFound();
 const providerHref=await appProviderHref(rows[0],user?.userId??null);
 return <DirectoryPage area="apps"><main className={`site-container max-w-5xl pb-10 pt-24 ${styles.app}`}><ContextBackLink href="/apps" allowProfileHistory className="mb-3 inline-flex min-h-11 items-center text-gold">← {t('back')}</ContextBackLink><AppDetail app={rows[0]} providerHref={providerHref}/></main></DirectoryPage>;
}
