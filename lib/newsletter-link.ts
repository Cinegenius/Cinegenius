export type NewsletterActionData =
  | { mode: "confirm"; token: string }
  | { mode: "unsubscribe"; id: string; proof: string };

// The fragment is available to the browser, but absent from the HTTP request.
export function newsletterLink(base: string, action: NewsletterActionData) {
  const url = new URL(`/newsletter/${action.mode}`, base);
  const fields = action.mode === "confirm"
    ? new URLSearchParams({ token: action.token })
    : new URLSearchParams({ id: action.id, proof: action.proof });
  url.hash = fields.toString();
  return url.toString();
}

export function readNewsletterLink(mode: NewsletterActionData["mode"], url: URL): NewsletterActionData | null {
  const fragment = new URLSearchParams(url.hash.slice(1));
  const legacy = url.searchParams;
  const names = ["id", "proof", "token"];
  const hasAction = (values: URLSearchParams) => names.some(name => values.has(name));
  // Never combine two links or pick one of several competing values.
  if (hasAction(fragment) && hasAction(legacy)) return null;
  const params = hasAction(fragment) ? fragment : legacy;
  if (names.some(name => params.getAll(name).length > 1)) return null;
  if (mode === "confirm") {
    const token = params.get("token");
    if (!token || !/^[A-Za-z0-9_-]{32,128}$/.test(token) || params.has("id") || params.has("proof")) return null;
    return { mode, token };
  }
  const id = params.get("id");
  const proof = params.get("proof");
  if (!id || !/^[a-f0-9-]{36}$/i.test(id) || !proof || !/^[a-f0-9]{64}$/i.test(proof) || params.has("token")) return null;
  return { mode, id, proof };
}
