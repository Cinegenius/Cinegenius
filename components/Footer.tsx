"use client";

import { useState } from "react";
import Link from "next/link";
import { Logo } from "./Logo";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { NewsletterSignup } from "@/components/NewsletterSignup";
import AnalyticsSettingsButton from "@/components/AnalyticsSettingsButton";

// Keep the shared form and its validation intact. Only this placement uses
// an inline email + submit row with consent and feedback at full width.
const newsletterLayout = [
  "min-w-0 py-4 md:py-0 [&>section]:m-0 [&>section]:max-w-none [&>section]:rounded-none [&>section]:border-0 [&>section]:bg-transparent [&>section]:p-0",
  "[&_h4]:text-[14px] [&_h4]:font-semibold [&>section>p]:mt-1 [&>section>p]:text-xs [&>section>p]:leading-snug [&>section>p]:text-[#afb2ab]",
  "[&_form]:mt-2 [&_form]:grid [&_form]:grid-cols-[minmax(0,1fr)_fit-content(45%)] [&_form>*]:m-0",
  "[&_form>input]:col-start-1 [&_form>input]:row-start-1 [&_form>input]:rounded-none [&_form>input]:border-0 [&_form>input]:border-b [&_form>input]:border-[#62665c] [&_form>input]:bg-transparent [&_form>input]:px-0 [&_form>input]:shadow-none [&_form>input:focus]:border-gold",
  "[&_form>button]:col-start-2 [&_form>button]:row-start-1 [&_form>button]:min-w-0 [&_form>button]:gap-1.5 [&_form>button]:rounded-none [&_form>button]:border-b [&_form>button]:border-[#62665c] [&_form>button]:bg-transparent [&_form>button]:px-1 [&_form>button]:text-[13px] [&_form>button]:text-gold [&_form>button:hover]:underline",
  "[&_form>label]:col-span-full [&_form>label]:gap-2 [&_form>label]:pb-0 [&_form>label]:pt-2.5 [&_form>label]:leading-snug [&_form>label]:text-[#c3c5bf] [&_input[type=checkbox]]:size-4",
  "[&_form>p]:col-span-full [&_form>p:not(:empty)]:pt-1.5",
].join(" ");

export default function Footer() {
  const uiText = useTranslations();

  const pathname = usePathname();
  const tf = useTranslations("footer");
  const ai = useTranslations("AiTransparency");
  const rights = useTranslations("ProjectMediaRights");
  const [opened, setOpened] = useState<string | null>(null);
  if (pathname?.startsWith("/dashboard")) return null;

  const columns = [
    {
      titleKey: "col1",
      links: [
        { labelKey: "links_locations", href: "/locations" },
        { labelKey: "links_marketplace", href: "/props" },
        { labelKey: "links_vehicles", href: "/vehicles" },
        { labelKey: "links_customProps", href: "/marketplace/commission" },
      ],
    },
    {
      titleKey: "col2",
      links: [
        { labelKey: "links_filmJobs", href: "/jobs" },
        { labelKey: "links_crewTalent", href: "/creators" },
        { labelKey: "links_postJob", href: "/inserat" },
        { labelKey: "links_projects", href: "/projects/alle" },
        { labelKey: "links_board", href: "/community" },
        { labelKey: "links_news", href: "/news" },
      ],
    },
    {
      titleKey: "col3",
      links: [
        { labelKey: "links_companies", href: "/companies" },
        { labelKey: "links_about", href: "/about" },
        { labelKey: "links_help", href: "/help" },
        { labelKey: "links_trust", href: "/trust" },
        { labelKey: "links_pricing", href: "/pricing" },
      ],
    },
  ];

  return (
    <footer id="site-footer" className="relative z-10 border-t border-white/10 bg-[#111210] pb-[var(--mobile-nav-clearance)] text-[13px] leading-snug text-[#c3c5bf] [overflow-wrap:anywhere] lg:pb-0 [&_a:hover]:text-gold [&_:focus-visible]:outline-2 [&_:focus-visible]:outline-offset-2 [&_:focus-visible]:outline-gold">
      <div className="site-container">
        <div className="grid min-w-0 grid-cols-1 pt-2 md:grid-cols-2 md:gap-x-10 md:gap-y-6 md:py-6 xl:grid-cols-[1fr_2.2fr_1.38fr] xl:gap-x-12 xl:py-8">
          <div className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 pb-3 md:block md:pb-0 md:[&>a:first-child]:-mt-3">
            <Logo />
            <p className="col-span-full row-start-2 max-w-sm text-xs leading-relaxed text-[#afb2ab] md:text-[13px]">{tf("tagline")}</p>
            <a
              href="https://www.instagram.com/cinegenius.co?mdxt=MXZvaG40YWprY2R1bw%3D%3D&utm_source=qr"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center justify-end gap-1.5 text-end text-xs md:justify-start md:text-start md:text-[13px]"
            >
              {tf("links_instagram")} <span className="text-gold" aria-hidden="true">↗</span>
            </a>
          </div>

          <div className="min-w-0 border-b border-white/10 md:col-span-2 md:row-start-2 md:grid md:grid-cols-3 md:gap-x-6 md:border-0 xl:col-span-1 xl:row-start-auto">
            {columns.map((col) => {
              const title = tf(col.titleKey as "col1" | "col2" | "col3");
              const id = `footer-${col.titleKey}`;
              const expanded = opened === id;
              return (
                <section key={id} className="min-w-0 border-t border-white/10 md:border-0">
                  <h4 className="text-sm font-semibold text-[#f3f4ee] md:mb-2">
                    <span className="hidden md:inline">{title}</span>
                    <button type="button" aria-controls={id} aria-expanded={expanded} onClick={() => setOpened(expanded ? null : id)}
                      className="flex min-h-11 w-full items-center justify-between gap-3 text-start md:hidden">
                      {title}
                      <span aria-hidden="true" className="text-lg font-normal leading-none text-gold">{expanded ? "−" : "+"}</span>
                    </button>
                  </h4>
                  <ul id={id} className={`${expanded ? "grid" : "hidden"} grid-cols-2 gap-x-3 pb-2 md:block md:pb-0`}>
                    {col.links.map((link) => (
                      <li key={link.labelKey} className="min-w-0">
                        <Link href={link.href} prefetch={false} onClick={() => setOpened(null)} className="inline-flex min-h-11 items-center py-1 md:min-h-7">
                          {tf(link.labelKey as Parameters<typeof tf>[0])}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
          <div className={newsletterLayout}><NewsletterSignup /></div>
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-white/10 py-3 text-xs text-[#afb2ab] lg:flex-row lg:items-center lg:justify-between lg:gap-x-6">
          <div className="min-w-0">
            <p>{uiText.rich("Ui.text_c2ab105f7984df", { value1: () => (new Date().getFullYear()), value2: () => (tf("rights")) })}</p>
            <Link href="/ki-transparenz" prefetch={false} className="inline-flex min-h-8 items-center">{ai("footerNote")}</Link>
          </div>
          <div className="flex min-w-0 flex-wrap items-center gap-x-4 lg:justify-end [&>*]:inline-flex [&>*]:min-h-9 [&>*]:items-center [&>*]:text-xs [&>*]:text-[#c3c5bf] [&>button:hover]:text-gold">
            <AnalyticsSettingsButton />
            <Link href="/bildrechte" prefetch={false}>{rights("pageTitle")}</Link>
            <Link href="/melden" prefetch={false}>{uiText("PublicReport.footerLink")}</Link>
            {[
              { labelKey: "links_privacy", href: "/datenschutz" },
              { labelKey: "links_terms", href: "/agb" },
              { labelKey: "links_imprint", href: "/impressum" },
            ].map(({ labelKey, href }) => (
              <Link key={labelKey} href={href} prefetch={false}>
                {tf(labelKey as Parameters<typeof tf>[0])}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
