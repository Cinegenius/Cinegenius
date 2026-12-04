import {preferredBrowsePlace} from '@/lib/browse-preference-server';
import {browseApps} from '@/lib/app-catalog-server';
import HomeAppsSection from './HomeAppsSection';
export default async function HomeApps(){
 // No invented products and no recurring browser fetches when the rail moves.
 const country=await preferredBrowsePlace().then(r=>r.place?.country??'').catch(()=>'');
 const data=await browseApps({limit:3,country}).catch(()=>null);
 return <HomeAppsSection rows={data?.rows??[]}/>;
}
