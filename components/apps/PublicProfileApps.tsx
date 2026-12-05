import {profileApps,type AppProfileTarget} from '@/lib/app-profile-server';
import ProfileAppCards from './ProfileAppCards';

export default async function PublicProfileApps(props:AppProfileTarget){
 let result:Awaited<ReturnType<typeof profileApps>>;
 try{
  result=await profileApps(props);
 }catch{
  // An optional catalog section must not break the person's/company's profile.
  console.error('Profile apps unavailable');
  return null;
 }
 return result.rows.length?<ProfileAppCards {...result}/>:null;
}
