"use client";
import {useTranslations} from 'next-intl';
import ListingImageManager,{type Props} from './ListingImageManager';
import {protectedMediaKey} from '@/lib/protected-media';
import {reconcilePhotoChoices} from '@/lib/location-photos';
export default function LocationImageManager({privatePhotos,onPrivacyChange,...props}:Props&{privatePhotos:string[];onPrivacyChange:(photos:string[])=>void}){
 const t=useTranslations('LocationPhotos');
 return <div className="space-y-3"><p className="text-xs leading-5 text-text-muted">{t('choiceHelp')}</p><ListingImageManager {...props} onChange={images=>{onPrivacyChange(reconcilePhotoChoices(props.value,images,privatePhotos));props.onChange(images);}} renderImageOptions={(url,index)=><div className="px-2 pt-2"><label className="block text-xs text-text-secondary">{t('visibility')}<select className="mt-1 min-h-11 w-full min-w-0 rounded-lg border border-border bg-bg-primary px-2 text-xs" aria-label={t('photoChoice',{number:index+1})} disabled={index===0||!protectedMediaKey(url)} value={index>0&&privatePhotos.includes(url)?'private':'public'} onChange={e=>onPrivacyChange(e.target.value==='private'?[...new Set([...privatePhotos,url])]:privatePhotos.filter(x=>x!==url))}><option value="public">{index===0?t('mainPublic'):t('public')}</option><option value="private">{t('private')}</option></select></label>{!protectedMediaKey(url)&&index>0&&<p className="mt-1 text-xs text-text-muted">{t('reupload')}</p>}</div>}/></div>;
}
