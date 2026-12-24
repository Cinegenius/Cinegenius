import { getTranslations } from "next-intl/server";
import PageHeader from "@/components/PageHeader";
import DirectoryPage from "@/components/DirectoryPage";
import ProjectBrowseEntry from "@/components/ProjectBrowseEntry";
import { projectBrowseEntry } from "@/lib/project-browse-entry-server";
import { canonicalProjectCategoryId } from "@/lib/project-category-filter";

export interface CategoryConfig {
  slug: string;
  label: string;
  headline: string;
  highlight: string;
  description: string;
  image: string;
  imagePosition?: string;
  typeKeywords: string[];
  badge: string;
}

export default async function ProjectCategoryPage({ config }: { config: CategoryConfig }) {
  const [t, entry] = await Promise.all([getTranslations(), projectBrowseEntry()]);
  return <DirectoryPage area="projects" publicIndex>
    <PageHeader withBackdrop={false} directoryTitle={config.label} badge={config.badge} title={config.headline} titleHighlight={config.highlight} description={config.description}
      cta={{ label: t("projects.addProject"), href: "/projects/neu" }} ctaSecondary={{ label: t("common.allProjects"), href: "/projects" }} />
    <ProjectBrowseEntry {...entry} category={canonicalProjectCategoryId(config.slug)} />
  </DirectoryPage>;
}
