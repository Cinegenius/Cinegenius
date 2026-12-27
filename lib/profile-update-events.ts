import { validProfileFocalPoint, type ProfileFocalPoint } from "./profile-cover";

export const PROFILE_UPDATED_EVENT = "cinegenius:profile-updated";
const PROFILE_UPDATED_STORAGE_KEY = "cg-profile-updated-event";

export type ProfileUpdatedDetail = {
  userId?: string;
  displayName?: string;
  avatarUrl?: string | null;
  previousAvatarUrl?: string | null;
  focalPoint?: ProfileFocalPoint | null;
};

function isProfileUpdatedDetail(value: unknown): value is ProfileUpdatedDetail {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const detail = value as ProfileUpdatedDetail;
  return typeof detail.userId === "string"
    && (detail.avatarUrl === undefined || detail.avatarUrl === null || typeof detail.avatarUrl === "string")
    && (detail.previousAvatarUrl === undefined || detail.previousAvatarUrl === null || typeof detail.previousAvatarUrl === "string")
    && (detail.focalPoint === undefined || validProfileFocalPoint(detail.focalPoint))
    && (detail.displayName === undefined || typeof detail.displayName === "string");
}

let channel: BroadcastChannel | undefined;
let subscribers = 0;

function removeLegacyProfileEvent() {
  try { localStorage.removeItem(PROFILE_UPDATED_STORAGE_KEY); } catch { /* Storage may be disabled. */ }
}

function profileChannel() {
  try {
    if (window.BroadcastChannel) channel ??= new window.BroadcastChannel(PROFILE_UPDATED_EVENT);
  } catch { /* Same-tab updates still work when cross-tab messaging is blocked. */ }
  return channel;
}

function closeWhenIdle() {
  if (!subscribers) { channel?.close(); channel = undefined; }
}

export function publishProfileUpdated(detail: ProfileUpdatedDetail): void {
  if (typeof window === "undefined" || !detail.userId) return;
  removeLegacyProfileEvent();
  window.dispatchEvent(new CustomEvent<ProfileUpdatedDetail>(PROFILE_UPDATED_EVENT, { detail }));
  // One channel per document prevents a second delivery to the sending tab.
  try { profileChannel()?.postMessage(detail); } catch { /* Best effort across tabs. */ }
  finally { closeWhenIdle(); }
}

export function subscribeToProfileUpdated(listener: (detail: ProfileUpdatedDetail) => void): () => void {
  if (typeof window === "undefined") return () => {};
  removeLegacyProfileEvent();
  const onLocalUpdate = (event: Event) => {
    const detail = (event as CustomEvent<ProfileUpdatedDetail>).detail;
    if (isProfileUpdatedDetail(detail)) listener(detail);
  };
  const onCrossTabUpdate = (event: MessageEvent<unknown>) => {
    if (isProfileUpdatedDetail(event.data)) listener(event.data);
  };
  const onLegacyWrite = (event: StorageEvent) => {
    if (event.key === PROFILE_UPDATED_STORAGE_KEY && event.newValue) removeLegacyProfileEvent();
  };
  const current = profileChannel();
  subscribers++;
  window.addEventListener(PROFILE_UPDATED_EVENT, onLocalUpdate);
  window.addEventListener("storage", onLegacyWrite);
  current?.addEventListener("message", onCrossTabUpdate);
  return () => {
    window.removeEventListener(PROFILE_UPDATED_EVENT, onLocalUpdate);
    window.removeEventListener("storage", onLegacyWrite);
    current?.removeEventListener("message", onCrossTabUpdate);
    subscribers--;
    closeWhenIdle();
  };
}
