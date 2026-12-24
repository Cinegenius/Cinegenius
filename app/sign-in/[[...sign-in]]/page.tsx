import { getTranslations } from "next-intl/server";
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import AuthForm from "@/components/AuthForm";
import { AuthSessionTaskGate } from "@/components/AuthSessionTask";
import { getAuthSwitchDestination, safeAuthRedirect } from "@/lib/auth-redirect";

type SearchParams = Promise<{
  redirect_url?: string | string[];
  redirect?: string | string[];
  recovery?: string;
}>;

export default async function SignInPage({ searchParams }: { searchParams: SearchParams }) {
  const [{ userId }, query] = await Promise.all([auth(), searchParams]);
  const destination = safeAuthRedirect(query.redirect_url ?? query.redirect, "/dashboard", ["/sign-in", "/sign-up"]);
  if (userId) redirect(destination);

  const t = await getTranslations("auth");

  return (
    <div data-web-page="access" className="pt-16 min-h-screen flex items-center justify-center bg-bg-primary px-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <p className="text-xs uppercase tracking-widest text-gold font-semibold mb-2">{t("welcomeBack")}</p>
          <h1 className="font-display text-3xl font-bold text-text-primary">{t("signIn")}</h1>
        </div>
        <AuthSessionTaskGate>
        <AuthForm
          mode="sign-in"
          recovery={query.recovery === "1"}
          destination={destination}
          signUpDestination={getAuthSwitchDestination("sign-up", destination)}
        />
        </AuthSessionTaskGate>
      </div>
    </div>
  );
}
