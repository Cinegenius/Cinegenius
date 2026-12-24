import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import PageHeader from "@/components/PageHeader";
import DirectoryPage from "@/components/DirectoryPage";
import ProjectBrowseEntry from "@/components/ProjectBrowseEntry";
import { projectBrowseEntry } from "@/lib/project-browse-entry-server";

export const revalidate = 300;
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Metadata");
  return { alternates: { canonical: "https://www.cinegenius.co/projects" }, title: t("m_df87bfa7519b"), description: t("m_766022476504") };
}

export default async function ProjectsPage() {
  const projectsPromise = projectBrowseEntry();
  const t = await getTranslations("projects");
  const entry = await projectsPromise;
  const nav = await getTranslations("nav");
  return <DirectoryPage area="projects" publicIndex>
    <PageHeader withBackdrop={false} directoryTitle={nav("productions")} simpleTitle={nav("productions")} simpleDescription={t("simpleIntro")} badge={t("badge")} title={t("titleLead")} titleHighlight={t("titleHighlight")} nativeTitle={t("title")} description={t("browseIntro")} cta={{ label: t("addProject"), href: "/projects/neu" }} />
    <ProjectBrowseEntry {...entry} />
  </DirectoryPage>;
}
