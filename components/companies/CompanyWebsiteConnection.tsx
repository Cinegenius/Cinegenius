'use client';
import {useAuth} from '@clerk/nextjs';
import WebsiteConnection from '@/components/schools/WebsiteConnection';
export default function CompanyWebsiteConnection({accountId,companyId,website,published}:{accountId:string;companyId:string;website:string;published:boolean}) {
 const {userId,isLoaded}=useAuth();
 if(!isLoaded||userId!==accountId)return null;
 return <WebsiteConnection key={`${userId}:${companyId}:${website}:${published}`} companyId={companyId} website={website} approved={published}/>;
}
