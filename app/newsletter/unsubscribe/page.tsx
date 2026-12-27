import { NewsletterAction } from "@/components/NewsletterAction";

export const dynamic = "force-dynamic";

export default function NewsletterUnsubscribePage() {
  return <NewsletterAction mode="unsubscribe" />;
}
