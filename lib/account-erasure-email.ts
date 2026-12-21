import 'server-only';
import {Resend} from 'resend';
import {getTranslations} from 'next-intl/server';
import {appLocale, DEFAULT_EMAIL_LOCALE} from './i18n/locales';
import {erasureId} from './account-erasure';
import {emailEscape, emailLayout} from './email-layout';

/** Fixed recipient from the verified identity snapshot; no request-supplied addresses. */
export async function sendErasureNotice(id:string,notice:{email?:unknown;locale?:unknown;kind?:unknown}) {
 if(!erasureId(id)||typeof notice.email!=='string'||notice.email.length>254||!/^[^\s@]+@[^\s@]+$/.test(notice.email)
  ||notice.kind!=='active'||!process.env.RESEND_API_KEY)throw new Error('notice_unavailable');
 const locale=appLocale(notice.locale) ?? DEFAULT_EMAIL_LOCALE;
 const t=await getTranslations({locale,namespace:'AccountErasure'});
 const subject=t('mailSubject');
 const paragraphs=[t('mailGreeting'), t('mailActive')];
 const question=t('mailQuestion'), feedback=t('mailFeedback');
 const farewell=t('mailFarewell'), team=t('mailTeam'), receipt=t('receipt',{id});
 const text=[...paragraphs, question+'\n'+feedback, farewell+'\n'+team, receipt+'\nhello@cinegenius.co'].join('\n\n');
 const html=emailLayout(`
  <h1 style="font-size:27px;line-height:1.2;margin:0 0 20px">${emailEscape(subject)}</h1>
  ${paragraphs.map(p=>`<p style="color:#d2d8e2;font-size:16px;line-height:1.55;margin:0 0 16px">${emailEscape(p)}</p>`).join('')}
  <div style="border-inline-start:3px solid #c2f135;padding-inline-start:15px;margin:23px 0;line-height:1.5">
   <strong>${emailEscape(question)}</strong>
   <p style="color:#bdc7d6;font-size:15px;margin:5px 0 0">${emailEscape(feedback)}</p>
  </div>
  <p style="margin:0;font-size:16px;line-height:1.55">${emailEscape(farewell)}<br><strong>${emailEscape(team)}</strong></p>`, {
   locale,title:subject,
   footerHtml:`${emailEscape(receipt)}<br><a dir="ltr" href="mailto:hello@cinegenius.co" style="color:#d2d8e2">hello@cinegenius.co</a>`,
  });
 const result=await new Resend(process.env.RESEND_API_KEY).emails.send({
  from:'CineGenius <hello@cinegenius.co>',to:notice.email,replyTo:'hello@cinegenius.co',
  subject,text,html,
 },{idempotencyKey:'erasure-'+id+'-active'});
 if(result.error||!result.data?.id)throw new Error('notice_unavailable');
}

export async function sendErasureAlert(id:string){
 if(!erasureId(id)||!process.env.RESEND_API_KEY)throw new Error('notice_unavailable');
 const t=await getTranslations({locale:'de',namespace:'AccountErasure'});
 const result=await new Resend(process.env.RESEND_API_KEY).emails.send({from:'CineGenius <hello@cinegenius.co>',to:'hello@cinegenius.co',
  subject:t('adminTitle'),text:t('alert')+'\n\n'+t('receipt',{id})+'\nhttps://www.cinegenius.co/admin/privacy-requests'},
  {idempotencyKey:'erasure-alert-'+id});
 if(result.error||!result.data?.id)throw new Error('notice_unavailable');
}
