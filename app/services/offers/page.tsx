import {redirect} from 'next/navigation';
import {getCurrentUser} from '@/lib/auth';
import ServiceOffers from '@/components/services/ServiceOffers';
export const metadata={robots:{index:false,follow:false}};
export default async function ServiceOffersPage(){
 if(!await getCurrentUser())redirect('/sign-in?redirect_url=%2Fservices%2Foffers');
 return <main className="site-container pt-24 pb-28"><ServiceOffers/></main>;
}
