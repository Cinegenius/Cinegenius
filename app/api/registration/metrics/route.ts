import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rateLimit";
import { registrationDays, REGISTRATION_STEPS } from "@/lib/registration-daily";
import { trustedMutationOrigin } from "@/lib/request-origin";

function done(status: number) {
  return new Response(null, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request) {
  const headers = request.headers;
  if (headers.get("x-analytics-consent") !== "accepted" || !trustedMutationOrigin({
    requestUrl: request.url, origin: headers.get("origin"), referer: null,
    development: process.env.NODE_ENV === "development", deploymentHost: process.env.VERCEL_URL,
  })) return done(403);

  // No JSON, query parameters, identifiers or caller-supplied increments.
  const day = headers.get("x-registration-day");
  const step = headers.get("x-registration-step");
  if (!day || !registrationDays().slice(0, 2).includes(day) || !REGISTRATION_STEPS.some(key => key === step) ||
      new URL(request.url).search || headers.has("transfer-encoding") || Number(headers.get("content-length")) !== 0) {
    return done(400);
  }
  try {
    if (request.body && !(await request.body.getReader().read()).done) return done(400);
    // The proxy already limits bursts. This additional shared quota stores no visitor key.
    if (!(await rateLimit("registration-daily", 300, 60)).allowed) return done(429);
    const { error } = await db.rpc("increment_registration_daily", { p_day: day, p_step: step })
      .abortSignal(AbortSignal.timeout(5_000));
    return done(error ? 503 : 204);
  } catch {
    return done(503);
  }
}
