import {publicPageMetadata} from '@/lib/public-page-metadata';
import {getTranslations} from 'next-intl/server';
import DirectoryPage from '@/components/DirectoryPage';
import PageHeader from '@/components/PageHeader';
import AppBrowse from '@/components/apps/AppBrowse';
import {appFilters,browseAppDirectory} from '@/lib/app-catalog-server';
export const dynamic='force-dynamic';
export async function generateMetadata(){const t=await getTranslations('Apps');return publicPageMetadata('/apps',t('title'),t('subtitle'));}
export default async function AppsPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const [p,t]=await Promise.all([searchParams,getTranslations('Apps')]);
 // Start worldwide; only the visitor's explicit filters restrict discovery.
 const filters=appFilters(p),data=await browseAppDirectory(filters,true).catch(()=>null);
 return <DirectoryPage area="apps" publicIndex><PageHeader directoryTitle={t('title')} badge={t('badge')} title={t('title')} description={t('subtitle')} withBackdrop={false} cta={{href:'/apps/manage',label:t('present')}}/><main className="site-container pb-10"><AppBrowse key={filters.q} filters={filters} facets={data?.facets??null} rows={data?.rows??[]} total={data?.total??0} failed={!data} sections={data?.sections??null}/></main></DirectoryPage>;
}
