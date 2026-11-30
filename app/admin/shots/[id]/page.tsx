import ShotReview from '@/components/admin/ShotReview';
export default async function Page({params}:{params:Promise<{id:string}>}){return <ShotReview id={(await params).id}/>}
