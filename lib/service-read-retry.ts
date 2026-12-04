/** Only retry an explicitly aborted busy read. Writes and actual denials run once. */
export async function serviceReadRetry<T extends { error: { code: string; message?: string } | null }>(
  read: boolean,
  query: () => PromiseLike<T>,
): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    const result = await query();
    if (!read || result.error?.code !== '55P03' || result.error.message !== 'service_busy' || attempt >= 2) return result;
    await new Promise(resolve => setTimeout(resolve, 100 * (attempt + 1)));
  }
}
