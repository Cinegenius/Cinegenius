import {notFound} from 'next/navigation';
import AdminWorkBoard from '@/components/admin/AdminWorkBoard';
import {COUNTRY_ADMIN_KINDS} from '@/lib/country-admin';
export const metadata={robots:{index:false,follow:false}};
export default async function Page({params}:{params:Promise<{kind:string;id:string}>}){
 const detail=await params;
 if(![...COUNTRY_ADMIN_KINDS,'case'].includes(detail.kind as never))notFound();
 return <AdminWorkBoard detail={detail}/>;
}
