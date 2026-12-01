"use client";

import Image from "@/components/MediaImage";
import { useEffect, useRef, useState } from "react";
import { Building2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { companyLogoBackground, loadedCompanyLogoSurface, type CompanyLogoSurface, type CompanyLogoBackground } from "@/lib/company-logo-background";

type Props = { src?: string | null; name: string; className?: string; background?: CompanyLogoBackground };

/** Full original logo; new source means fresh image/error/contrast state. */
export default function CompanyLogo(props: Props) {
  return <CompanyLogoImage key={props.src || ""} {...props} />;
}

function CompanyLogoImage({ src, name, className = "", background = "auto" }: Props) {
  const uiText = useTranslations();
  const [failed, setFailed] = useState(false);
  const [automaticSurface, setAutomaticSurface] = useState<CompanyLogoSurface>("neutral");
  const loaded = useRef<HTMLImageElement | null>(null);
  const sampled = useRef(false);
  const choice = companyLogoBackground(background);
  const surface = !src || failed ? "none" : choice === "auto" ? automaticSurface : choice;

  useEffect(() => {
    if (choice === "auto" && loaded.current && !sampled.current) {
      sampled.current = true;
      setAutomaticSurface(loadedCompanyLogoSurface(loaded.current));
    }
  }, [choice]);

  return <div data-logo-surface={surface} className={`company-logo flex min-w-0 max-w-full items-center justify-center ${className}`}>
    {src && !failed ? (
      <Image src={src} alt={name} width={640} height={320}
        sizes="(max-width: 640px) 90vw, 384px"
        className="h-full w-full min-w-0 object-contain p-0.5"
        onLoad={event => {
          loaded.current = event.currentTarget;
          if (choice === "auto" && !sampled.current) {
            sampled.current = true;
            setAutomaticSurface(loadedCompanyLogoSurface(event.currentTarget));
          }
        }}
        onError={() => setFailed(true)} />
    ) : (
      <span role="img" aria-label={uiText("Ui.text_07646f280d60c1", { value1: String(name) })} className="flex h-full w-full items-center justify-center text-text-muted">
        <Building2 size={36} strokeWidth={1.5} />
      </span>
    )}
  </div>;
}
