import {Suspense} from 'react';
import AdminWorkBoard from '@/components/admin/AdminWorkBoard';
export const metadata={robots:{index:false,follow:false}};
export default function TasksPage(){return <Suspense><AdminWorkBoard/></Suspense>;}
