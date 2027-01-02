import { Mail } from "lucide-react";
import { useTranslations } from "next-intl";
import { serviceName, type ServiceKey } from "@/lib/managed-services";

export default function DirectoryServiceNotice({ service }: { service: ServiceKey }) {
  const t = useTranslations();
  const name = `CineGenius ${t(`ManagedServices.${service}`)}`;

  return (
    <p className="directory-service-notice site-container hidden">
      <span>
        {t.rich(`DirectoryService.${service}`, {
          service: name,
          name: chunks => <strong><bdi>{chunks}</bdi></strong>,
        })}
      </span>
      <a href={`mailto:hello@cinegenius.co?subject=${encodeURIComponent(serviceName(service))}`}>
        <Mail size={16} aria-hidden="true" />
        {t("DirectoryService.email")}
      </a>
    </p>
  );
}
