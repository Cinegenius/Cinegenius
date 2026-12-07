import {redirect} from 'next/navigation';
import {getCurrentUser} from '@/lib/auth';
import AppManage from '@/components/apps/AppManage';
export const metadata={robots:{index:false,follow:false}};
export default async function ManageAppsPage({searchParams}:{searchParams:Promise<{create?:string|string[]}>}){
 const initialCreate=(await searchParams).create==='1';
 const destination=initialCreate?'/apps/manage?create=1':'/apps/manage';
 if(!await getCurrentUser())redirect(`/sign-in?redirect_url=${encodeURIComponent(destination)}`);
 return <main className="site-container max-w-6xl pb-28 pt-24"><AppManage initialCreate={initialCreate}/></main>;
}
