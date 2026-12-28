import DeskPage, {type DeskQuery} from "@/components/focus/DeskPage";

export const metadata = { robots: { index: false, follow: false } };

export default async function Page({searchParams}: {searchParams: Promise<DeskQuery>}) {
  return <DeskPage scope="sources" query={await searchParams} />;
}
