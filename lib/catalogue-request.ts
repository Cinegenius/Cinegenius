/** Keep typed terms out of suggestion URLs, including incomplete input. */
export function requestCatalogue(q: string, type = "all", signal?: AbortSignal) {
  return fetch("/api/search", {
    method: "POST", credentials: "same-origin", cache: "no-store", referrerPolicy: "origin",
    headers: { "Content-Type": "application/json" }, body: JSON.stringify({ q, type }), signal,
  });
}
