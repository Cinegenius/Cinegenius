import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { hasCompanyCapability } from '@/lib/company-access';
import { trustedMutationOrigin } from '@/lib/request-origin';
import { GenieError } from '@/lib/genie-server';
import { catalogSuggestions, readCatalogAssistRequest } from '@/lib/company-catalog-assist-server';

export const runtime = 'nodejs';
export const maxDuration = 30;

const headers = {
  'Cache-Control': 'private, no-store, max-age=0',
  'CDN-Cache-Control': 'no-store',
  'Vercel-CDN-Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
};
const fail = (error: 'invalid' | 'unavailable' | 'limited', status: number) =>
  NextResponse.json({ error }, { status, headers });

export async function POST(request: Request) {
  if (!trustedMutationOrigin({
    requestUrl: request.url, origin: request.headers.get('origin'), referer: request.headers.get('referer'),
    development: process.env.NODE_ENV !== 'production', deploymentHost: process.env.VERCEL_URL,
  })) return fail('invalid', 403);
  try {
    const auth = await requireAuth();
    if (auth instanceof NextResponse) return fail('unavailable', 401);
    const input = await readCatalogAssistRequest(request);
    if (input.account !== auth.userId || !await hasCompanyCapability(input.company_id, auth.userId, 'edit_offers')) {
      return fail('unavailable', 403);
    }
    const suggestions = await catalogSuggestions(request.signal, auth.userId, input.kind, input.labels);
    return NextResponse.json({ suggestions }, { headers });
  } catch (error) {
    if (error instanceof GenieError) {
      if (error.code === 'invalid_request') return fail('invalid', error.status);
      if (error.code === 'rate_limited') return fail('limited', 429);
    }
    return fail('unavailable', 503);
  }
}
