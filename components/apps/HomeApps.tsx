import {browseApps} from '@/lib/app-catalog-server';
import HomeAppsSection from './HomeAppsSection';
export default async function HomeApps(){
 // No invented products and no recurring browser fetches when the rail moves.
 // Discover approved apps worldwide; availability is a manual catalog filter.
 const data=await browseApps({limit:3}).catch(()=>null);
 return <HomeAppsSection rows={data?.rows??[]}/>;
}
