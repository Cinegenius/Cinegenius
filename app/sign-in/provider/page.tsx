import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { AuthSessionTaskGate } from "@/components/AuthSessionTask";
import ProviderReturn from "@/components/ProviderReturn";
import { isSocialStrategy } from "@/lib/auth-options";
import { getAuthSwitchDestination, safeAuthRedirect } from "@/lib/auth-redirect";

export default async function ProviderPage({ searchParams }: {
  searchParams: Promise<{ provider?: string | string[]; redirect_url?: string | string[] }>;
}) {
  const [{ userId }, query] = await Promise.all([auth(), searchParams]);
  const destination = safeAuthRedirect(query.redirect_url, "/dashboard", ["/sign-in", "/sign-up"]);
  if (userId) redirect(destination);
  if (!isSocialStrategy(query.provider)) redirect(getAuthSwitchDestination("sign-in", destination));

  return <div className="flex min-h-screen items-center justify-center bg-bg-primary px-4 py-24">
    <div className="w-full max-w-md">
      <AuthSessionTaskGate><ProviderReturn provider={query.provider} destination={destination} /></AuthSessionTaskGate>
    </div>
  </div>;
}
