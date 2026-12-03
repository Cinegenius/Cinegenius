import {redirect} from 'next/navigation';
import {getCurrentUser} from '@/lib/auth';
import CountryAdminWorkspace from '@/components/services/CountryAdminWorkspace';
export const metadata={robots:{index:false,follow:false}};
export default async function CountryAdminPage(){
 if(!await getCurrentUser())redirect('/sign-in?redirect_url=%2Fservices%2Fadmin');
 return <main className="site-container pb-12 pt-24"><CountryAdminWorkspace/></main>;
}
