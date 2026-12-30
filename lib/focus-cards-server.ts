import "server-only";
import {focusKinds, type FocusPublic} from "./focus";
import {focusCard, type FocusCard} from "./focus-browse";
import {focusEdition} from "./focus-editions";
import {focusPortrait} from "./focus-portrait-server";
import {profilePhotoCrop} from "./profile-photo";
import {protectedMediaKey, protectedMediaUrl} from "./protected-media";

/** Only call with the publications already visible to this viewer. */
export async function focusCards(items: readonly FocusPublic[], locale: string, roleLabel: (id: string) => string): Promise<FocusCard[]> {
  return Promise.all(items.map(async entry => {
    const card = focusCard(focusEdition(entry, locale), roleLabel);
    if (!entry.editorial || !focusKinds(entry).includes("self")) return card;

    // A portrait has independent visibility. Never substitute an example of the author's work.
    const portrait = await focusPortrait(entry.id, locale).catch(() => null);
    if (!portrait || typeof portrait.image !== "string") return card;
    const key = protectedMediaKey(portrait.image);
    if (!key || protectedMediaUrl(key) !== portrait.image) return card;
    return {...card, authorPhoto: {src: portrait.image, focalPoint: {card: profilePhotoCrop(portrait.focalPoint)}}};
  }));
}
