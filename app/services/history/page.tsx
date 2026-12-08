import {Suspense} from 'react';
import AdminWorkBoard from '@/components/admin/AdminWorkBoard';
export const metadata={robots:{index:false,follow:false}};
export default function HistoryPage(){return <Suspense><AdminWorkBoard history/></Suspense>;}
