import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ChevronRight } from "lucide-react";
import DirectoryPage from "@/components/DirectoryPage";
import NavigationIcon from "@/components/NavigationIcon";
import PageHeader from "@/components/PageHeader";
import { NATIVE_NETWORK_ITEMS } from "@/lib/native-app-navigation";
import NativeNetworkPresentation from "@/components/app/NativeNetworkPresentation";

/** Public directory links only; the destination keeps its own access rules. */
export default async function NetworkPage() {
  const [nav, groups] = await Promise.all([getTranslations("nav"), getTranslations("NavigationGroups")]);
  return <NativeNetworkPresentation><DirectoryPage area="jobs">
    <PageHeader badge={nav("discover")} title={nav("network")} description={null} withBackdrop={false} />
    <nav aria-label={nav("network")} className="site-container grid min-w-0 gap-3 py-6 md:grid-cols-3">
      {NATIVE_NETWORK_ITEMS.map(item => <Link key={item.id} href={item.href} prefetch={false}
        className="browse-card flex min-h-24 min-w-0 items-center gap-4 rounded-2xl border border-border bg-bg-secondary p-5 text-text-primary transition-colors hover:border-gold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold">
        <NavigationIcon name={item.icon} size={28} className="shrink-0 text-gold" />
        <span className="min-w-0 flex-1 break-words"><strong className="block text-lg">{nav(item.id)}</strong><span className="mt-1 block text-sm text-text-secondary">{groups(`${item.id}Description`)}</span></span>
        <ChevronRight size={20} aria-hidden="true" className="shrink-0 rtl:rotate-180" />
      </Link>)}
    </nav>
  </DirectoryPage></NativeNetworkPresentation>;
}
