/** Only public destinations. No payee address, prefilled amount, tracker or redirect URL. */
export function focusPayPal(value: string): string | null {
  const match = /^https:\/\/(?:www\.)?paypal\.me\/([a-z0-9]{1,20})\/?$/i.exec(value.trim());
  return match ? "https://paypal.me/" + match[1] : null;
}

const campaigns = new Map([
  ["kickstarter.com", /^\/projects\/[\w-]+\/[\w-]+\/?$/],
  ["startnext.com", /^\/(?:[a-z]{2}\/)?[\w-]+\/?$/],
  ["indiegogo.com", /^\/projects\/[\w-]+\/?$/],
  ["seedandspark.com", /^\/fund\/[\w-]+\/?$/],
]);

export function focusCampaign(value: string): string | null {
  const input = value.trim();
  if (input.length > 512) return null;
  const match = /^https:\/\/(?:www\.)?([a-z.]+)(\/[\w/-]+)$/i.exec(input);
  if (!match || !campaigns.get(match[1].toLowerCase())?.test(match[2])) return null;
  return new URL(input).href;
}

// The destination comes from the current publication, never a client-supplied
// account. After signing in, resolve it again with the viewer's block rules.
export function focusAuthorPath(id:string,action:"profil"|"kontakt",viewer:string|null,author:unknown) {
  if(!author || typeof author!=="object") return null;
  if(action==="kontakt") {
    if(!viewer) return "/sign-in?redirect_url="+encodeURIComponent("/spotlight/"+id+"/kontakt");
    if("recipient" in author && typeof author.recipient==="string" && author.recipient!==viewer &&
      /^[a-zA-Z0-9_-]{1,128}$/.test(author.recipient)) return "/messages?to="+encodeURIComponent(author.recipient);
  }
  return "profile_key" in author && typeof author.profile_key==="string" && /^[a-zA-Z0-9_-]{1,128}$/.test(author.profile_key)
    ? "/profile/"+encodeURIComponent(author.profile_key) : null;
}
