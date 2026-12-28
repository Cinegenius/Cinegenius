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
