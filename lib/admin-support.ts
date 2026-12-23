import "server-only";

import { db } from "@/lib/db";
import { clerkClient } from "@clerk/nextjs/server";
import { getTranslations } from "next-intl/server";
import { hasProfileBasics, requiredSetupDestination, type SetupProgress } from "@/lib/profile-setup-flow";
import { parseStartedOfferId } from "@/lib/admin-started-offers";
import { loadStartedOffers } from "@/lib/admin-started-offers-server";
export { fillSupportTemplate, validateSupportTemplateBody } from "@/lib/support-message-templates";

export type AdminSupportTargetType = "profile" | "company" | "listing" | "started_offer";
export type AdminSupportTarget = {
  targetType: "profile" | "company" | "location" | "marketplace";
  targetId: string; targetLabel: string; editUrl: string; recipientUserId: string;
  recipientName: string; recipientProfileUrl: string | null; recipientAvatarUrl: string | null;
  firstName: string | null; companyName: string | null; listingTitle: string | null;
  missingFields: string[]; isDraft: boolean;
  setupIncomplete?: boolean;
  startedOffer?: boolean;
};
export class SupportTargetError extends Error {
  constructor(message: string, public status = 404) { super(message); }
}

export async function resolveAdminSupportTarget(
  type: AdminSupportTargetType, id: string, adminUserId: string,
): Promise<AdminSupportTarget> {
  const responseText = await getTranslations();
  const supportText = await getTranslations({ locale: "en", namespace: "SupportMessageCopy" });
  const supportKind = await getTranslations({ locale: "en", namespace: "AdminStartedOffers" });
  if (type === "started_offer") {
    const t = await getTranslations("AdminStartedOffers");
    const parsed = parseStartedOfferId(id);
    if (!parsed) throw new SupportTargetError(t("unavailable"), 400);
    let member;
    try { member = await (await clerkClient()).users.getUser(parsed.userId); }
    catch { throw new SupportTargetError(t("unavailable"), 404); }
    const offer = (await loadStartedOffers([member])).find(candidate => candidate.id === id);
    if (!offer) throw new SupportTargetError(t("unavailable"), 409);
    const name = offer.accountName || [member.firstName, member.lastName].filter(Boolean).join(" ").trim();
    const label = offer.title || supportText("untitled");
    const target = finishTarget({
      targetType: ["company", "location", "marketplace"].includes(offer.kind) ? offer.kind as "company" | "location" | "marketplace" : "profile",
      targetId: id, targetLabel: `${label} · ${supportKind("kinds." + offer.kind)}`, editUrl: offer.editUrl,
      recipientUserId: member.id, profileName: name || t("unnamedAccount"), profileSlug: null, avatarUrl: null,
      companyName: offer.kind === "company" ? label : null, listingTitle: label, missingFields: [], isDraft: true,
    }, adminUserId, responseText);
    return { ...target, recipientProfileUrl: null, firstName: member.firstName || name.split(/\s+/)[0] || null, startedOffer: true };
  }
  let recipientUserId = "";
  let targetType: AdminSupportTarget["targetType"] = "profile";
  let targetId = id;
  let targetLabel = "";
  let editUrl = "/dashboard?tab=profil";
  let listingTitle: string | null = null;
  let companyName: string | null = null;
  let missingFields: string[] = [];
  let isDraft = false;

  if (type === "profile") {
    const { data: profile, error } = await db.from("profiles")
      .select("user_id, display_name, slug, avatar_url, location, positions, role, profile_types, profile_type")
      .eq("user_id", id).maybeSingle();
    if (error) throw new SupportTargetError((await getTranslations())("ServerCopy.s_8dfbfdb29b9c"), 500);
    if (!hasProfileBasics(profile)) {
      const t = await getTranslations("AdminAccounts");
      let member;
      try { member = await (await clerkClient()).users.getUser(id); }
      catch (error) {
        throw new SupportTargetError(t("accountLookupError"), (error as { status?: number }).status === 404 ? 404 : 503);
      }
      const saved = member.privateMetadata.cinegeniusOnboarding;
      const destination = requiredSetupDestination(profile, saved && typeof saved === "object" ? saved as SetupProgress : null);
      const name = profile?.display_name?.trim() || [member.firstName, member.lastName].filter(Boolean).join(" ").trim();
      return {
        ...finishTarget({
          targetType: "profile", targetId: member.id, targetLabel: supportText("account"),
          editUrl: destination ?? "/dashboard", recipientUserId: member.id,
          profileName: name || t("unnamed"), profileSlug: null, avatarUrl: profile?.avatar_url ?? null,
          missingFields: [], isDraft: destination !== null,
        }, adminUserId, responseText),
        recipientProfileUrl: null, firstName: member.firstName || null,
        setupIncomplete: destination !== null,
      };
    }
    if (!profile) throw new SupportTargetError((await getTranslations())("ServerCopy.s_21480dc3761d"));
    recipientUserId = profile.user_id;
    targetLabel = profile.display_name?.trim() || supportText("profile");
    missingFields = [
      !profile.display_name?.trim() ? supportText("fields.name") : "",
      !profile.location?.trim() ? supportText("fields.location") : "",
      !(Array.isArray(profile.positions) && profile.positions.some((value: unknown) => typeof value === "string" && value.trim()))
        && !(Array.isArray(profile.profile_types) && profile.profile_types.length > 0)
        && !profile.profile_type && !profile.role?.trim() ? supportText("fields.occupation") : "",
    ].filter(Boolean);
    return finishTarget({
      targetType, targetId, targetLabel, editUrl, recipientUserId, profileName: profile.display_name,
      profileSlug: profile.slug, avatarUrl: profile.avatar_url, missingFields, isDraft: false,
    }, adminUserId, responseText);
  }

  if (type === "company") {
    const { data: company, error } = await db.from("companies")
      .select("id, slug, owner_user_id, name, logo_url, categories, published")
      .eq("id", id).maybeSingle();
    if (error) throw new SupportTargetError((await getTranslations())("ServerCopy.s_aa81ee47d092"), 500);
    if (!company) throw new SupportTargetError((await getTranslations())("ServerCopy.s_baaeeedeb779"));
    recipientUserId = company.owner_user_id;
    targetType = "company";
    targetLabel = company.name;
    companyName = company.name;
    editUrl = "/company-setup?company_id=" + encodeURIComponent(company.id);
    isDraft = company.published !== true;
    if (!Array.isArray(company.categories) || company.categories.length === 0) missingFields.push(supportText("fields.industry"));
    const { data: owner, error: ownerError } = await db.from("profiles")
      .select("user_id, display_name, slug, avatar_url")
      .eq("user_id", recipientUserId).maybeSingle();
    if (ownerError) throw new SupportTargetError((await getTranslations())("ServerCopy.s_3cc509c3a069"), 500);
    if (!owner) return finishAccountOnlyTarget({
      targetType, targetId, targetLabel, editUrl, recipientUserId, avatarUrl: null, companyName, missingFields, isDraft,
    }, adminUserId);
    return finishTarget({
      targetType, targetId, targetLabel, editUrl, recipientUserId, profileName: owner.display_name,
      profileSlug: owner.slug, avatarUrl: owner.avatar_url, companyName, missingFields, isDraft,
    }, adminUserId, responseText);
  }

  const { data: listing, error: listingError } = await db.from("listings")
    .select("id, user_id, company_id, type, title, city, published, fundus_item:metadata->>fundus_item")
    .eq("id", id).maybeSingle();
  if (listingError) throw new SupportTargetError((await getTranslations())("ServerCopy.s_84971c3f00af"), 500);
  if (!listing) throw new SupportTargetError((await getTranslations())("ServerCopy.s_8f7a319d27b8"));
  targetType = listing.type === "location" ? "location" : "marketplace";
  targetId = listing.id;
  listingTitle = listing.title?.trim() || supportText("untitled");
  targetLabel = listingTitle + " · " + supportKind("kinds." + targetType);
  isDraft = listing.published !== true;
  const isFundus = !listing.company_id && listing.type === "prop" && listing.fundus_item === "true";
  editUrl = isFundus ? `/dashboard/fundus?item=${encodeURIComponent(listing.id)}` : "/dashboard?tab=listings&editListing=" + encodeURIComponent(listing.id);
  if (!listing.title?.trim()) missingFields.push(supportText("fields.title"));
  if (!listing.city?.trim() && !isFundus) missingFields.push(supportText("fields.location"));

  if (listing.company_id) {
    const { data: company, error } = await db.from("companies")
      .select("id, owner_user_id, name, logo_url")
      .eq("id", listing.company_id).maybeSingle();
    if (error) throw new SupportTargetError((await getTranslations())("ServerCopy.s_e027a0ac7402"), 500);
    if (!company?.owner_user_id) throw new SupportTargetError((await getTranslations())("ServerCopy.s_9cb4f1cdc621"), 409);
    recipientUserId = company.owner_user_id;
    companyName = company.name;
    const { data: owner, error: ownerError } = await db.from("profiles")
      .select("user_id, display_name, slug, avatar_url")
      .eq("user_id", recipientUserId).maybeSingle();
    if (ownerError) throw new SupportTargetError((await getTranslations())("ServerCopy.s_480a83921427"), 500);
    if (!owner) return finishAccountOnlyTarget({
      targetType, targetId, targetLabel, editUrl, recipientUserId, avatarUrl: null, companyName, listingTitle, missingFields, isDraft,
    }, adminUserId);
    return finishTarget({
      targetType, targetId, targetLabel, editUrl, recipientUserId, profileName: owner.display_name,
      profileSlug: owner.slug, avatarUrl: company.logo_url ?? owner.avatar_url, companyName, listingTitle,
      missingFields, isDraft,
    }, adminUserId, responseText);
  }

  recipientUserId = listing.user_id ?? "";
  if (!recipientUserId) throw new SupportTargetError((await getTranslations())("ServerCopy.s_da838c3f4df0"), 409);
  const { data: owner, error: ownerError } = await db.from("profiles")
    .select("user_id, display_name, slug, avatar_url")
    .eq("user_id", recipientUserId).maybeSingle();
  if (ownerError) throw new SupportTargetError((await getTranslations())("ServerCopy.s_480a83921427"), 500);
  if (!owner) return finishAccountOnlyTarget({
    targetType, targetId, targetLabel, editUrl, recipientUserId, avatarUrl: null, listingTitle, missingFields, isDraft,
  }, adminUserId);
  return finishTarget({
    targetType, targetId, targetLabel, editUrl, recipientUserId, profileName: owner.display_name,
    profileSlug: owner.slug, avatarUrl: owner.avatar_url, listingTitle, missingFields, isDraft,
  }, adminUserId, responseText);
}

/** A real responsible account is sufficient for support; a public person profile is optional. */
async function finishAccountOnlyTarget(
  input: Omit<Parameters<typeof finishTarget>[0], "profileName" | "profileSlug">, adminUserId: string,
): Promise<AdminSupportTarget> {
  const responseText = await getTranslations();
  const t = await getTranslations("AdminAccounts");
  let member;
  try { member = await (await clerkClient()).users.getUser(input.recipientUserId); }
  catch (error) {
    throw new SupportTargetError(t("accountLookupError"), (error as { status?: number }).status === 404 ? 404 : 503);
  }
  const name = [member.firstName, member.lastName].filter(Boolean).join(" ").trim();
  return {
    ...finishTarget({ ...input, profileName: name || t("unnamed"), profileSlug: null }, adminUserId, responseText),
    recipientProfileUrl: null, firstName: member.firstName || null,
  };
}

function finishTarget(
  input: {
    targetType: AdminSupportTarget["targetType"]; targetId: string; targetLabel: string; editUrl: string;
    recipientUserId: string; profileName: string | null; profileSlug: string | null; avatarUrl: string | null;
    companyName?: string | null; listingTitle?: string | null; missingFields: string[]; isDraft: boolean;
  }, adminUserId: string, translate: (key: string) => string,
): AdminSupportTarget {
  if (input.recipientUserId === adminUserId) {
    throw new SupportTargetError(translate("ServerCopy.s_dc8fca324cdb"), 409);
  }
  const recipientName = input.profileName?.trim() || translate("AdminAccounts.unnamed");
  const firstName = input.profileName?.trim().split(/\s+/)[0] || null;
  return {
    targetType: input.targetType, targetId: input.targetId, targetLabel: input.targetLabel,
    editUrl: input.editUrl, recipientUserId: input.recipientUserId, recipientName,
    recipientProfileUrl: input.profileSlug || input.recipientUserId
      ? "/profile/" + encodeURIComponent(input.profileSlug || input.recipientUserId) : null,
    recipientAvatarUrl: input.avatarUrl, firstName, companyName: input.companyName ?? null,
    listingTitle: input.listingTitle ?? null, missingFields: input.missingFields, isDraft: input.isDraft,
  };
}


