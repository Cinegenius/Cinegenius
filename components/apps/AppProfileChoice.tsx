'use client';
import {useEffect,useState} from 'react';
import {useTranslations} from 'next-intl';
import BrowseSelect from '@/components/BrowseSelect';
import type {AppProfileAssociation} from '@/lib/app-catalog';
import type {AppCall} from './AppEditor';

type CompanyChoice={id:string;name:string;published:boolean};
export default function AppProfileChoice({value,onChange,call,disabled}:{value:AppProfileAssociation|undefined;onChange:(value:AppProfileAssociation)=>void;call:AppCall;disabled:boolean}){
 const t=useTranslations('Apps');
 const [companies,setCompanies]=useState<CompanyChoice[]>([]);
 const [state,setState]=useState<'loading'|'ready'|'error'>('loading');
 const [attempt,setAttempt]=useState(0);
 useEffect(()=>{
  let active=true;
  void call({action:'profileOptions'}).then(result=>{
   const data=result as {companies:CompanyChoice[]};
   if(!Array.isArray(data.companies))throw new Error('invalid_options');
   if(active){setCompanies(data.companies);setState('ready');}
  }).catch(()=>{if(active)setState('error');});
  return()=>{active=false;};
 },[call,attempt]);
 const selection=value?.kind==='company'?value.companyId:value?.kind==='person'?'person':'none';
 const unavailable=value?.kind==='company'&&!companies.some(c=>c.id===value.companyId);
 const options=[{value:'person',label:t('profileLink.person')},{value:'none',label:t('profileLink.none')},...companies.map(c=>({value:c.id,label:t('profileLink.company',{name:c.name})})),...(unavailable?[{value:selection,label:t(state==='ready'?'profileLink.unavailable':'loading')}]:[])];
 return <fieldset disabled={disabled} className="min-w-0 space-y-2">
  <label htmlFor="app-profileAssociation" className="block text-sm">{t('profileLink.label')}</label>
  <BrowseSelect id="app-profileAssociation" label={t('profileLink.label')} value={selection} options={options} disabled={disabled} onChange={v=>onChange(v==='none'?null:v==='person'?{kind:'person'}:{kind:'company',companyId:v})}/>
  <p className="text-sm text-text-muted">{t('profileLink.help')}</p>
  {state==='loading'&&<p role="status" className="text-sm text-text-muted">{t('loading')}</p>}
  {state==='error'&&<div role="alert" className="text-sm"><p>{t('profileLink.loadError')}</p><button type="button" className="min-h-11 text-gold" onClick={()=>{setState('loading');setAttempt(n=>n+1);}}>{t('retry')}</button></div>}
  {state==='ready'&&unavailable&&<p role="alert" className="text-sm text-text-secondary">{t('profileLink.unavailable')}</p>}
 </fieldset>;
}
