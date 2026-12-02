import "server-only";
import { getTranslations } from "next-intl/server";
import { Resend } from "resend";
import { emailLayout, emailButton } from "@/lib/email-layout";
import { safeReminderResumePath, type ReminderTemplate } from "@/lib/setup-reminder-policy";

const FROM = "CineGenius <noreply@cinegenius.co>";
const REPLY_TO = "cinegenius.co@gmail.com";
const ORIGIN = "https://www.cinegenius.co";
export type SetupReminderEmail = { from: string; to: string; replyTo: string; subject: string; html: string; text: string; href: string };
const escape = (text: string) => text.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
export function isSetupReminderEmail(value: unknown): value is SetupReminderEmail {
  if (!value || typeof value !== "object") return false;
  const p = value as SetupReminderEmail;
  return p.from === FROM && p.replyTo === REPLY_TO && typeof p.to === "string" && p.to.length <= 320 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.to)
    && typeof p.subject === "string" && p.subject.length > 0 && p.subject.length <= 160 && !/[\r\n]/.test(p.subject)
    && typeof p.html === "string" && p.html.length < 50000 && typeof p.text === "string" && p.text.length < 10000 && safeReminderResumePath(p.href);
}
export async function buildSetupReminderEmail(to: string, href: string, token: string, template: ReminderTemplate): Promise<SetupReminderEmail> {
  if (!safeReminderResumePath(href) || !/^[a-f0-9]{64}$/.test(token)) throw new Error("invalid_reminder");
  const t = await getTranslations({ locale: "en", namespace: "SetupReminderMail" });
  const resume = new URL(href, ORIGIN).toString();
  // Fragment keeps the bearer token out of page/server access logs and referrers. GET never unsubscribes.
  const unsubscribe = `${ORIGIN}/reminders/unsubscribe#token=${token}`;
  const html = emailLayout(`<h1>${escape(template.subject)}</h1><p style="white-space:pre-line;line-height:1.6">${escape(template.body)}</p>${emailButton(escape(t("resume")),resume)}<p>${escape(t("signIn"))}</p><p><a href="${unsubscribe}">${escape(t("stop"))}</a></p>`,
    { locale: "en", title: template.subject, siteUrl: ORIGIN, footerHtml: escape(t("footer")) });
  const email = { from: FROM, to, replyTo: REPLY_TO, subject: template.subject, html, href,
    text: [template.subject,template.body,`${t("resume")}: ${resume}`,t("signIn"),`${t("stop")}: ${unsubscribe}`,t("footer")].join("\n\n") };
  if (!isSetupReminderEmail(email)) throw new Error("invalid_reminder");
  return email;
}
export async function sendSetupReminderEmail(payload: SetupReminderEmail, key: string) {
  if (!process.env.RESEND_API_KEY || !isSetupReminderEmail(payload)) throw new Error("mail_unavailable");
  const { from,to,replyTo,subject,html,text } = payload;
  const mail = { from,to,replyTo,subject,html,text };
  const result = await new Resend(process.env.RESEND_API_KEY).emails.send(mail,{ idempotencyKey: key, signal: AbortSignal.timeout(10000) });
  if (result.error || !result.data?.id) throw new Error("mail_unavailable");
  return result.data.id;
}
