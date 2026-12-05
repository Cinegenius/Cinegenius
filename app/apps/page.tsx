import {preferredBrowsePlace} from '@/lib/browse-preference-server';
import {getTranslations} from 'next-intl/server';
import DirectoryPage from '@/components/DirectoryPage';
import PageHeader from '@/components/PageHeader';
import AppBrowse from '@/components/apps/AppBrowse';
import {appFilters,browseAppDirectory} from '@/lib/app-catalog-server';
export const dynamic='force-dynamic';
export async function generateMetadata(){const t=await getTranslations('Apps');return {title:`${t('title')} | CineGenius`,description:t('subtitle')};}
export default async function AppsPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const [p,t]=await Promise.all([searchParams,getTranslations('Apps')]);const preferred=p.country===undefined?await preferredBrowsePlace().then(r=>r.place?.country??'').catch(()=>''):'';const filters=appFilters({...p,country:p.country??preferred}),data=await browseAppDirectory(filters).catch(()=>null);
 return <DirectoryPage area="apps"><PageHeader badge={t('badge')} title={t('title')} description={t('subtitle')} withBackdrop={false} cta={{href:'/apps/manage',label:t('present')}}/><main className="site-container pb-10"><AppBrowse key={JSON.stringify(filters)} filters={filters} rows={data?.rows??[]} total={data?.total??0} failed={!data} sections={data?.sections??null}/></main></DirectoryPage>;
}
