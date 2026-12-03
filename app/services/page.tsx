import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import ServiceWorkspace from '@/components/services/ServiceWorkspace';
export const metadata={robots:{index:false,follow:false}};
export default async function ServicesPage(){
 if(!await getCurrentUser())redirect('/sign-in?redirect_url=%2Fservices');
 return <main className="site-container pt-24 pb-12"><ServiceWorkspace/></main>;
}
