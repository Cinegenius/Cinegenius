import {redirect} from 'next/navigation';
import {getCurrentUser} from '@/lib/auth';
import AppManage from '@/components/apps/AppManage';
export const metadata={robots:{index:false,follow:false}};
export default async function ReviewAppsPage(){if(!await getCurrentUser())redirect('/sign-in?redirect_url=%2Fservices%2Fapps');return <main className="site-container max-w-6xl pb-28 pt-24"><AppManage review/></main>;}
