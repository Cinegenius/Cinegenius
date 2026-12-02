import { getTranslations } from "next-intl/server";
import AdminSetupReminders from "@/components/admin/AdminSetupReminders";
export const dynamic="force-dynamic";
export async function generateMetadata(){const t=await getTranslations("SetupReminders");return{title:t("title"),robots:{index:false,follow:false}};}
export default function Page(){return <AdminSetupReminders/>;}
