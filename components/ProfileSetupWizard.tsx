"use client";
import FocusInvitation from "@/components/FocusInvitation";
import ProfileLinksEditor from '@/components/ProfileLinksEditor';
import {profileLinksForEdit} from '@/lib/profile-links';
import SchoolProfileGuide from "@/components/schools/SchoolProfileGuide";
import ProfileLocationsEditor from "@/components/ProfileLocationsEditor";
import { readLocationSettings } from "@/lib/profile-locations";
import { isLearningStage } from "@/lib/career-stage";
import CareerStageField from "@/components/CareerStageField";
import CompanyCategoryPicker from "@/components/CompanyCategoryPicker";
import { countryCode, countryName } from "@/lib/places/core";
import SetupRolePicker from "@/components/SetupRolePicker";
import ProjectCreditSuggestions from "@/components/ProjectCreditSuggestions";
import ProfilePresentationPicker from "@/components/ProfilePresentationPicker";
import { normalizeProfilePresentation, wantsProfileCover } from "@/lib/profile-presentation";
import { selectQuickStartPresentation } from "@/lib/quick-start-flow";
import { fetchSetup } from "@/lib/setup-fetch";
import { useSetupAnalytics } from "@/lib/use-setup-analytics";
import { setupAnalyticsArea } from "@/lib/setup-analytics";
import CurrencySelect from "@/components/CurrencySelect";
import HomeCrewPreference from "@/components/HomeCrewPreference";
import { saveHomeCrewPreference } from "@/lib/home-crew-preference";

import GenieWritingAssistant from "@/components/GenieWritingAssistant";

import PlaceField from "@/components/PlaceField";
import { needsPublicSetupProfile, setupProfileLinkSection, setupProfilePayload, initializeSetupCareerStage, initializeSetupProfileArt, initializeSetupOccupationForm, initializeSetupPresentation, setupProfileAvatar, type SetupProfileIdentity } from "@/lib/provider-profile-setup";
import ExclusiveProfileArtPicker from "@/components/ExclusiveProfileArtPicker";
import { useExclusiveProfileArt, useProfileArtSaveRequest } from "@/lib/use-exclusive-profile-art";
import SetupCompletionOffers from "@/components/SetupCompletionOffers";
import ContentUsageNotice from "@/components/ContentUsageNotice";
import { useFormRouter as useRouter } from "@/lib/use-form-router";
import { useExistingDraftProtection } from "@/lib/use-form-draft";
import ResponsiblePersonFields, { focusResponsiblePerson } from "@/components/ResponsiblePersonFields";
import { NEW_RESPONSIBLE_PERSON, responsibleAccountName, responsiblePersonErrors } from "@/lib/responsible-person";


import { useLocale, useTranslations } from "next-intl";
import { localizeSetupError, localizeSetupMessage } from "@/lib/i18n/setup-messages";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useUser } from "@clerk/nextjs";
import type { ReactNode } from "react";
import Image from "@/components/MediaImage";
import Link from "next/link";
import ListingPriceOptions from "@/components/ListingPriceOptions";
import { MarketplaceCategoryPicker } from "@/components/MarketplaceOfferFields";
import { marketplaceCategoryLabel } from "@/lib/marketplace-offer";
import { marketplaceCategory } from "@/lib/marketplaceCategories";
import { listingPriceLabel } from "@/lib/listing-price";
import { MAX_PROFILE_OCCUPATIONS } from "@/lib/crew-occupations";
import PrimaryOccupationPicker from "@/components/PrimaryOccupationPicker";
import OccupationFormSelect from "@/components/OccupationFormSelect";
import { normalizeOccupationForm } from "@/lib/occupation-form";
import {
  ArrowLeft, ArrowRight, Building2, Camera, CheckCircle2, Film, ImagePlus,
  Loader2, MapPin, Package, Search, Trash2, Lock, UserRound,
} from "lucide-react";
import { compressImage, MAX_FUNCTION_UPLOAD_BYTES } from "@/lib/compressImage";
import { departments, getDeptLabel, getDepartmentRoleLabel, getDepartmentRoleFormLabels, taxonomyLabel } from "@/lib/departments";
import { safeAuthRedirect } from "@/lib/auth-redirect";
import { hasCompletedNonPersonalSetup, hasCompletedPersonalQuickStart, hasProfileBasics, shouldSkipProfileSetup } from "@/lib/profile-setup-flow";
import { createOnboardingSaveQueue, isQuickStartContentSaved } from "@/lib/onboarding-save";
import {
  buildQuickStartScreens, isSetupChoice, QUICK_START_NEW_INTENTS, validateSetupOccupation, completedCompanyHref, createQuickStartIntentData, getQuickStartIntroIntents,
  normalizeQuickStartDraft, selectQuickStartIntent, selectQuickStartOccupationForm, QUICK_START_CATEGORIES, hasSavedSearchSetup,
  START_QUICK_START_DRAFT,
  activeQuickStartRoles, quickStartDetailIssues, validateQuickStartDraft, validateQuickStartScreen, validateQuickStartIntentDetails, withoutEmptySetupLocations,
  type QuickStartDraft, type QuickStartIntent, type QuickStartIntentData,
  type QuickStartRoleSelection, type QuickStartScreen,
  type QuickStartProviderIntent,
} from "@/lib/quick-start-flow";
import AnimalCompanyFields, { AnimalCompanySummary } from "@/components/AnimalCompanyFields";
import { isAnimalCompany, animalCategoryLabel } from "@/lib/animal-taxonomy";
import CateringCompanyFields from "@/components/CateringCompanyFields";
import { CATERING_COMPANY_CATEGORY, EMPTY_CATERING_COMPANY_DETAILS } from "@/lib/catering-taxonomy";
import SafetyMedicalServiceFields from "@/components/SafetyMedicalServiceFields";
import { SAFETY_MEDICAL_COMPANY_CATEGORY_ID, safetyMedicalCompanyCategoryLabel, safetyMedicalCompanyServiceLabel } from "@/lib/safety-medical-taxonomy";
import { uiErrorMessage } from "@/lib/ui-error-message";


const inputClass = "aria-invalid:border-red-400 min-h-12 w-full rounded-xl border border-border bg-bg-primary px-4 text-base text-text-primary outline-none focus:border-gold focus:ring-2 focus:ring-gold/20";



type SaveState = "idle" | "saving" | "saved" | "error";

const fundusAreas = ["costume", "props", "equipment"] as const;

function getLocalizedPaths(translate: (key: string) => string): { id: QuickStartIntent; detail: string; Icon: typeof MapPin }[] {
  return ([
  { id: "crew", detail: translate("setup.crewDetail"), Icon: Film },
  { id: "talent", detail: translate("setup.talentDetail"), Icon: Camera },
  { id: "location", detail: translate("setup.locationDetail"), Icon: MapPin },
  { id: "equipment", detail: fundusAreas.map(area => translate(`FundusProfile.${area}Hint`)).join(" · "), Icon: Package },
  { id: "company", detail: translate("setup.companyDetail"), Icon: Building2 },
  { id: "search", detail: translate("setup.searchDetail"), Icon: Search },
]);
}


function getLocalizedStepContent(translate: (key: string) => string): Record<QuickStartScreen, { title: string; description: string }> {
  return ({
  name: { title: translate("setup.nameTitle"), description: translate("setup.nameDescription") },
  location: { title: translate("setup.locationTitle"), description: translate("setup.locationDescription") },
  goals: { title: translate("setup.goalsTitle"), description: translate("setup.goalsDescription") },
  details: { title: translate("setup.detailsTitle"), description: translate("setup.detailsDescription") },
  intro: { title: translate("setup.introTitle"), description: translate("setup.introDescription") },
  review: { title: translate("setup.reviewTitle"), description: translate("setup.reviewDescription") },
});
}

function primaryIntent(draft: QuickStartDraft): QuickStartIntent | null {
  return draft.intents.find((intent) => intent !== "search") ?? draft.intents[0] ?? null;
}

function intentForField(field: string): QuickStartIntent | null {
  if (field.startsWith("crew-")) return "crew";
  if (field.startsWith("talent-")) return "talent";
  if (field.startsWith("location-")) return "location";
  if (field.startsWith("equipment-")) return "equipment";
  if (field.startsWith("company-")) return "company";
  return null;
}

function screenForField(field: string, draft: QuickStartDraft): QuickStartScreen {
  if (draft.compactSetup) return field === "goals" ? "goals" : isSetupChoice(field) ? "details" : "name";
  if (field === "name") return "name";
  if (field === "personCity" || field === "personCountry" || field.startsWith("person-locations")) return "location";
  if (field === "goals") return "goals";
  if (field.endsWith("-price")) return "intro";
  if (field.endsWith("-links")) return "intro";
  if (field.startsWith("company-catering")) return "intro";
  if (field.startsWith("company-photo") || field.startsWith("location-photo") || field.startsWith("equipment-photo")) return "intro";
  if (intentForField(field)) return "details";
  return "review";
}

export default function ProfileSetupWizard() {
  const { user } = useUser();
  return <ProfileSetupContent key={user?.id ?? "signed-out"} />;
}

function ProfileSetupContent() {
  const uiPriceText = useTranslations("MarketplaceOffer");

  const taxonomyText = useTranslations("Taxonomy");

  const uiText = useTranslations();
  const [legacySearchSetup, setLegacySearchSetup] = useState(false);
  const paths = getLocalizedPaths(uiText).filter(path => path.id !== "search" || legacySearchSetup);
  const start = useTranslations("SetupStart");
  const stepContent = getLocalizedStepContent(uiText);


  const t = useTranslations("setup");
  const providerText = useTranslations("ProviderSetup");
  const marketCatalog=useTranslations("MarketplaceCatalog");
  const contact = useTranslations("responsiblePerson");
  const companyCopy = useTranslations("CompanySetupClarity");
  const offersText = useTranslations("SetupOffers");
  const locale = useLocale();
  const animals = useTranslations("FilmAnimals");
  const safetyMedical = useTranslations("SafetyMedical");
  const companyCategoryLabel = (id: string, fallback: string) => taxonomyLabel(safetyMedicalCompanyCategoryLabel(id, animalCategoryLabel(id, fallback, animals), safetyMedical), uiText);
  const router = useRouter();
  const params = useSearchParams();
  const { user } = useUser();
  const accountId = user?.id;
  const providerEntry = params.get("provider") === "location" ? "location" : params.get("provider") === "equipment" ? "equipment" : null;
  const isNewRegistration = params.get("welcome") === "1";
  const resumeIncomplete = params.get("resume") === "1";
  const redirectTo = safeAuthRedirect(params.get("redirect") ?? undefined, "", ["/sign-in", "/sign-up", "/profile-setup", "/guided-profile", "/guided-listing", "/company-setup"]);
  const [checkedDetails, setCheckedDetails] = useState<QuickStartIntent | null>(null);
  const [responsibleErrors, setResponsibleErrors] = useState<Record<string, string>>({});
  const [draft, setDraft] = useState<QuickStartDraft>(START_QUICK_START_DRAFT);
  const compact = draft.compactSetup === true;
  const [optionalOpen, setOptionalOpen] = useState(false);
  const [areas, setAreas] = useState<(typeof fundusAreas)[number][]>([]);
  const [fundusLater, setFundusLater] = useState(false);
  const occupationForm = normalizeOccupationForm(draft.occupationForm);
  const hasProfileIntent = draft.intents.includes("crew") || draft.intents.includes("talent");
  const localizedRoleForms = useMemo(() => new Map<string, string[]>(hasProfileIntent ? departments.flatMap(department => department.roles.map(role => [
    `${department.id}:${role}`, getDepartmentRoleFormLabels(department.id, role, locale, animals, taxonomyText),
  ] as [string, string[]])) : []), [hasProfileIntent, locale, animals, taxonomyText]);
  const [finished, setFinished] = useState<QuickStartDraft | null>(null);
  const [profileIsPrivate, setProfileIsPrivate] = useState(false);
  const [profilePublic, setProfilePublic] = useState(false);
  const [initialPrivacy, setInitialPrivacy] = useState(false);
  const [mapHiddenByPrivacy, setMapHiddenByPrivacy] = useState(false);
  const [startedWithoutProfile, setStartedWithoutProfile] = useState(false);
  const [profileExists, setProfileExists] = useState(false);
  const [completionPending, setCompletionPending] = useState(false);
  const [retrySeconds, setRetrySeconds] = useState(0);
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [saving, setSaving] = useState(false);
  const finishInFlight = useRef(false);
  const pauseInFlight = useRef(false);
  const [uploading, setUploading] = useState(false);
  const [issue, setIssue] = useState<{ message: string; field?: string }>({ message: "" });
  const { message: error, field: errorField } = issue;
  const setError = useCallback((message: string, field?: string) => setIssue({ message, field }), []);
  const placeIntent = errorField === "company-city" ? "company" : errorField === "location-city" ? "location"
    : errorField === "equipment-city" ? "equipment" : null;
  const invalidField = errorField === "personCity" && !draft.personCountry ? "personCountry"
    : placeIntent && !countryCode(draft.sections[placeIntent]?.city?.split(",").at(-1)?.trim() ?? "")
      ? `${placeIntent}-country` : errorField;
  const captureSetup = useSetupAnalytics({flow: "profile_setup", area: setupAnalyticsArea(draft.intents),
    step: !ready || loadError ? "loading" : draft.welcomeAcknowledged === false ? "welcome" : draft.step,
    ready: !!user?.id && !finished,
    errorField: Object.keys(responsibleErrors)[0] ?? invalidField,
    errorCode: loadError ? "load_failed" : retrySeconds > 0 ? "rate_limited"
      : Object.keys(responsibleErrors).length ? "required_fields" : errorField ? "invalid_field"
      : saveState === "error" ? "save_failed" : error ? "validation_or_request" : null,
  });

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [savedProfile, setSavedProfile] = useState<SetupProfileIdentity | null>(null);
  const prepareArtSave = useProfileArtSaveRequest();
  const [suggestNewAvatar, setSuggestNewAvatar] = useState(false);
  const suggestedAvatar = useRef(false);
  const avatarArt = useExclusiveProfileArt({accountId: user?.id ?? "", kind: "avatar", value: setupProfileAvatar(draft, savedProfile), savedValue: savedProfile?.avatar_url ?? "", disabled: uploading || saving || retrySeconds > 0,
    onChange: src => setDraft(current => ({...current, profileAvatarUrl: src, completed: {...current.completed, profile: false}}))});
  const coverArt = useExclusiveProfileArt({accountId: user?.id ?? "", kind: "cover", value: draft.profileCoverUrl ?? savedProfile?.cover_image_url ?? "", savedValue: savedProfile?.cover_image_url ?? "", disabled: uploading || saving || retrySeconds > 0,
    onChange: src => setDraft(current => ({...current, profileCoverUrl: src, completed: {...current.completed, profile: false}}))});

  useEffect(() => {
    if (!ready || !suggestNewAvatar || suggestedAvatar.current || profileExists || !user?.id) return;
    suggestedAvatar.current = true;
    void avatarArt.suggest();
  }, [ready, suggestNewAvatar, profileExists, user?.id, avatarArt]);
  const mounted = useRef(true);
  const latestDraft = useRef(draft);
  useEffect(() => { latestDraft.current = draft; }, [draft]);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const saveSnapshot = useCallback(async (value: QuickStartDraft) => {
    if (!mounted.current || !accountId) return false;
    setSaveState("saving");
    try {
      const response = await fetchSetup("/api/onboarding", {
        method: "PUT", headers: { "Content-Type": "application/json", "X-Profile-Account": accountId },
        body: JSON.stringify({ intent: primaryIntent(value), setupComplete: false, quickStart: withoutEmptySetupLocations(value), updatedAt: new Date().toISOString() }),
      });
      const result = await response.json().catch(() => ({}));
      if (response.status === 429) setRetrySeconds(Number(response.headers.get("Retry-After")) || result.retryAfter || 10);
      if (!response.ok || result.saved !== true) throw new Error(result.error ?? uiText("Ui.text_1a732f2b583c89"));
      setSaveState("saved");
      return true;
    } catch (cause) {
      setSaveState("error");
      setError(uiErrorMessage(cause, uiText("Ui.text_1a732f2b583c89")));
      return false;
    }
  }, [setError, uiText, accountId]);
  // The queue stores this callback; only save(), after render, invokes it.
  // eslint-disable-next-line react-hooks/refs
  const saveQueue = useMemo(() => createOnboardingSaveQueue(saveSnapshot), [saveSnapshot]);

  useEffect(() => {
    if (retrySeconds <= 0) return;
    const timeout = setTimeout(() => setRetrySeconds(value => Math.max(0, value - 1)), 1000);
    return () => clearTimeout(timeout);
  }, [retrySeconds]);

  useEffect(() => {
    if (!user?.id) return;
    let active = true;
    const headers = { "X-Profile-Account": user.id };
    Promise.all([
      fetchSetup("/api/onboarding", { cache: "no-store", headers }).then(async (response) => {
        const result = await response.json();
        if (!response.ok || !result || !Object.hasOwn(result, "draft")) throw new Error(result?.error ?? uiText("Ui.text_1476ffcfaae23e"));
        return result.draft;
      }),
      fetchSetup("/api/profile", { cache: "no-store", headers }).then(async (response) => {
        const result = await response.json();
        if (!response.ok || typeof result?.exists !== "boolean") throw new Error(result?.error ?? uiText("Ui.text_2518c7ecf5f492"));
        return result;
      }),
      fetchSetup("/api/user-settings", { cache: "no-store", headers }).then(response => response.ok ? response.json() : null).catch(() => null),
    ]).then(([saved, profile, settings]) => {
      if (!active) return;
      if (typeof settings?.settings?.show_in_home_crew !== "boolean" || (!profile.exists && typeof settings.hasSavedSettings !== "boolean")) throw new Error(uiText("PrivacySettings.error"));
      setProfileIsPrivate(["private", "members"].includes(settings?.settings?.profile_visibility) || settings?.settings?.ghost_mode === true);
      setProfileExists(profile?.exists === true);
      setSavedProfile(profile?.profile ?? null);
      const profileComplete = hasProfileBasics(profile?.profile);
      setStartedWithoutProfile(!profileComplete);
      const personalSetupComplete = !isNewRegistration && hasCompletedPersonalQuickStart(profile?.profile, saved);
      const hasInProgressDraft = !!saved?.quickStart && saved.setupComplete !== true && !personalSetupComplete;
      setLegacySearchSetup(hasSavedSearchSetup(saved));
      setSuggestNewAvatar(!hasInProgressDraft && profile?.exists !== true);
      if (!providerEntry && personalSetupComplete) {
        router.replace(redirectTo || "/dashboard");
        return;
      }
      if (!providerEntry && saved?.setupComplete && (profileComplete || hasCompletedNonPersonalSetup(saved))) {
        router.replace(saved.intent === "search" ? (redirectTo || "/search") : (redirectTo || "/dashboard"));
        return;
      }
      if (!providerEntry && shouldSkipProfileSetup({ hasExistingProfile: profileComplete, hasInProgressDraft, isNewRegistration })) {
        router.replace(redirectTo || "/dashboard");
        return;
      }
      const existingName = typeof profile?.profile?.display_name === "string" ? profile.profile.display_name : user?.fullName ?? "";
      let nextDraft = hasInProgressDraft
        ? withoutEmptySetupLocations(normalizeQuickStartDraft(saved.quickStart))
        : { ...START_QUICK_START_DRAFT, name: existingName, ...(responsibleAccountName({ firstName: user?.firstName, lastName: user?.lastName }) ? { accountPerson: { ...NEW_RESPONSIBLE_PERSON, ...responsibleAccountName({ firstName: user?.firstName, lastName: user?.lastName })! } } : {}) };
      if (!hasInProgressDraft && !providerEntry) {
        nextDraft = {...nextDraft, compactSetup: true, welcomeAcknowledged: true, step: "goals"};
      }
      if (providerEntry && !hasInProgressDraft) nextDraft = { ...nextDraft, welcomeAcknowledged: true, intents: [providerEntry], activeIntent: providerEntry, sections: { [providerEntry]: { ...createQuickStartIntentData(), offerLater: true } } };
      if (hasInProgressDraft) saveQueue.acknowledge(normalizeQuickStartDraft(saved.quickStart));
      if (!profileComplete && nextDraft.completed.profile) nextDraft = { ...nextDraft, completed: { ...nextDraft.completed, profile: false } };
      // Older drafts could reach location before choosing a goal. Keep their
      // entered data, but establish the path before validating its requirements.
      if (!nextDraft.intents.length && nextDraft.step !== "name" && nextDraft.step !== "goals") nextDraft = { ...nextDraft, step: "goals", activeIntent: null };
      if (resumeIncomplete && hasInProgressDraft) {
        // Repair missing prerequisites, but never jump past the screen the person left.
        const missing = validateQuickStartDraft(nextDraft, { requirePrimary: false });
        if (missing) {
          const step = screenForField(missing.field, nextDraft);
          const order = buildQuickStartScreens(nextDraft).map(screen => screen.id);
          if (order.includes(step) && order.indexOf(step) < order.indexOf(nextDraft.step)) {
            nextDraft = { ...nextDraft, step, activeIntent: intentForField(missing.field) ?? nextDraft.activeIntent };
          }
        }
      }
      // Older company drafts may still point to the optional personal-location step.
      // Keep those values; continue with the required company location instead.
      if (nextDraft.intents.length === 1 && nextDraft.intents[0] === "company" && nextDraft.step === "location") nextDraft = { ...nextDraft, step: "details", activeIntent: "company" };
      nextDraft = initializeSetupProfileArt(nextDraft, user.id, profile?.exists ? profile.profile : null);
      nextDraft = initializeSetupCareerStage(nextDraft, profile?.exists ? profile.profile : null);
      nextDraft = initializeSetupOccupationForm(nextDraft, profile?.exists ? profile.profile : null);
      nextDraft = initializeSetupPresentation(nextDraft, profile?.exists ? profile.profile : null);
      const firstChoice = !profile.exists && settings.hasSavedSettings === false;
      setInitialPrivacy(firstChoice);
      setMapHiddenByPrivacy(settings.settings.location_visibility === "hidden" || settings.settings.map_visibility === "hidden");
      if (firstChoice) {
        // Older drafts could independently opt out of a pin at the main location.
        const shareProfileCity = nextDraft.cityAudienceChosen || nextDraft.shareProfileCity === true
          ? nextDraft.shareProfileCity : undefined;
        nextDraft = {
          ...nextDraft, shareProfileCity,
          shareProfileMap: shareProfileCity === true && nextDraft.shareProfileMap === true && nextDraft.personLocationSettings?.primary.mapVisible !== false,
          showInHomeCrew: typeof nextDraft.shareProfileCity === "boolean" && nextDraft.showInHomeCrew === true,
        };
      } else {
        nextDraft = { ...nextDraft, showInHomeCrew: nextDraft.showInHomeCrew ?? settings.settings.show_in_home_crew };
      }
      setDraft(nextDraft);

      setReady(true);
    }).catch((cause) => {
      if (!active) return;
      setLoadError(uiErrorMessage(cause, uiText("Ui.text_8e80795bfc8ecd")));
      setReady(true);
    });
    return () => { active = false; };
  }, [isNewRegistration, resumeIncomplete, loadAttempt, redirectTo, router, user?.id, user?.fullName, user?.firstName, user?.lastName, saveQueue, providerEntry, uiText]);



  const persist = useCallback((value: QuickStartDraft) => saveQueue.save(value), [saveQueue]);

  const draftProtection = useExistingDraftProtection({ value: draft, ready: ready && !loadError, busy: uploading || saving || retrySeconds > 0, save: persist, saved: saveQueue.matches, enabled: !finished && !completionPending });

  useEffect(() => {
    if (!ready || loadError || saving || finished || completionPending || retrySeconds > 0 || draft.welcomeAcknowledged === false) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { void persist(draft); }, 1500);
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [ready, loadError, draft, persist, saving, finished, completionPending, retrySeconds]);

  const screens = useMemo(() => buildQuickStartScreens(draft), [draft]);
  const currentIndex = Math.max(0, screens.findIndex((screen) => screen.id === draft.step));
  const companyOnly = draft.intents.length === 1 && draft.intents[0] === "company";
  const choosing = compact && draft.step === "details";
  const enteringData = compact && draft.step === "name";
  const showPlace = draft.step === "location" || (enteringData && !companyOnly);
  const contactIntent = !compact ? null : companyOnly ? "company" : draft.intents.includes("location") && !draft.sections.location?.offerLater ? "location" : null;
  const currentContent = compact && draft.step === "goals" ? { title: start("title"), description: start("hint") }
    : enteringData ? { title: start("data"), description: companyOnly ? t("copy96") : t("locationDescription") }
    : choosing && hasProfileIntent ? { title: start("profession"), description: start("roles") }
    : choosing && companyOnly ? { title: t("copy17"), description: t("copy96") }
    : choosing ? { title: t("copy9"), description: providerText("multiple") }
    : companyOnly && draft.step === "details" ? {title: companyCopy("detailsTitle"), description: companyCopy("detailsDescription")}
    : companyOnly && draft.step === "intro" ? {title: companyCopy("introTitle"), description: companyCopy("introDescription")}
    : companyOnly && draft.step === "review" ? {title: companyCopy("reviewTitle"), description: stepContent.review.description}
    : stepContent[draft.step];
  const saveLabel = saveState === "saving" ? uiText("FormDraft.saving") : saveState === "error" ? uiText("setup.saveFailed")
    : !error && saveState === "saved" && saveQueue.matches(draft) ? uiText("FormDraft.saved") : "";
  const detailIntents = draft.intents.filter((intent): intent is QuickStartProviderIntent => intent !== "search");
  const introIntents = getQuickStartIntroIntents(draft.intents, draft.sections);
  const activeIntent = draft.step === "intro" && !introIntents.includes(draft.activeIntent ?? "search") ? introIntents[0] ?? "search" : draft.activeIntent && draft.intents.includes(draft.activeIntent)
    ? draft.activeIntent
    : detailIntents[0] ?? "search";
  const activeDetailIndex = activeIntent === "search" ? 0 : Math.max(0, detailIntents.indexOf(activeIntent));
  const activeIntroIndex = Math.max(0, introIntents.indexOf(activeIntent));
  const selectedRoles = activeQuickStartRoles(draft);
  const entryPaths = {
    crew: {title: start("personal"), detail: start("personalHint"), Icon: UserRound},
    company: {title: start("company"), detail: start("companyHint"), Icon: Building2},
    location: {title: start("location"), detail: t("locationDetail"), Icon: MapPin},
  };
  const intentTitle = (intent: QuickStartIntent) => compact && (intent === "crew" || intent === "company" || intent === "location") ? entryPaths[intent].title : intent === "equipment" ? uiText("FundusEntry.goal") : t(`${intent}Intent`);
  const selectedIntentTitles = draft.intents.map(intentTitle);
  const needsProfile = needsPublicSetupProfile(draft.intents);
  const reviewLocations = [[...draft.personCity.split(","), countryName(draft.personCountry, locale)]
    .map(part => part.trim()).filter(Boolean).join(", "), ...(draft.personLocationSettings?.additional ?? []).map(item => item.location)].join(" · ");
  const hasCompanyIntent = draft.intents.includes("company");
  const hasOfferIntent = draft.intents.includes("location") || draft.intents.includes("equipment");
  const canSkipIntro = !compact && draft.step === "details" && activeDetailIndex === detailIntents.length - 1
    && draft.intents.length === 1 && activeIntent !== "search"
    && (!hasOfferIntent || (activeIntent === "equipment" && draft.sections.equipment?.offerLater === true));
  const completionActionLabel = !hasProfileIntent && hasOfferIntent ? providerText(hasCompanyIntent ? (profileIsPrivate ? "savePrivateWithCompany" : "publishWithCompany") : profileIsPrivate ? "savePrivate" : "publish") : hasProfileIntent
    ? profileIsPrivate ? uiText("setup.privateFinish") : hasCompanyIntent && hasOfferIntent ? uiText("setup.publishAll")
      : hasCompanyIntent ? uiText("setup.publishBoth")
        : hasOfferIntent ? uiText("setup.publishWithDrafts")
          : uiText("setup.publishProfile")
    : hasCompanyIntent
      ? hasOfferIntent ? uiText("setup.companyAndDrafts") : companyCopy("finish")
      : hasOfferIntent ? uiText("setup.draftsFinish") : uiText("setup.searchFinish");

  function update<K extends keyof QuickStartDraft>(key: K, value: QuickStartDraft[K]) {
    if (key === "profilePresentation") { setDraft(current => selectQuickStartPresentation(current, value)); setError(""); return; }
    if (key === "occupationForm") { setDraft(current => selectQuickStartOccupationForm(current, value)); setError(""); return; }
    setDraft((current) => ({ ...current, [key]: value, ...(["name", "personCity", "personCountry", "personLocationSettings", "talentIntro", "providerImageUrl", "primaryOccupation", "additionalOccupation"].includes(key) ? { completed: { ...current.completed, profile: false } } : {}) }));
    setError("");
  }

  function updatePersonalPlace(location: string, cityId = "") {
    // PlaceField emits a slot for an optional region. Keep a missing city empty.
    const parts = location.split(",");
    const personCountry = parts.pop()?.trim() ?? "";
    if (parts.length > 1 && !parts.at(-1)?.trim()) parts.pop();
    setDraft(current => ({
      ...current, personCity: parts.join(",").trim(), personCountry, personPlaceCityId: cityId,
      completed: { ...current.completed, profile: false },
    }));
    setError("");
  }

  function needsCityAudienceChoice() {
    if (!initialPrivacy || !needsProfile || typeof draft.shareProfileCity === "boolean") return false;
    setError(uiText("PrivacySettings.cityAudienceRequired"), "city-audience");
    return true;
  }

  function renderLocationPrivacy() {
    if (!needsProfile || !initialPrivacy) return null;
    return <fieldset id="quick-start-city-audience" tabIndex={-1} className="min-w-0 space-y-2" disabled={saving}>
      <legend className="mb-2 text-sm font-semibold text-text-primary">{uiText("PrivacySettings.cityAudienceQuestion")} <span aria-hidden className="text-gold">*</span></legend>
      {fieldNotice("city-audience")}
      <div className="grid gap-2 sm:grid-cols-2">
        {(["public", "hidden"] as const).map(audience => {
          const share = audience === "public";
          const checked = draft.shareProfileCity === share;
          return <label key={audience} className={`flex min-h-11 min-w-0 cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2 text-sm ${checked ? "border-gold/60 bg-gold/5 text-text-primary" : "border-border text-text-secondary"}`}>
            <input type="radio" name="profile-city-audience" value={audience} checked={checked} required {...fieldProps("city-audience")}
              className="size-5 shrink-0 accent-gold focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold"
              onChange={() => {
                setDraft(current => ({ ...current, cityAudienceChosen: true, shareProfileCity: share, shareProfileMap: false }));
                setError("");
              }} />
            <span className="min-w-0 break-words">{uiText(share ? "PrivacySettings.cityAudiencePublic" : "PrivacySettings.audience.hidden")}</span>
          </label>;
        })}
      </div>
      {draft.shareProfileCity && <label className="flex min-h-11 cursor-pointer items-start gap-2.5 py-2 text-sm text-text-primary">
        <input id="quick-start-profile-map" type="checkbox" checked={draft.shareProfileMap === true}
          className="size-5 shrink-0 accent-gold focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold"
          onChange={event => {
            const checked = event.target.checked;
            setDraft(current => {
              const settings = current.personLocationSettings;
              // A former per-place veto is lifted only by explicitly selecting the map.
              if (checked && settings?.primary.mapVisible === false) {
                return { ...current, shareProfileMap: true, personLocationSettings: { ...settings, primary: { ...settings.primary, mapVisible: true } } };
              }
              return { ...current, shareProfileMap: checked };
            });
            setError("");
          }} />
        <span>{uiText("PrivacySettings.cityMapOption")}
          <span className="mt-1 block text-xs leading-5 text-text-muted">{uiText("ProfileLocations.mapHint")}</span>
        </span>
      </label>}
    </fieldset>;
  }

  function updateSection(intent: QuickStartIntent, value: Partial<QuickStartIntentData>) {
    setDraft((current) => {
      const next = { ...current, ...((intent === "crew" || intent === "talent") ? { completed: { ...current.completed, profile: false } } : {}), sections: { ...current.sections, [intent]: { ...createQuickStartIntentData(), ...current.sections[intent], ...value } } };
      // Removing a selected occupation also clears its main/additional slot.
      // Otherwise an invisible stale reference could block the review step.
      return value.roles ? normalizeQuickStartDraft(next) : next;
    });
    setError("");
  }

  function toggleIntent(intent: QuickStartIntent) {

    setDraft((current) => selectQuickStartIntent(current, intent));
    setError("");
  }

  function toggleRole(item: QuickStartRoleSelection, intent: "crew" | "talent") {
    const data = draft.sections[intent] ?? createQuickStartIntentData();
    const alreadySelected = data.roles.some((role) => role.departmentId === item.departmentId && role.role === item.role);
    if (!alreadySelected && selectedRoles.length >= MAX_PROFILE_OCCUPATIONS) { setError(uiText("occupation.limit"), `${intent}-roles`); return; }
    const departmentIds = !data.departmentIds.includes(item.departmentId)
      ? [...data.departmentIds, item.departmentId]
      : data.departmentIds;
    updateSection(intent, {
      departmentIds,
      roles: alreadySelected ? data.roles.filter((role) => role.departmentId !== item.departmentId || role.role !== item.role) : [...data.roles, item],
    });
  }

  function focusValidation(field: string) {
    requestAnimationFrame(() => {
      const fieldIds: Record<string, string> = {
        personCity: "quick-start-person-city",
        personCountry: "quick-start-person-city-country",
        primaryOccupation: "quick-start-primary-occupation",
        "crew-roles": "quick-start-crew-role-search",
        "crew-departments": "quick-start-crew-role-search",
        "talent-roles": "quick-start-talent-role-search",
      };
      const id = fieldIds[field] ?? `quick-start-${field}`;
      const container = document.getElementById(id)
        ?? (id.endsWith("-city") ? document.getElementById(`${id}-country`) : null)
        ?? document.querySelector<HTMLElement>("[data-quick-start-invalid='true']");
      // Tall fieldsets can center the invalid input behind the sticky actions.
      // Reveal the editable control itself while retaining existing field targets.
      const invalidInput = container?.querySelector<HTMLElement>("input[aria-invalid='true'], textarea[aria-invalid='true'], select[aria-invalid='true']");
      const target = invalidInput ?? container;
      const scrollTarget = invalidInput?.closest("label") ?? target;
      // Focusing a select can interrupt a smooth scroll behind the mobile action bar.
      scrollTarget?.scrollIntoView({
        behavior: field.startsWith("company-") || field.startsWith("person-locations") || field === "error" ? "instant" : "smooth",
        block: invalidInput || field === "company-photo" || field.endsWith("-locations") || field === "error" ? "start" : "center",
      });
      target?.focus({ preventScroll: true });
    });
  }

  // A response can arrive one frame before the destination step renders.
  // Schedule focus only once its controls are mounted, including repeated errors.
  useEffect(() => {
    if (issue.field === "company-responsible") focusResponsiblePerson();
    else if (issue.field) focusValidation(issue.field);
    // Keep typing uninterrupted if a background autosave fails.
    else if (issue.message && !document.activeElement?.matches("input, textarea, select")) focusValidation("error");
  }, [issue]);

  async function transition(step: QuickStartScreen, intent = activeIntent, source = draft) {
    if (saving) return;
    if (step === "review") {
      const validation = validateQuickStartDraft(draft, { requirePrimary: false, translate: uiText });
      if (validation) {
        setError(validation.message, validation.field);
        setDraft(current => ({ ...current, step: screenForField(validation.field, draft), activeIntent: intentForField(validation.field) ?? intent }));
        return;
      }
    }
    if (step === "review" && showPlace && needsCityAudienceChoice()) return;
    setError("");
    const next = { ...withoutEmptySetupLocations(source), step, activeIntent: intent };
    setSaving(true);
    try {
      if (draft.step === "name" && step !== "name" && (!compact || step === "review") && draft.accountPerson) {
        const name = responsibleAccountName(draft.accountPerson);
        if (!name) { setResponsibleErrors(responsiblePersonErrors(draft.accountPerson)); focusResponsiblePerson(); return; }
        const response = await fetchSetup("/api/responsible-person", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...name, userId: user?.id }) });
        const result = await response.json().catch(() => ({}));
        if (!response.ok || result.saved !== true) { setError(result.error || contact("accountSaveError")); return; }
      }
      if (await persist(next)) {
        if (step !== "name") setOptionalOpen(false);
        setCheckedDetails(null);
        setResponsibleErrors({});
        setDraft(next);
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    } catch (cause) {
      setError(uiErrorMessage(cause, uiText("setup.requestError")));
    } finally {
      setSaving(false);
    }
  }

  async function next(directReview = false) {
    captureSetup("setup_submitted");
    setError("");
    if (enteringData && contactIntent) {
      const errors = responsiblePersonErrors(draft.sections[contactIntent]?.responsible ?? draft.accountPerson, companyOnly);
      setResponsibleErrors(errors);
      if (Object.keys(errors).length) { focusResponsiblePerson(); return; }
    } else if (draft.step === "name" && (!draft.name || draft.accountPerson)) {
      const errors = responsiblePersonErrors(draft.accountPerson);
      setResponsibleErrors(errors);
      if (Object.keys(errors).length) { focusResponsiblePerson(); return; }
    }
    if (draft.step === "details") setCheckedDetails(activeIntent);
    if (draft.step === "goals" && draft.intents.length !== 1) {
      setError(uiText("setup.goalRequired"), "goals");
      return;
    }
    if (choosing) {
      const issue = quickStartDetailIssues(draft, activeIntent, uiText).find(item => isSetupChoice(item.field))
        ?? validateSetupOccupation(draft, uiText);
      if (issue) { setError(issue.message, issue.field); return; }
      // Use the same name for the account and contact without asking twice.
      if (contactIntent && draft.accountPerson && !draft.sections[contactIntent]?.responsible) {
        const section = draft.sections[contactIntent] ?? createQuickStartIntentData();
        await transition("name", activeIntent, {...draft, sections: {...draft.sections,
          [contactIntent]: {...section, responsible: draft.accountPerson}}});
      } else await transition("name");
      return;
    }
    if (draft.step === "details" && activeIntent === "company") {
      const errors = responsiblePersonErrors(draft.sections.company?.responsible, true);
      setResponsibleErrors(errors); if (Object.keys(errors).length) { focusResponsiblePerson(); return; }
    }
    const validation = draft.step === "details"
      ? validateQuickStartIntentDetails(draft, activeIntent, uiText)
      : validateQuickStartScreen(draft, draft.step, activeIntent, uiText);
    if (validation) {
      setError(validation.message, validation.field);
      const matchingIntent = intentForField(validation.field) ?? activeIntent;
      if (matchingIntent !== activeIntent) setDraft((current) => ({ ...current, activeIntent: matchingIntent }));
      return;
    }

    if (draft.step === "location" && needsCityAudienceChoice()) return;
    if (draft.step === "details") {
      if (activeDetailIndex < detailIntents.length - 1) {
        await transition("details", detailIntents[activeDetailIndex + 1]);
      } else if (directReview && canSkipIntro) {
        await transition("review", detailIntents[0] ?? "search");
      } else {
        await transition("intro", introIntents[0] ?? "search");
      }
      return;
    }
    if (draft.step === "intro") {
      if (activeIntroIndex < introIntents.length - 1) await transition("intro", introIntents[activeIntroIndex + 1]);
      else await transition("review", detailIntents[0] ?? "search");
      return;
    }
    await transition(screens[Math.min(currentIndex + 1, screens.length - 1)]?.id ?? "review", detailIntents[0] ?? "search");
  }

  async function back() {
    if (draft.step === "details" && activeDetailIndex > 0) {
      await transition("details", detailIntents[activeDetailIndex - 1]);
      return;
    }
    if (draft.step === "intro" && activeIntroIndex > 0) {
      await transition("intro", introIntents[activeIntroIndex - 1]);
      return;
    }
    if (draft.step === "intro") {
      await transition("details", detailIntents.at(-1) ?? "search");
      return;
    }
    if (!compact && draft.step === "review") {
      await transition("intro", introIntents.at(-1) ?? "search");
      return;
    }
    if (currentIndex > 0) await transition(screens[currentIndex - 1].id, detailIntents[0] ?? "search");
  }

  const pauseDisabled = saving || uploading || retrySeconds > 0 || !!avatarArt.props.pendingArtworkId || !!coverArt.props.pendingArtworkId;
  async function finishLater() {
    if (pauseDisabled || !user?.id || !ready || loadError || finished || completionPending || finishInFlight.current || pauseInFlight.current) return;
    pauseInFlight.current = true;
    if (timer.current) clearTimeout(timer.current);
    setSaving(true);
    setError("");
    try {
      // This is a private snapshot only. The dashboard still requires the regular setup.
      if (!await persist(draft) || !mounted.current || latestDraft.current !== draft) return;
      draftProtection.complete();
      router.replace("/");
    } finally {
      pauseInFlight.current = false;
      if (mounted.current) setSaving(false);
    }
  }

  async function skipOptional() {
    if (draft.step !== "intro") return;
    if (activeIntroIndex < introIntents.length - 1) await transition("intro", introIntents[activeIntroIndex + 1]);
    else await transition("review", detailIntents[0] ?? "search");
  }

  async function upload(file: File | undefined, intent: QuickStartIntent, forProvider = false, forCover = false) {
    if (!file) return;
    if (!file.type.startsWith("image/")) { setError(uiText("Ui.text_573d9a56a2eedf")); return; }
    setUploading(true);
    setError("");
    try {
      const compressed = await compressImage(file, { maxWidth: 1920, quality: 0.82, maxBytes: MAX_FUNCTION_UPLOAD_BYTES , translate: uiText });
      const form = new FormData();
      form.append("file", compressed);
      if (!mounted.current) return;
      const response = await fetchSetup("/api/upload", { method: "POST", body: form }, fetch, 90_000);
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.url) throw new Error(result.error ?? uiText("Ui.text_c3b9328b1f25e4"));
      if (!mounted.current) return;
      const current = latestDraft.current;
      const personal = forProvider || intent === "crew" || intent === "talent";
      const nextDraft = forCover ? { ...current, profileCoverUrl: result.url, completed: { ...current.completed, profile: false } }
        : personal ? { ...current, profileAvatarUrl: result.url, completed: { ...current.completed, profile: false } }
        : { ...current, sections: { ...current.sections, [intent]: { ...createQuickStartIntentData(), ...current.sections[intent], imageUrl: result.url } } };
      setDraft(nextDraft);
      if (!(await persist(nextDraft))) setError(uiText("Ui.text_cf35517ee63d3e"));
    } catch (cause) {
      setError(uiErrorMessage(cause, uiText("Ui.text_c3b9328b1f25e4")));
    } finally { if (mounted.current) setUploading(false); }
  }

  async function clearAndContinue(completedDraft: QuickStartDraft) {
    setCompletionPending(true);
    await saveQueue.settle();
    const response = await fetchSetup("/api/onboarding?type=quick-start", { method: "DELETE" }).catch(() => {
      throw new Error(uiText("Ui.text_f01354be8698c6"));
    });
    const body = await response.json().catch(() => ({}));
    if (response.status === 429) setRetrySeconds(Number(response.headers.get("Retry-After")) || body.retryAfter || 10);
    if (!response.ok || body.completed !== true) throw new Error(uiText("Ui.text_24c7cf656ceb5c", { value1: String(body.error ?? uiText("Ui.text_6e4f4a5d9cceb9")) }));
    captureSetup("setup_completed");
    if (completedDraft.completed.profile) {
      try {
        const settingsResponse = await fetchSetup("/api/user-settings", { cache: "no-store" });
        const settingsBody = await settingsResponse.json().catch(() => ({}));
        setProfilePublic(settingsResponse.ok && settingsBody.settings?.profile_visibility === "public" && !settingsBody.settings?.ghost_mode);
      } catch { setProfilePublic(false); }
    }
    draftProtection.complete();
    setFinished(completedDraft);
    setSaveState("saved");
    requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: "auto" }));
  }

  async function finish() {
    if (saving || retrySeconds > 0 || finishInFlight.current) return;
    captureSetup("setup_submitted");
    if (draft.intents.includes("company") && Object.keys(responsiblePersonErrors(draft.sections.company?.responsible, true)).length) {
      setDraft(current => ({ ...current, step: compact ? "name" : "details", activeIntent: "company" }));
      setResponsibleErrors(responsiblePersonErrors(draft.sections.company?.responsible, true));
      requestAnimationFrame(focusResponsiblePerson); return;
    }
    const validation = validateQuickStartDraft(draft, { translate: uiText });
    if (validation) {
      const firstBadScreen = screenForField(validation.field, draft);
      setError(validation.message, validation.field);
      const matchingIntent = intentForField(validation.field) ?? activeIntent;
      const corrected = { ...draft, step: firstBadScreen, activeIntent: matchingIntent };
      setDraft(corrected);
      return;
    }
    if (needsCityAudienceChoice()) return;
    if (timer.current) clearTimeout(timer.current);
    // State updates render later. Lock this attempt synchronously so rapid
    // clicks cannot create different request keys for the same company/offer.
    finishInFlight.current = true;
    setSaving(true);
    setError("");
    try {
      let progress: QuickStartDraft = { ...withoutEmptySetupLocations(draft), step: "review", completed: { ...draft.completed, listings: { ...draft.completed.listings } } };
      if (!isQuickStartContentSaved(progress) && !(await persist(progress))) return;

      if (needsPublicSetupProfile(progress.intents)) {
        if (!user?.id || typeof progress.showInHomeCrew !== "boolean") throw new Error(uiText("PrivacySettings.error"));
        try {
          const location = progress.shareProfileCity === true;
          const map = location && progress.shareProfileMap === true;
          await saveHomeCrewPreference(user.id, progress.showInHomeCrew,
            initialPrivacy ? {location, map} : undefined);
          if (initialPrivacy) setMapHiddenByPrivacy(!map);
          setInitialPrivacy(false);
        }
        catch { throw new Error(uiText("PrivacySettings.error")); }
      }

      if (needsPublicSetupProfile(progress.intents) && !progress.completed.profile) {
        const profilePayload = setupProfilePayload(progress, profileExists ? savedProfile : null, selectedRoles);
        const response = await fetchSetup("/api/profile", {
          method: profileExists ? "PATCH" : "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify(prepareArtSave(profilePayload, savedProfile?.updated_at ?? null, [await avatarArt.claim(), await coverArt.claim()], [avatarArt.deletion(), coverArt.deletion()])),
        });
        const result = await response.json().catch(() => ({}));
        if (response.status === 429) setRetrySeconds(Number(response.headers.get("Retry-After")) || result.retryAfter || 10);
        const profileSaved = response.ok && (profileExists ? result.success === true : Boolean(result.profile?.user_id));
        if (!profileSaved) {
          const firstField = Object.keys(result.fieldErrors ?? {})[0];
          const field = result.field === "location_settings" ? "person-locations"
            : firstField === "display_name" ? "name" : firstField === "location" ? "personCity" : firstField === "activity" ? (progress.intents.includes("crew") ? "crew-roles" : "talent-roles") : null;
          if (field) setDraft({ ...progress, step: screenForField(field, progress), activeIntent: intentForField(field) ?? activeIntent });
          setError(uiErrorMessage(new Error(result.fieldErrors?.[firstField] ?? result.error ?? uiText("Ui.text_92added47b1ce3")), uiText("setup.requestError")), field ?? undefined);
          return;
        }
        setSavedProfile(current => ({ ...current, ...profilePayload, updated_at: result.profile?.updated_at ?? result.updated_at ?? null }));
        avatarArt.saved(); coverArt.saved();
        progress = { ...progress, completed: { ...progress.completed, profile: true } };
        setProfileExists(true);
        setDraft(progress);
        if (!isQuickStartContentSaved(progress) && !(await persist(progress))) throw new Error(uiText("Ui.text_376a0ec562face"));
      }

      for (const intent of ["location", "equipment"] as const) {
        if (!progress.intents.includes(intent) || progress.sections[intent]?.offerLater === true || progress.completed.listings[intent]) continue;
        if (!progress.requestKeys[intent]) {
          progress = { ...progress, requestKeys: { ...progress.requestKeys, [intent]: crypto.randomUUID() } };
          setDraft(progress);
          if (!(await persist(progress))) throw new Error(uiText("Ui.text_d6d6cee7f1b649"));
        }
        const section = progress.sections[intent] ?? createQuickStartIntentData();
        const vehicle = intent === "equipment" && marketplaceCategory(section.category)?.department === "fahrzeuge";
        const response = await fetchSetup("/api/listings", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: vehicle ? "vehicle" : intent === "location" ? "location" : "prop",
            category: section.category, title: section.title.trim(), city: section.city.trim(), selected_place_city_id: section.selected_place_city_id || undefined,
            description: section.description.trim(), price: section.priceOnRequest ? 0 : Number(section.price) || 0,
            image_url: section.imageUrl || null, draft: true,
            metadata: { ...(section.profileLinks !== undefined && {profile_links:section.profileLinks}), price_currency: section.currency, price_negotiable: section.priceNegotiable === true, price_on_request: section.priceOnRequest, onboarding_setup: true },
            responsible_person: section.responsible,
            onboarding_request_key: progress.requestKeys[intent],
          }),
        });
        const result = await response.json().catch(() => ({}));
        if (response.status === 429) setRetrySeconds(Number(response.headers.get("Retry-After")) || result.retryAfter || 10);
        if (!response.ok || !result.data?.id) throw new Error(result.error ?? uiText("Ui.text_d9298fb67de3a4"));
        progress = { ...progress, completed: { ...progress.completed, listings: { ...progress.completed.listings, [intent]: String(result.data.id) } } };
        setDraft(progress);
        if (!isQuickStartContentSaved(progress) && !(await persist(progress))) throw new Error(uiText("Ui.text_dd2d94c0e7d5c2"));
      }

      if (progress.intents.includes("company") && !progress.completed.company) {
        if (!progress.requestKeys.company) {
          progress = { ...progress, requestKeys: { ...progress.requestKeys, company: crypto.randomUUID() } };
          setDraft(progress);
          if (!(await persist(progress))) throw new Error(uiText("Ui.text_280402be2b89e5"));
        }
        const section = progress.sections.company ?? createQuickStartIntentData();
        const response = await fetchSetup("/api/companies", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: section.title.trim(), city: section.city.trim(), selected_place_city_id: section.selected_place_city_id || undefined, ...(section.locationSettings ? { location_settings: section.locationSettings } : {}), description: section.description.trim(),
            logo_url: section.imageUrl || null, categories: section.categoryIds,
            services: section.services,
            catering_details: section.cateringDetails,
            animal_details: section.animalDetails,
            responsible_person: section.responsible,
            website: section.website.trim() || null, ...(section.profileLinks !== undefined && {profile_links:section.profileLinks}), email: section.contactEmail.trim() || null,
            phone: section.contactPhone.trim() || null,
            onboarding_request_key: progress.requestKeys.company,
          }),
        });
        const result = await response.json().catch(() => ({}));
        if (response.status === 429) setRetrySeconds(Number(response.headers.get("Retry-After")) || result.retryAfter || 10);
        if (response.status === 400) {
          // Only known, editable fields may trigger navigation. Keep the persisted
          // request key and any completed steps, even on the first submission.
          const field = result.field === "location_settings" ? "company-locations"
            : result.field === "city" ? "company-city"
            : result.field === "name" ? "company-title"
            : result.field === "logo_url" ? "company-photo"
            : result.field === "profile_links" ? "company-links"
            : result.field === "responsible_person" ? "company-responsible" : null;
          if (field) {
            setDraft({ ...progress, step: screenForField(field, progress), activeIntent: "company" });
            setError(uiErrorMessage(new Error(result.error ?? ""), uiText("Ui.text_18bcc117d9aba1")), field);
            return;
          }
        }
        if (!response.ok || !result.data?.id) throw new Error(result.error ?? uiText("Ui.text_18bcc117d9aba1"));
        progress = { ...progress, completed: { ...progress.completed, company: String(result.data.id),
          companySlug: typeof result.data.slug === "string" ? result.data.slug : undefined } };
        setDraft(progress);
        if (!isQuickStartContentSaved(progress) && !(await persist(progress))) throw new Error(uiText("Ui.text_ccc2418f8b9a6f"));
      }
      await clearAndContinue(progress);
    } catch (cause) {
      setError(uiErrorMessage(cause, uiText("setup.requestError")));
    } finally { finishInFlight.current = false; setSaving(false); }
  }

  function editReview(step: QuickStartScreen, intent?: QuickStartIntent) {
    if (compact) setOptionalOpen(step === "intro");
    void transition(compact && (step === "intro" || step === "location") ? "name" : step, intent ?? activeIntent);
  }

  const companyIssue = error && errorField?.startsWith("company-") ? errorField : null;
  // After the first attempt, keep all remaining hints in sync with edits.
  const detailIssues = draft.step === "details" && checkedDetails === activeIntent
    ? quickStartDetailIssues(draft, activeIntent, uiText).filter(issue => !compact || isSetupChoice(issue.field)) : [];
  function fieldMessage(field: string) {
    return errorField === field && error ? localizeSetupError(error, t)
      : detailIssues.find(issue => issue.field === field)?.message;
  }
  function fieldNotice(field: string) {
    const message = fieldMessage(field);
    return message && <p id={`quick-start-${field}-error`} role="alert" className="my-2 text-sm leading-5 text-red-300">{message}</p>;
  }
  function fieldProps(field: string) {
    return fieldMessage(field) ? { "aria-invalid": true, "aria-describedby": `quick-start-${field}-error` } : {};
  }
  function placeIssue(field: string, value: string) {
    const message = fieldMessage(field);
    if (!message) return;
    const country = field === "personCountry" || !countryCode(value.split(",").at(-1)?.trim() ?? "");
    return { country, message: country ? uiText("setup.countryRequired") : message };
  }
  const locationField = companyIssue?.startsWith("company-locations-") ? companyIssue
    : detailIssues.find(issue => issue.field.startsWith("company-locations-"))?.field;
  const locationIssue = locationField?.match(/^company-locations-(\d+)(-country)?$/);
  const personalLocationIssue = errorField?.match(/^person-locations-(\d+)(-country)?$/);
  const inlineIssue = errorField && (companyIssue || personalLocationIssue || ["name", "personCity", "personCountry", "person-locations", "city-audience", "goals", "primaryOccupation",
    "crew-departments", "crew-roles", "talent-roles", `${activeIntent}-category`, `${activeIntent}-title`,
    `${activeIntent}-city`, `${activeIntent}-links`, `${activeIntent}-price`].includes(errorField));
  const alert = error && <p id="quick-start-error" tabIndex={-1} role="alert" className="mt-2 scroll-mt-24 rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm leading-6 text-red-300">{localizeSetupError(error, t)}</p>;

  function renderPhotoInput(intent: QuickStartIntent, label: string, forProvider = false) {
    if (forProvider || intent === "crew" || intent === "talent") return renderPersonalArtwork(intent, label, forProvider);
    const data = draft.sections[intent] ?? createQuickStartIntentData();
    return <div className="space-y-3">
      <ContentUsageNotice context={intent === "company" ? "company" : "offer"} visibility="configured" />
      {data.imageUrl ? <div className="space-y-3"><Image src={data.imageUrl} alt={label} width={960} height={640} sizes="(max-width: 640px) 100vw, 720px" className="max-h-64 w-full rounded-xl border border-border object-contain" /><button type="button" onClick={() => forProvider ? update("providerImageUrl", "") : updateSection(intent, { imageUrl: "" })} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border px-4 text-sm text-text-secondary"><Trash2 size={15} /> {t("copy0")}</button></div> : <label className={`flex min-h-40 cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border bg-bg-primary p-5 text-center hover:border-gold/50 ${uploading ? "pointer-events-none opacity-60" : ""}`}><ImagePlus className="text-gold" /><span className="text-sm font-medium text-text-primary">{uploading ? uiText("Ui.text_5fd6ef633a74ed") : label}</span><span className="text-xs text-text-muted">{t("copy1")}</span><input type="file" accept="image/jpeg,image/png,image/webp,image/heic" className="sr-only" onChange={(event) => { void upload(event.target.files?.[0], intent, forProvider); event.currentTarget.value = ""; }} /></label>}
      {uploading && <p role="status" className="flex items-center gap-2 text-xs text-text-muted"><Loader2 size={14} className="animate-spin" /> {t("copy2")}</p>}
    </div>;
  }

  function renderArtworkReview() {
    const avatar = setupProfileAvatar(draft, savedProfile);
    const cover = draft.profileCoverUrl ?? savedProfile?.cover_image_url ?? "";
    return <>{avatar && <Image src={avatar} alt={t("copy22")} width={160} height={160} className="h-20 w-20 rounded-full object-cover" />}{cover && wantsProfileCover(draft.profilePresentation, draft.intents.includes("talent")) && <Image src={cover} alt={uiText("profile.sectionCover")} width={720} height={288} className="aspect-[5/2] w-full rounded-lg object-cover" />}</>;
  }

  function renderPersonalArtwork(intent: QuickStartIntent, label: string, forProvider: boolean) {
    const avatar = setupProfileAvatar(draft, savedProfile);
    const cover = draft.profileCoverUrl ?? savedProfile?.cover_image_url ?? "";
    const disabled = uploading || saving || retrySeconds > 0;
    const select = (field: "profileAvatarUrl" | "profileCoverUrl", src: string) => setDraft(current => ({ ...current, [field]: src, completed: { ...current.completed, profile: false } }));
    const uploadInput = (isCover: boolean) => <label className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-border px-3 text-sm text-text-secondary ${disabled ? "pointer-events-none opacity-50" : "hover:border-gold/50"}`}>
      <ImagePlus size={16} /><span>{uiText(isCover ? "profile.uploadCover" : "profile.photoUpload")}</span>
      <input type="file" disabled={disabled} accept="image/jpeg,image/png,image/webp,image/heic" className="sr-only" onChange={event => { void upload(event.target.files?.[0], intent, forProvider, isCover); event.currentTarget.value = ""; }} />
    </label>;
    return <div className="space-y-3">
      <ProfilePresentationPicker value={normalizeProfilePresentation(draft.profilePresentation)} onChange={value => update("profilePresentation", value)} disabled={disabled} />
      <ContentUsageNotice context="profile" visibility="configured" />
      {avatar && <Image src={avatar} alt={label} width={160} height={160} className="h-24 w-24 rounded-full border border-border object-cover" />}
      <p className="text-xs leading-5 text-text-muted">{uiText("ProfileArt.editable")}</p>
      <div className="flex flex-wrap gap-2">{uploadInput(false)}{avatar && <button type="button" disabled={disabled} onClick={() => {if (avatarArt.confirmRemoval()) select("profileAvatarUrl", "");}} className="min-h-11 rounded-lg border border-border px-3 text-sm text-text-secondary disabled:opacity-50">{t("copy0")}</button>}</div>
      <ExclusiveProfileArtPicker {...avatarArt.props} />
      {wantsProfileCover(draft.profilePresentation, draft.intents.includes("talent")) && <div className="space-y-3 pt-3">
        <p className="text-sm font-medium">{uiText("profile.sectionCover")} <span className="text-text-muted">{t("copy23")}</span></p>
        {cover && <Image src={cover} alt={uiText("profile.sectionCover")} width={720} height={288} className="aspect-[5/2] w-full rounded-lg object-cover" />}
        <div className="flex flex-wrap gap-2">{uploadInput(true)}{cover && <button type="button" disabled={disabled} onClick={() => {if (coverArt.confirmRemoval()) select("profileCoverUrl", "");}} className="min-h-11 rounded-lg border border-border px-3 text-sm text-text-secondary disabled:opacity-50">{t("copy0")}</button>}</div>
        <ExclusiveProfileArtPicker {...coverArt.props} />
      </div>}
      {uploading && <p role="status" className="text-xs text-text-muted">{t("copy2")}</p>}
    </div>;
  }

  function renderReviewLinks(section?: QuickStartIntentData, legacyWebsite?: string) {
    return profileLinksForEdit(section?.profileLinks, legacyWebsite).map((link, index) => link.url.trim() &&
      <ReviewRow key={index} label={link.label.trim() || uiText("ProfileLinks.number", {number: index + 1})} value={link.url} />);
  }

  function renderPrimaryOccupation() {
    return <>{fieldNotice("primaryOccupation")}<PrimaryOccupationPicker invalidDescription={fieldProps("primaryOccupation")["aria-describedby"]} occupationForm={occupationForm} id="quick-start-primary-occupation" positions={selectedRoles.map(role=>role.role)} selections={selectedRoles.map(item => ({departmentId: item.departmentId, roleId: `${item.departmentId}/${encodeURIComponent(item.role)}`}))} additionalValue={draft.additionalOccupation ?? null} onAdditionalChange={value=>update("additionalOccupation", value)} value={draft.primaryOccupation ?? null} onChange={value=>update("primaryOccupation", value)} /></>;
  }

  function renderRolePicker(intent: "crew" | "talent") {
    const data = draft.sections[intent] ?? createQuickStartIntentData();
    return <div className="space-y-5">
      {intent === "crew" && <CareerStageField value={draft.careerStage} onChange={value => {
        setError("");
        setDraft(current => ({...current, careerStage: value, completed: {...current.completed, profile: false}}));
      }} />}
      {fieldNotice(`${intent}-roles`)}
      {intent === "crew" && fieldNotice("crew-departments")}
      <SetupRolePicker includeCast={compact} invalidDescription={fieldProps(`${intent}-roles`)["aria-describedby"] ?? fieldProps("crew-departments")["aria-describedby"]} key={intent} intent={intent} value={data.roles} onToggle={item => toggleRole(item, intent)}
        learningDepartmentIds={intent === "crew" && isLearningStage(draft.careerStage) ? data.departmentIds : undefined}
        onLearningDepartmentToggle={id => updateSection("crew", { departmentIds: data.departmentIds.includes(id) ? data.departmentIds.filter(value => value !== id || data.roles.some(role => role.departmentId === id)) : [...data.departmentIds, id] })}
        roleLabel={(id, role) => getDepartmentRoleLabel(id, role, locale, animals, taxonomyText, occupationForm)}
        departmentLabel={id => getDeptLabel(departments.find(department => department.id === id)!, locale, animals, taxonomyText)}
        searchLabels={(id, role) => [getDepartmentRoleLabel(id, role, locale, animals, taxonomyText, occupationForm), ...(localizedRoleForms.get(`${id}:${role}`) ?? [])]} />
      {compact && renderPrimaryOccupation()}
      <details className="rounded-xl border border-border px-3">
        <summary className="min-h-11 cursor-pointer py-3 text-sm text-text-secondary">{uiText("CrewRolePicker.wording")}</summary>
        <div className="space-y-3 pb-3"><OccupationFormSelect value={occupationForm} onChange={value => update("occupationForm", value)} />
          <p className="text-xs leading-5 text-text-muted">{uiText("occupation.focusExplanation")}</p>
        </div>
      </details>
    </div>;
  }

  function renderContact(intent: "location" | "equipment" | "company", data: QuickStartIntentData) {
    const company = intent === "company";
    const person = data.responsible ?? (compact ? draft.accountPerson : null) ?? NEW_RESPONSIBLE_PERSON;
    return <ResponsiblePersonFields errors={responsibleErrors} company={company} value={person}
      accountPrefill compactWhenProfile={intent === "equipment"} onChange={value => {
        if (Object.keys(responsibleErrors).length) setResponsibleErrors(responsiblePersonErrors(value, company));
        updateSection(intent, {responsible: value});
        if (compact) setDraft(current => ({...current, accountPerson: {...NEW_RESPONSIBLE_PERSON, firstName: value.firstName, lastName: value.lastName},
          name: [value.firstName, value.lastName].join(" ").trim(), completed: {...current.completed, profile: false}}));
      }} />;
  }

  function renderDetails() {
    if (activeIntent === "crew") return renderRolePicker("crew");
    if (activeIntent === "talent") return renderRolePicker("talent");
    if (activeIntent === "search") return <p className="rounded-xl border border-border bg-bg-primary p-5 text-sm leading-6 text-text-secondary">{t("copy8")}</p>;
    const intent = activeIntent;
    const data = draft.sections[intent] ?? createQuickStartIntentData();
    if (intent === "location" || intent === "equipment") {
      const choices = QUICK_START_CATEGORIES[intent];
      return <div className="space-y-5">
        {!enteringData && <>
        {intent === "equipment" ? <>
          <p className="rounded-xl border border-border bg-bg-primary p-4 text-sm leading-6 text-text-secondary">
            <span className="mb-1 block font-semibold text-text-primary">{uiText("FundusEntry.name")}</span>
            {uiText("FundusEntry.hint")}
          </p>
          <label className="flex min-h-12 items-center gap-3 text-sm text-text-primary">
            <input type="checkbox" checked={!data.offerLater} onChange={event => updateSection(intent, { offerLater: !event.target.checked })} />
            {providerText("addOffer")} · {uiText("Fundus.optional")}
          </label>
        </> : <>
          {!compact && <p className="rounded-xl border border-border bg-bg-primary p-4 text-sm leading-6 text-text-secondary">{providerText("multiple")}</p>}
          <label className="flex min-h-12 items-center gap-3 text-sm text-text-primary"><input type="checkbox" checked={data.offerLater === true} onChange={event => updateSection(intent, { offerLater: event.target.checked })} />{providerText("offerLater")}</label>
        </>}
        {!data.offerLater && <>
        <div id={`quick-start-${intent}-category`} tabIndex={-1} role="group" {...fieldProps(`${intent}-category`)}>
        {fieldNotice(`${intent}-category`)}
        {intent === "equipment" ? <MarketplaceCategoryPicker value={data.category} onChange={value=>updateSection(intent,{category:value})} /> : <div>{!compact && <p className="mb-2 text-sm font-medium text-text-primary">{t("copy9")}</p>}<div className="grid gap-2 sm:grid-cols-2">{choices.map((item) => <button key={item.value} type="button" aria-pressed={data.category === item.value} onClick={() => updateSection(intent, { category: item.value })} className={`min-h-14 min-w-0 rounded-xl border px-4 py-3 text-start ${data.category === item.value ? "border-gold bg-gold/10" : "border-border bg-bg-primary"}`}><span className="block break-words text-sm font-semibold text-text-primary">{taxonomyLabel(item.label, uiText)}</span>{item.example !== item.label && <span className="mt-1 block break-words text-xs text-text-muted">{taxonomyLabel(item.example, uiText)}</span>}</button>)}</div></div>}
        </div>
        </>}
        </>}
        {!choosing && !data.offerLater && <>
        {renderContact(intent, data)}
        <div><label htmlFor={`quick-start-${intent}-title`} className="mb-2 block text-sm font-medium text-text-primary">{t("copy10")}<span className="text-gold">*</span></label>{fieldNotice(`${intent}-title`)}<input {...fieldProps(`${intent}-title`)} id={`quick-start-${intent}-title`} maxLength={200} value={data.title} onChange={(event) => updateSection(intent, { title: event.target.value })} placeholder={intent === "location" ? uiText("Ui.text_0db8a8c4620ad1") : uiText("Ui.text_d55cb9291e7b66")} className={inputClass} /></div>
        <div><label htmlFor={`quick-start-${intent}-city`} className="mb-2 block text-sm font-medium text-text-primary">{t("copy11")}<span className="text-gold">*</span></label><PlaceField cityFirst={intent === "equipment"} issue={placeIssue(`${intent}-city`, data.city)} id={`quick-start-${intent}-city`} value={data.city} selectedCityId={data.selected_place_city_id} onChange={(value, cityId) => updateSection(intent, { city: value, selected_place_city_id: cityId || "" })} required /></div>
        </>}
      </div>;
    }
    const company = draft.sections.company ?? createQuickStartIntentData();
    return <div className="space-y-4">
      {!choosing && <>
      <p className="text-sm leading-6 text-text-secondary">{companyCopy("contactHint")}</p>
      {companyIssue === "company-responsible" && alert}
      {renderContact("company", company)}
      <div><label htmlFor="quick-start-company-title" className="mb-2 block text-sm font-medium text-text-primary">{t("copy13")}<span className="text-gold">*</span></label>{fieldNotice("company-title")}<input {...fieldProps("company-title")} id="quick-start-company-title" autoComplete="organization" maxLength={200} value={company.title} onChange={(event) => updateSection("company", { title: event.target.value })} placeholder={t("copy14")} className={inputClass} /></div>
      <div><label htmlFor="quick-start-company-city" className="mb-2 block text-sm font-medium text-text-primary">{t("copy15")}<span className="text-gold">*</span></label><PlaceField issue={placeIssue("company-city", company.city)} id="quick-start-company-city" value={company.city} selectedCityId={company.selected_place_city_id} onChange={(value, cityId) => updateSection("company", { city: value, selected_place_city_id: cityId || "" })} required /></div>
      <div id="quick-start-company-locations" tabIndex={-1} className="scroll-mt-24">
        {companyIssue === "company-locations" && alert}
        <ProfileLocationsEditor id="quick-start-company-locations" company compactPrimaryLabel
          issue={locationIssue ? { index: Number(locationIssue[1]), country: !!locationIssue[2], message: fieldMessage(locationIssue[0])! } : undefined}
          value={readLocationSettings(company.locationSettings)} onChange={locationSettings => updateSection("company", { locationSettings })} primary={{location: company.city, selectedCityId: company.selected_place_city_id ?? ""}} onPrimaryChange={place => updateSection("company", {city: place.location, selected_place_city_id: place.selectedCityId})} />
      </div>
      </>}
      {!enteringData && <div id="quick-start-company-categories" tabIndex={-1} role="group" {...fieldProps("company-categories")}>
        {fieldNotice("company-categories")}
        <CompanyCategoryPicker value={company.categoryIds} label={companyCategoryLabel} onToggle={id => {
          const selected = company.categoryIds.includes(id);
          const categoryIds = selected ? company.categoryIds.filter(value => value !== id) : [...company.categoryIds, id];
          updateSection("company", {categoryIds, ...(selected && id === CATERING_COMPANY_CATEGORY.id ? {cateringDetails: EMPTY_CATERING_COMPANY_DETAILS} : {}), ...(selected && id === SAFETY_MEDICAL_COMPANY_CATEGORY_ID ? {services: []} : {})});
        }} />
        <p className="mt-2 text-xs leading-5 text-text-muted">{t("copy20")}</p>
      </div>}
    </div>;
  }

  function renderOptionalDetails() {
    const offer = activeIntent === "location" || activeIntent === "equipment";
    const firstProvider = draft.intents.find(intent => intent === "location" || intent === "equipment");
    const showProvider = offer && !hasProfileIntent && activeIntent === firstProvider;
    return <div className="space-y-6">
      {showProvider && <section className="space-y-4"><h3 className="font-semibold text-text-primary">{providerText("title")}</h3>{renderPhotoInput(activeIntent, t("copy22"), true)}<label className="block text-sm text-text-primary">{t("copy24")} {t("copy23")}<textarea value={draft.talentIntro} onChange={event => update("talentIntro", event.target.value)} rows={3} maxLength={1200} className="mt-2 w-full rounded-xl border border-border bg-bg-primary p-3 text-base text-text-primary" /></label><GenieWritingAssistant area="profile" value={draft.talentIntro} onApply={(text) => update("talentIntro", text)} maxLength={1200} contextKey={`quick-start:${activeIntent}:provider-intro`} disabled={uploading || saving || retrySeconds > 0} /><p className="text-xs text-text-muted">{providerText("photoHelp")}</p></section>}
      {offer && draft.sections[activeIntent]?.offerLater ? (!showProvider && <p className="text-sm text-text-muted">{providerText("multiple")}</p>) : renderOfferOptionalDetails()}
      {activeIntent === "company" && <p className="text-sm leading-6 text-text-secondary">{uiText("CompanyNews.description")}</p>}
      {fieldNotice(`${activeIntent}-links`)}
      {activeIntent !== 'search' && <ProfileLinksEditor id={`quick-start-${activeIntent}-links`} value={profileLinksForEdit(draft.sections[activeIntent]?.profileLinks,draft.sections[activeIntent]?.website)} onChange={links=>updateSection(activeIntent,{profileLinks:links,website:links[0]?.url??''})}/>}

    </div>;
  }

  function renderOfferOptionalDetails() {
    if (activeIntent === "search") return <div className="rounded-xl border border-border bg-bg-primary p-5"><p className="text-sm leading-6 text-text-secondary">{t("copy21")}</p></div>;
    if (activeIntent === "crew" || activeIntent === "talent") {
      const intent = activeIntent;
      const data = draft.sections[intent] ?? createQuickStartIntentData();
      return <div className="space-y-5"><div><p className="mb-3 text-sm font-medium text-text-primary">{t("copy22")}<span className="text-text-muted">{t("copy23")}</span></p>{renderPhotoInput(intent, uiText("Ui.text_d4186e3b183651"))}</div><div><label htmlFor="quick-start-talent-intro" className="mb-2 block text-sm font-medium text-text-primary">{t("copy24")}<span className="text-text-muted">{t("copy23")}</span></label><textarea id="quick-start-talent-intro" rows={4} maxLength={1200} value={draft.talentIntro} onChange={(event) => update("talentIntro", event.target.value)} placeholder={t("copy26")} className="w-full rounded-xl border border-border bg-bg-primary p-4 text-base text-text-primary outline-none focus:border-gold" /><GenieWritingAssistant area="profile" value={draft.talentIntro} onApply={(text) => update("talentIntro", text)} maxLength={1200} contextKey="quick-start:person:intro" disabled={uploading || saving || retrySeconds > 0} /><p className="mt-1 text-xs text-text-muted">{t("copy27")}</p></div>{data.imageUrl && <p className="text-xs text-text-muted">{t("copy28")}</p>}</div>;
    }
    const intent = activeIntent;
    const data = draft.sections[intent] ?? createQuickStartIntentData();
    const isCompany = intent === "company";
    return <div className="space-y-5">
      <div><label htmlFor={`quick-start-${intent}-description`} className="mb-2 block text-sm font-medium text-text-primary">{t("copy29")}<span className="text-text-muted">{t("copy23")}</span></label><textarea id={`quick-start-${intent}-description`} rows={4} maxLength={3000} value={data.description} onChange={(event) => updateSection(intent, { description: event.target.value })} placeholder={isCompany ? uiText("Ui.text_fada6ff49d041c") : intent === "location" ? uiText("Ui.text_f41060be8f2953") : uiText("Ui.text_b6e68f42fd1cd5")} className="w-full rounded-xl border border-border bg-bg-primary p-4 text-base text-text-primary outline-none focus:border-gold" /><GenieWritingAssistant area={isCompany ? "company" : intent === "location" ? "location" : "marketplace"} value={data.description} onApply={(text) => updateSection(intent, { description: text })} maxLength={3000} contextKey={`quick-start:${intent}:description`} disabled={uploading || saving || retrySeconds > 0} /><p className="mt-1 text-xs text-text-muted">{t("copy31")}{isCompany ? uiText("Ui.text_e65e76a883a279") : uiText("Ui.text_4dd9b42733982a")}.</p></div>
      <div id={`quick-start-${intent}-photo`} tabIndex={-1} className="scroll-mt-24">{companyIssue === "company-photo" && alert}<p className="mb-3 text-sm font-medium text-text-primary">{isCompany ? t("copy94") : uiText("Ui.text_d6b55d5c6bb64d")} <span className="text-text-muted">{t("copy23")}</span></p>{renderPhotoInput(intent, isCompany ? uiText("Ui.text_e072332fb9f69e") : uiText("Ui.text_9b3b7d07ded069"))}</div>
      {isCompany ? <div className="space-y-4 rounded-xl border border-border bg-bg-primary p-4"><p className="text-sm font-medium text-text-primary">{t("copy33")}<span className="text-text-muted">{t("copy23")}</span></p><div><label htmlFor="quick-start-company-email" className="mb-2 block text-sm text-text-primary">{t("copy35")}</label><input id="quick-start-company-email" type="email" autoComplete="email" maxLength={200} value={data.contactEmail} onChange={(event) => updateSection("company", { contactEmail: event.target.value })} placeholder={t("copy36")} className={inputClass} /></div><div><label htmlFor="quick-start-company-phone" className="mb-2 block text-sm text-text-primary">{t("copy37")}</label><input id="quick-start-company-phone" type="tel" autoComplete="tel" maxLength={80} value={data.contactPhone} onChange={(event) => updateSection("company", { contactPhone: event.target.value })} placeholder={t("copy38")} className={inputClass} /></div></div> : <div className="rounded-xl border border-border bg-bg-primary p-4"><p className="mb-3 text-sm text-text-primary">{t("copy41")}<span className="text-text-muted">{t("copy23")}</span></p><div className="space-y-2"><CurrencySelect value={data.currency} onChange={currency => updateSection(intent, {currency})} /><ListingPriceOptions onRequest={data.priceOnRequest} negotiable={data.priceNegotiable === true} onChange={value => updateSection(intent, value)} />{!data.priceOnRequest && <div><label htmlFor={`quick-start-${intent}-price`} className="mb-2 mt-3 block text-sm text-text-primary">{uiText("Regional.pricePerDay")}</label>{fieldNotice(`${intent}-price`)}<input {...fieldProps(`${intent}-price`)} id={`quick-start-${intent}-price`} type="number" min="0" step="1" value={data.price} onChange={(event) => updateSection(intent, { price: event.target.value })} placeholder={t("copy44")} className={inputClass} /></div>}</div></div>}
      {isCompany && isAnimalCompany(data.categoryIds) && <AnimalCompanyFields value={data.animalDetails} onChange={animalDetails => updateSection("company", { animalDetails })} />}
      {isCompany && data.categoryIds.includes(CATERING_COMPANY_CATEGORY.id) && <div className="rounded-xl border border-border bg-bg-primary p-4"><p className="mb-3 text-sm font-medium text-text-primary">{t("copy45")}<span className="text-text-muted">{t("copy23")}</span></p><CateringCompanyFields value={data.cateringDetails} onChange={(cateringDetails) => updateSection("company", { cateringDetails })} /></div>}
      {isCompany && data.categoryIds.includes(SAFETY_MEDICAL_COMPANY_CATEGORY_ID) && <SafetyMedicalServiceFields value={data.services} onChange={(services) => updateSection("company", { services })} />}
    </div>;
  }

  const finishedOffers = finished ? (["location", "equipment"] as const).flatMap(kind => {
    const id = finished.completed.listings[kind];
    return id ? [{ id, kind, title: finished.sections[kind]?.title ?? "" }] : [];
  }) : [];

  if (!ready) return <div className="min-h-screen bg-bg-primary px-4 pt-20 text-center text-sm text-text-muted"><Loader2 className="mx-auto mb-3 animate-spin" />{t("copy47")}</div>;
  if (loadError) return <div className="min-h-[75vh] bg-bg-primary px-4 pb-8 pt-8 sm:pt-12"><section className="mx-auto max-w-xl rounded-2xl border border-border bg-bg-secondary p-6 text-center"><p role="alert" className="text-sm leading-6 text-red-300">{localizeSetupError(loadError, t)}</p><p className="mt-2 text-xs leading-5 text-text-muted">{t("copy48")}</p><button type="button" onClick={() => { setReady(false); setLoadError(""); setLoadAttempt((value) => value + 1); }} className="mt-5 min-h-12 rounded-xl bg-gold px-5 text-sm font-semibold text-bg-primary">{t("copy49")}</button></section></div>;

  const personalResult = finished?.compactSetup && finished.completed.profile && finished.intents.includes("crew");
  const showSpotlight = user?.id && (isNewRegistration || (startedWithoutProfile && !providerEntry));
  const showBoth = personalResult && !fundusLater && showSpotlight;
  if (finished) return <div data-web-account="setup-result" className="min-h-screen bg-bg-primary px-3 pt-4 pb-[calc(7rem+env(safe-area-inset-bottom))] sm:pt-12">
    <section className={`mx-auto rounded-xl border border-border bg-bg-secondary p-4 [overflow-wrap:anywhere] sm:p-6 ${showBoth ? "max-w-5xl" : "max-w-xl"}`}>
    {personalResult ? (
      <h1 className="flex items-center gap-2 border-b border-border pb-3 text-sm font-semibold">
        <CheckCircle2 size={20} aria-hidden className="shrink-0 text-gold" />
        {profilePublic ? uiText("Ui.text_90dcfa548fa27f") : uiText("Ui.text_7dbb1c94689383")}
      </h1>
    ) : <>
    <CheckCircle2 size={36} className="mb-5 text-gold" />
    <p className="mb-2 text-xs font-semibold text-gold">{t("copy50")}</p>
    <h1 className="font-display text-2xl font-bold sm:text-3xl">{finishedOffers.length && !finished.completed.profile && !finished.completed.company ? offersText("accountReady") : finished.completed.profile ? profilePublic ? uiText("Ui.text_90dcfa548fa27f") : uiText("Ui.text_7dbb1c94689383") : finished.completed.company ? uiText("Ui.text_b9fb2d98e35cc0") : finished.intents.every(intent => intent === "search") ? uiText("Ui.text_14e36d94e6b4ed") : uiText("Ui.text_34a8feea167284")}</h1>
    <p className="mt-4 text-sm leading-6 text-text-secondary">{finished.completed.profile ? profilePublic ? uiText("Ui.text_6486ba90a4a392") : uiText("Ui.text_38e0f62f3d81d2") : finished.completed.company ? uiText("Ui.text_b99e031b3668e1") : uiText("Ui.text_175d0b1d21a866")}</p>
    </>}
    <div className={personalResult ? "mt-4 space-y-3" : "mt-6 space-y-3"}>
      {personalResult && (!fundusLater || showSpotlight) && <div className={showBoth ? "grid gap-4 border-b border-border pb-4 md:grid-cols-2 md:gap-0" : "border-b border-border pb-4"}>
      {!fundusLater && (
        <section data-setup-fundus aria-label={uiText("FundusEntry.name")} className={`flex min-w-0 flex-col gap-3 ${showBoth ? "border-b border-border pb-4 md:border-b-0 md:border-e md:pe-6 md:pb-0" : ""}`}>
          <h2 className="flex items-start gap-3 text-xl font-bold leading-tight sm:text-2xl">
            <Package size={25} aria-hidden className="mt-0.5 shrink-0 text-gold"/><span>{uiText("FundusEntry.name")}</span>
          </h2>
          <p className="text-sm leading-5 text-text-secondary">{start("areas")}</p>
          <div className="flex flex-wrap gap-1 sm:gap-2">{fundusAreas.map(area => {
            const selected = areas.includes(area);
            const label = area === "costume" ? uiText("menu.marketCostumes") : area === "props" ? uiText("menu.marketProps") : uiText("Fundus.kind.equipment");
            return <button key={area} type="button" aria-pressed={selected} data-setup-area={area}
              onClick={() => setAreas(previous => previous.includes(area) ? previous.filter(id => id !== area) : [...previous, area])}
              className={`min-h-11 min-w-0 grow rounded border px-1 text-xs font-semibold sm:px-2 sm:text-sm ${selected ? "border-gold bg-gold/10 text-gold" : "border-border bg-bg-primary hover:border-gold/60"}`}>
              {label}
            </button>;
          })}</div>
          <p className="flex gap-2 text-xs leading-5 text-text-secondary"><Lock size={14} aria-hidden className="mt-0.5 shrink-0"/>{uiText("FundusEntry.hint")}</p>
          <div className="mt-auto grid grid-cols-[minmax(0,3fr)_minmax(0,2fr)] items-stretch gap-2">
            <Link prefetch={false} href={areas.length ? "/dashboard/fundus?" + areas.map(area => "area=" + area).join("&") : "/dashboard/fundus"}
              className="inline-flex min-h-11 min-w-0 items-center justify-center gap-2 rounded bg-gold px-2 py-2 text-center text-sm font-bold text-bg-primary">
              {uiText("FundusProfile.setup")}<ArrowRight size={16} aria-hidden className="hidden shrink-0 rtl:rotate-180 sm:inline"/>
            </Link>
            <button type="button" className="min-h-11 grow text-sm text-text-secondary hover:underline" onClick={() => setFundusLater(true)}>{uiText("FocusInvitation.later")}</button>
          </div>
        </section>
      )}
      {showSpotlight && <div data-setup-focus className={showBoth ? "flex min-w-0 flex-col md:ps-6" : "min-w-0"}>
        <FocusInvitation setup />
      </div>}
      </div>}
      {!finished.compactSetup && finished.completed.profile && needsPublicSetupProfile(finished.intents) && (
        <nav aria-label={uiText("FundusEntry.name")} className="rounded-xl border border-gold/30 bg-bg-primary">
          <Link href="/dashboard/fundus" prefetch={false} className="flex min-h-12 items-center gap-3 rounded-t-xl px-4 py-3 text-sm hover:bg-bg-elevated">
            <Package size={20} aria-hidden="true" className="shrink-0 text-gold" />
            <span className="min-w-0 flex-1 break-words">
              <span className="block font-semibold text-gold">{uiText("FundusEntry.open")}</span>
              <span className="mt-1 block text-xs leading-5 text-text-secondary">{uiText("FundusEntry.hint")}</span>
            </span>
            <ArrowRight size={16} aria-hidden="true" className="shrink-0 text-gold rtl:rotate-180" />
          </Link>
          <div className="flex flex-wrap gap-2 px-3 pb-3">
            {fundusAreas.map(area => (
              <Link key={area} href={`/dashboard/fundus?area=${area}`} prefetch={false}
                className="flex min-h-11 min-w-0 grow items-center justify-center rounded-lg border border-border px-3 py-2 text-center text-sm text-text-primary hover:border-gold hover:text-gold [overflow-wrap:anywhere]">
                {uiText(`Fundus.kind.${area}`)}
              </Link>
            ))}
          </div>
        </nav>
      )}
      {finished.completed.company && finished.intents.includes("company") && (
        <Link href={`/company-dashboard?company_id=${encodeURIComponent(finished.completed.company)}&tab=catalog`} prefetch={false}
          className="flex min-h-12 items-center gap-3 rounded-xl border border-gold/30 bg-bg-primary px-4 py-3 text-sm font-semibold text-gold hover:border-gold">
          <Package size={20} aria-hidden="true" className="shrink-0" />
          <span className="min-w-0 flex-1 break-words">{uiText("FundusEntry.company")}</span>
          <ArrowRight size={16} aria-hidden="true" className="shrink-0" />
        </Link>
      )}
      {!personalResult && showSpotlight && (
        <div data-setup-focus className="border-b border-border pb-3">
          <FocusInvitation />
        </div>
      )}
      {finished.completed.profile && <ProjectCreditSuggestions />}
      {finishedOffers.length > 0 && <SetupCompletionOffers offers={finishedOffers} />}
      {finished.completed.profile && finished.intents.some(intent => intent === "location" || intent === "equipment") && <Link href="/inserat" className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-gold px-5 text-sm font-semibold text-bg-primary">{providerText("addOffer")}<ArrowRight size={16} /></Link>}

      {finished.completed.profile && user?.id && <a href={`/profile/${encodeURIComponent(user.id)}`} className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-border px-5 text-sm font-semibold text-text-primary">{profilePublic ? uiText("nav.publicProfile") : uiText("profile.viewProfile")}<ArrowRight size={16} /></a>}
      {finished.completed.company && <a href={completedCompanyHref(finished.completed)!} className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-gold/30 px-5 text-sm font-semibold text-gold">{t("copy52")}<ArrowRight size={16} /></a>}
      {finished.intents.length === 1 && finished.intents[0] === "search" && (
        <Link href="/search" className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-gold px-5 text-sm font-semibold text-bg-primary">{t("searchFinish")}<ArrowRight size={16} /></Link>
      )}
      <Link href="/" className={`flex min-h-12 items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold ${personalResult || finishedOffers.length || finished.intents[0] === "search" ? "border border-border text-text-secondary" : "bg-gold text-bg-primary"}`}>{t("copy51")}<ArrowRight size={16} /></Link>
      {finished.completed.company && !finished.completed.profile && !profileExists && <div className="border-t border-border pt-4"><p className="text-sm leading-6 text-text-secondary">{companyCopy("completionHint")}</p><Link href="/profile" className="mt-3 flex min-h-12 items-center justify-center rounded-xl border border-border px-4 py-3 text-center text-sm font-semibold text-text-primary">{companyCopy("optionalCrew")}</Link></div>}
      {redirectTo && redirectTo !== "/dashboard" && <button type="button" onClick={() => router.replace(redirectTo)} className="flex min-h-12 w-full items-center justify-center rounded-xl border border-border px-4 text-sm text-text-primary">{t("copy54")}</button>}
    </div>
  </section></div>;
  const pauseButton = !completionPending && <button type="button" disabled={pauseDisabled} onClick={finishLater}
    className="inline-flex min-h-11 items-center justify-center py-2 text-sm font-medium text-gold hover:underline disabled:opacity-50">{t("finishLater")}</button>;
  if (draft.welcomeAcknowledged === false) return <div data-web-account="setup-welcome" className="min-h-screen bg-bg-primary px-4 pt-8 pb-[calc(7rem+env(safe-area-inset-bottom))] sm:pt-12"><section className="mx-auto max-w-xl rounded-2xl border border-border bg-bg-secondary p-5 sm:p-7">
    <CheckCircle2 size={32} className="mb-5 text-gold" /><p className="mb-2 text-xs font-semibold text-gold">{t("copy55")}</p>
    <h1 className="font-display text-2xl font-bold sm:text-3xl">{t("copy56")}</h1>
    <p className="mt-4 text-sm leading-6 text-text-secondary">{t("copy57")}</p>
    <div className="mt-5 rounded-xl border border-border bg-bg-primary p-4"><p className="flex items-center gap-2 text-sm font-semibold"><UserRound size={17} className="text-gold" />{t("copy58")}</p><p className="mt-2 text-sm leading-6 text-text-muted">{t("copy59")}</p><p className="mt-2 text-xs leading-5 text-text-muted">{t("copy60")}</p></div>
    <p className="mt-4 flex items-start gap-2 text-sm leading-6 text-text-secondary">
      <Package size={17} aria-hidden="true" className="mt-1 shrink-0 text-gold" />
      <span className="min-w-0 break-words">{uiText("FundusEntry.welcome")}</span>
    </p>
    {alert}
    <button type="button" disabled={saving} onClick={async () => { setSaving(true); setError(""); const next = { ...draft, welcomeAcknowledged: true }; if (await persist(next)) setDraft(next); setSaving(false); }} className="mt-6 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-gold px-5 text-sm font-semibold text-bg-primary disabled:opacity-50">{saving ? t("copy101") : t("start")}<ArrowRight size={17} /></button>
    <div className="mt-2 text-center">{pauseButton}</div>
    <p className="mt-4 flex items-start gap-2 text-xs leading-5 text-text-muted"><Lock size={14} className="mt-0.5 shrink-0" />{t("copy61")}</p>
  </section></div>;

  return <div data-web-account="setup" className="min-h-screen bg-bg-primary px-4 pb-[calc(7rem+env(safe-area-inset-bottom))] pt-6 sm:pt-10">
    <div className={compact ? "mx-auto w-full max-w-5xl md:grid md:grid-cols-[13rem_minmax(0,1fr)] md:gap-x-10" : "mx-auto w-full max-w-2xl"}>
      {compact && <ol className="mb-6 grid grid-cols-4 gap-1 self-start border-b border-border md:sticky md:top-28 md:grid-cols-1 md:border-0">
        {(["begin", "choose", "info", "review"] as const).map((key, index) => {
          const active = index === currentIndex;
          const label = start(key);
          return <li key={key} aria-current={active ? "step" : undefined}
            className={`flex min-w-0 flex-col items-center gap-1 border-b-2 py-3 text-center text-xs font-semibold [overflow-wrap:anywhere] md:flex-row md:gap-3 md:border-s-2 md:border-b-0 md:px-4 md:text-start md:text-sm ${active ? "border-gold bg-bg-secondary text-gold" : "border-transparent text-text-muted"}`}>
            <span aria-hidden className="font-mono">{index < currentIndex ? "✓" : index + 1}</span>{label}
          </li>;
        })}
      </ol>}
      <div className="min-w-0">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-x-3">
        {compact ? <p className="text-sm font-semibold text-text-secondary">{t("stepCounter", {current:currentIndex+1,total:screens.length})}</p>
          : <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold">{t("copy62")}</p>}
        {pauseButton}
      </div>
      {compact ? <div role="status" aria-live="polite" className="mb-3 min-h-4 text-xs text-text-muted">{localizeSetupMessage(saveLabel, t)}</div> :
      <div className="mb-5 flex items-center justify-between gap-4" aria-label={t("stepCounter", {current:currentIndex+1,total:screens.length})}><span className="text-sm font-semibold text-text-secondary">{t("stepCounter", {current:currentIndex+1,total:screens.length})}</span><span role="status" aria-live="polite" className="text-xs text-text-muted">{localizeSetupMessage(saveLabel, t)}</span></div>}
      {!compact && <div className="mb-6 h-1.5 overflow-hidden rounded-full bg-bg-elevated"><div className="h-full rounded-full bg-gold transition-all" style={{ width: `${((currentIndex + 1) / screens.length) * 100}%` }} /></div>}
      <h1 className={compact ? "mb-3 break-words [font-family:var(--font-anton)] text-3xl uppercase leading-tight text-text-primary sm:text-4xl" : "mb-2 break-words font-display text-2xl font-bold text-text-primary sm:text-3xl"}>
        {compact ? <>{currentContent.title.replace(/[?؟？]$/, "")}<span className="text-gold">{currentContent.title.match(/[?؟？]$/)?.[0] ?? "."}</span></> : localizeSetupMessage(currentContent.title, t)}
      </h1>
      <p className="mb-6 max-w-2xl text-sm leading-6 text-text-muted">{localizeSetupMessage(currentContent.description, t)}</p>

      <section className={compact ? "min-w-0 space-y-5 border-y border-border bg-bg-secondary px-4 py-4 sm:px-7" : "min-w-0 rounded-2xl border border-border bg-bg-secondary p-4 sm:p-7"}>
        {draft.step === "name" && fieldNotice("name")}
        {draft.step === "name" && !contactIntent && (draft.name && !draft.accountPerson ? <div><label htmlFor="quick-start-name" className="mb-2 block text-sm font-medium text-text-primary">{t("copy65")}<span className="text-gold">*</span></label><input id="quick-start-name" autoComplete="name" maxLength={120} value={draft.name} onChange={(event) => update("name", event.target.value)} placeholder={t("copy66")} className={inputClass} aria-describedby="quick-start-name-help" /><p id="quick-start-name-help" className="mt-2 text-xs leading-5 text-text-muted">{t("copy67")}</p></div> : <ResponsiblePersonFields identityOnly accountPrefill value={draft.accountPerson ?? NEW_RESPONSIBLE_PERSON} errors={responsibleErrors} onChange={person => { setError(""); if (Object.keys(responsibleErrors).length) setResponsibleErrors(responsiblePersonErrors(person)); setDraft(current => ({ ...current, accountPerson: person, name: `${person.firstName} ${person.lastName}`.trim() })); }} />)}

        {enteringData && !hasProfileIntent && renderDetails()}
        {showPlace && <PlaceField personal issue={placeIssue(errorField === "personCountry" ? "personCountry" : "personCity", draft.personCountry)} id="quick-start-person-city" selectedCityId={draft.personPlaceCityId} value={[draft.personCity, draft.personCountry].filter(Boolean).join(", ")} onChange={updatePersonalPlace} required={needsProfile} />}
        {showPlace && needsProfile && <div id="quick-start-person-locations" tabIndex={-1} className="scroll-mt-24 space-y-4">
          {errorField === "person-locations" && alert}
          {renderLocationPrivacy()}
          <ProfileLocationsEditor id="quick-start-person-locations" mapManagedBySetup={initialPrivacy || (!profileExists && mapHiddenByPrivacy)}
            issue={personalLocationIssue ? { index: Number(personalLocationIssue[1]), country: !!personalLocationIssue[2], message: fieldMessage(personalLocationIssue[0])! } : undefined}
            value={readLocationSettings(draft.personLocationSettings ?? savedProfile?.crew?.location_settings)} onChange={value => update("personLocationSettings", value)} primary={{location: [draft.personCity, draft.personCountry].filter(Boolean).join(", "), selectedCityId: draft.personPlaceCityId ?? ""}}
            onPrimaryChange={place => updatePersonalPlace(place.location, place.selectedCityId)} />
        </div>}

        {draft.step === "goals" && fieldNotice("goals")}
        {draft.step === "goals" && compact && <div id="quick-start-goals" tabIndex={-1} className="divide-y divide-border">
          {QUICK_START_NEW_INTENTS.map(id => {
            const {title, detail, Icon} = entryPaths[id];
            return <button type="button" key={id} data-setup-path={id} disabled={saving || retrySeconds > 0}
              onClick={() => void transition("details", id, selectQuickStartIntent(draft, id))}
              className="group flex w-full items-center gap-4 py-5 text-start hover:text-gold focus-visible:outline-2 focus-visible:outline-gold disabled:opacity-60">
              <Icon size={24} aria-hidden className="shrink-0 text-gold"/>
              <span className="min-w-0 flex-1"><span className="block text-lg font-bold">{title}</span>
                <span className="mt-1 block text-sm leading-5 text-text-secondary">{detail}</span></span>
              <ArrowRight size={18} aria-hidden className="shrink-0 text-gold rtl:rotate-180"/>
            </button>;
          })}
        </div>}
        {draft.step === "goals" && !compact && <div id="quick-start-goals" {...fieldProps("goals")} tabIndex={-1} role="radiogroup" aria-label={uiText("setup.goalsTitle")} className="grid gap-3 sm:grid-cols-2">{paths.map(({ id, detail, Icon }) => { const selected = draft.intents.length === 1 && draft.intents[0] === id; return <label key={id} className={`flex min-h-24 min-w-0 cursor-pointer focus-within:ring-2 focus-within:ring-gold items-start gap-3 rounded-xl border p-4 text-start transition-colors ${selected ? "border-gold bg-gold/10" : "border-border bg-bg-primary hover:border-gold/50"}`}><input type="radio" name="quick-start-intent" value={id} checked={selected} onChange={() => toggleIntent(id)} className="sr-only" /><span className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${selected ? "bg-gold/15 text-gold" : "bg-bg-elevated text-text-muted"}`}><Icon size={19} /></span><span className="min-w-0 flex-1"><span className="block break-words text-sm font-semibold text-text-primary">{intentTitle(id)}</span><span className="mt-1 block break-words text-xs leading-5 text-text-muted">{localizeSetupMessage(detail, t)}</span></span><span aria-hidden="true" className={`mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-xs ${selected ? "border-gold bg-gold text-bg-primary" : "border-border text-transparent"}`}>✓</span></label>; })}</div>}

        {draft.step === "goals" && (!compact || redirectTo.split(/[?#]/)[0] === "/schools/manage") && <div className="mt-4"><SchoolProfileGuide compact showStartAction initiallyOpen={redirectTo.split(/[?#]/)[0] === "/schools/manage"} /></div>}

        {draft.step === "details" && <div>
          {detailIntents.length > 1 && <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-bg-primary px-3 py-2"><span className="text-xs text-text-muted">{t("areaCounter", {current:activeDetailIndex+1,total:detailIntents.length})}</span><span className="text-xs font-medium text-text-primary">{intentTitle(activeIntent)}</span></div>}
          {renderDetails()}
          {canSkipIntro && <button type="button" disabled={saving || uploading || retrySeconds > 0} onClick={() => void next(true)}
            className="mt-4 inline-flex min-h-11 items-center gap-2 text-start text-sm font-semibold text-gold disabled:opacity-50">
            {t("toReview")} <ArrowRight size={16} aria-hidden="true" />
          </button>}
        </div>}

        {enteringData && <details className="border-t border-border pt-3" open={optionalOpen || !!errorField?.match(/-(links|price|photo|catering)/)}
          onToggle={event => setOptionalOpen(event.currentTarget.open)}>
          <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold text-gold">{companyOnly ? companyCopy("introTitle") : t("introTitle")} {t("copy23")}</summary>
          {renderOptionalDetails()}
        </details>}
        {draft.step === "intro" && <div>
          {introIntents.length > 1 && <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-bg-primary px-3 py-2"><span className="text-xs text-text-muted">{t("additionCounter", {current:activeIntroIndex+1,total:introIntents.length})}</span><span className="text-xs font-medium text-text-primary">{activeIntent === "crew" && draft.intents.includes("talent") ? t("copy85") : intentTitle(activeIntent)}</span></div>}
          {renderOptionalDetails()}
          {needsProfile && <div className="mt-5 border-t border-border pt-4"><HomeCrewPreference checked={draft.showInHomeCrew === true} disabled={saving} onChange={value => update("showInHomeCrew", value)} /></div>}
        </div>}

        {draft.step === "review" && <div className="space-y-4">
          <ReviewSection title={t("copy66")} onEdit={() => editReview("name")}><ReviewRow label={t("name")} value={draft.name} /></ReviewSection>
          {!companyOnly && <ReviewSection title={t("copy83")} onEdit={() => editReview("location")}>
            <ReviewRow label={t("place")} value={reviewLocations} />
            {renderLocationPrivacy()}
          </ReviewSection>}
          {needsProfile && <HomeCrewPreference checked={draft.showInHomeCrew === true} disabled={saving} onChange={value => update("showInHomeCrew", value)} />}
          <ReviewSection title={t("copy84")} onEdit={() => editReview("goals")}><p className="break-words text-sm text-text-primary">{selectedIntentTitles.join(" · ") || "—"}</p></ReviewSection>
          {compact && draft.intents.includes("location") && <ReviewSection title={t("kind")} onEdit={() => editReview("details", "location")}>
            {draft.sections.location?.offerLater ? providerText("offerLater") : taxonomyLabel(QUICK_START_CATEGORIES.location.find(item => item.value === draft.sections.location?.category)?.label ?? "", uiText)}
          </ReviewSection>}
          {hasOfferIntent && <ReviewSection title={providerText("title")} onEdit={() => editReview("intro", draft.intents.find(intent => intent === "location" || intent === "equipment"))}><ReviewRow label={t("name")} value={draft.name} /><ReviewRow label={t("place")} value={reviewLocations} />{!hasProfileIntent && draft.talentIntro && <ReviewRow label={t("introduction")} value={draft.talentIntro} />}{!hasProfileIntent && renderArtworkReview()}<p className="rounded-xl border border-border bg-bg-primary p-3 text-xs leading-5 text-text-muted">{providerText(profileIsPrivate ? "privateNotice" : "publicNotice")}</p></ReviewSection>}
          {(draft.intents.includes("crew") || draft.intents.includes("talent")) && <>
            <ReviewSection title={t("copy85")} onEdit={() => editReview("details", draft.intents.includes("crew") ? "crew" : "talent")}>{draft.careerStage && draft.careerStage !== "none" && <ReviewRow label={uiText("CareerStage.label")} value={uiText(`CareerStage.${draft.careerStage}`)}/>}<ReviewRow label={t("occupations")} value={selectedRoles.map((role) => getDepartmentRoleLabel(role.departmentId, role.role, locale, animals, taxonomyText, occupationForm)).join(", ")} />{!compact && renderPrimaryOccupation()}<ReviewRow label={t("place")} value={reviewLocations} /><p className="rounded-xl border border-amber-400/25 bg-amber-500/5 p-3 text-xs leading-5 text-text-muted">{t("copy86")}</p></ReviewSection>
            <ReviewSection title={t("copy87")} onEdit={() => editReview("intro", draft.intents.includes("crew") ? "crew" : "talent")}>{renderArtworkReview()}<ReviewRow label={t("introduction")} value={draft.talentIntro} />{renderReviewLinks(setupProfileLinkSection(draft))}</ReviewSection>
          </>}
          {draft.intents.filter((intent): intent is "location" | "equipment" => (intent === "location" || intent === "equipment") && !draft.sections[intent]?.offerLater).map((intent) => { const data = draft.sections[intent] ?? createQuickStartIntentData(); const categoryName = intent === "equipment" ? marketplaceCategoryLabel(data.category,marketCatalog) : QUICK_START_CATEGORIES[intent].find((item) => item.value === data.category)?.label ?? data.category; return <div key={intent} className="space-y-3"><ReviewSection title={intentTitle(intent)} onEdit={() => editReview(compact ? "name" : "details", intent)}>{!compact && <ReviewRow label={t("kind")} value={taxonomyLabel(categoryName, uiText)} />}<ReviewRow label={t("listing")} value={data.title} /><ReviewRow label={t("place")} value={[data.city, ...(data.locationSettings?.additional ?? []).map(item => item.location)].join(" · ")} /></ReviewSection><ReviewSection title={uiText("Ui.text_de70e79498ecb6", { value1: String(t(`${intent}Intent`)) })} onEdit={() => editReview("intro", intent)}>{data.description && <ReviewRow label={t("description")} value={data.description} />}<ReviewRow label={t("copy41")} value={listingPriceLabel(Number(data.price), {price_currency:data.currency,price_on_request:data.priceOnRequest,price_negotiable:data.priceNegotiable}, undefined, locale, uiPriceText)} />{data.imageUrl && <Image src={data.imageUrl} alt={t("copy90")} width={720} height={480} sizes="(max-width: 640px) 100vw, 640px" className="max-h-40 w-full rounded-lg object-contain" />}<p className="rounded-xl border border-border bg-bg-primary p-3 text-xs leading-5 text-text-muted">{t("copy91")}</p></ReviewSection></div>; })}
          {draft.intents.includes("company") && (() => { const data = draft.sections.company ?? createQuickStartIntentData(); const categoryLabels = QUICK_START_CATEGORIES.company.filter((category) => data.categoryIds.includes(category.value)).map((category) => companyCategoryLabel(category.value, category.label)); const catering = data.cateringDetails; return <>
            {compact && <ReviewSection title={t("industries")} onEdit={() => editReview("details", "company")}>{categoryLabels.join(", ")}</ReviewSection>}
            <ReviewSection title={t("copy92")} onEdit={() => editReview(compact ? "name" : "details", "company")}><ReviewRow label={t("name")} value={data.title} /><ReviewRow label={t("place")} value={[data.city, ...(data.locationSettings?.additional ?? []).map(item => item.location)].join(" · ")} />{!compact && <ReviewRow label={t("industries")} value={categoryLabels.join(", ")} />}<ReviewRow label={contact("title")} value={[data.responsible?.firstName, data.responsible?.lastName].filter(Boolean).join(" ")} /></ReviewSection>
            <ReviewSection title={t("copy93")} onEdit={() => editReview("intro", "company")}>{data.description && <ReviewRow label={t("description")} value={data.description} />}{data.contactEmail && <ReviewRow label={t("copy35")} value={data.contactEmail} />}{data.contactPhone && <ReviewRow label={t("copy37")} value={data.contactPhone} />}{renderReviewLinks(data, data.website)}{isAnimalCompany(data.categoryIds) && <AnimalCompanySummary value={data.animalDetails} />}{data.categoryIds.includes(CATERING_COMPANY_CATEGORY.id) && catering.serviceTypes.length > 0 && <ReviewRow label={t("copy45")} value={catering.serviceTypes.map(item => taxonomyLabel(item, uiText)).join(", ")} />}{data.categoryIds.includes(SAFETY_MEDICAL_COMPANY_CATEGORY_ID) && data.services.length > 0 && <ReviewRow label={safetyMedical("servicesLabel")} value={data.services.map(service => safetyMedicalCompanyServiceLabel(service, safetyMedical)).join(", ")} />}{data.imageUrl && <Image src={data.imageUrl} alt={t("copy94")} width={320} height={160} sizes="320px" className="max-h-32 rounded-lg object-contain" />}</ReviewSection>
            <ReviewSection title={t("copy95")} onEdit={() => editReview("details", "company")}><p className="rounded-xl border border-gold/20 bg-gold/5 p-3 text-xs leading-5 text-text-secondary">{t("copy96")}</p></ReviewSection>
          </>; })()}
          {draft.intents.includes("search") && <p className="rounded-xl border border-border bg-bg-primary p-4 text-sm leading-6 text-text-secondary">{t("copy97")}</p>}
        </div>}
      </section>

      {completionPending && draft.completed.profile && <p role="status" className="mt-4 rounded-xl border border-gold/30 bg-gold/5 p-4 text-sm text-text-primary">{t("copy98")}</p>}
      {!inlineIssue && alert}
      {(!compact || draft.step !== "goals") && <div className="sticky bottom-0 z-30 max-sm:pr-28 -mx-4 mt-5 flex flex-col-reverse items-stretch justify-between gap-3 border-t border-border bg-bg-primary/95 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur sm:static sm:mx-0 sm:flex-row sm:items-center sm:border-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none">
        <button type="button" disabled={saving || uploading || currentIndex === 0} onClick={() => void back()} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-border px-4 text-sm text-text-primary disabled:cursor-not-allowed disabled:opacity-40"><ArrowLeft size={16} /> {t("copy99")}</button>
        {draft.step !== "review" ? <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">{draft.step === "intro" && <button type="button" disabled={saving || uploading || retrySeconds > 0} onClick={() => void skipOptional()} className="min-h-12 rounded-xl border border-border px-4 text-sm text-text-secondary disabled:opacity-50">{t("copy100")}</button>}<button type="button" disabled={saving || uploading || retrySeconds > 0} onClick={() => void next()} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-gold px-5 text-sm font-semibold text-bg-primary disabled:opacity-50">{saving ? <><Loader2 size={16} className="animate-spin" /> {t("copy101")}</> : <>{t("copy102")}<ArrowRight size={16} /></>}</button></div> : <button type="button" disabled={saving || uploading || retrySeconds > 0} onClick={() => void finish()} className="inline-flex min-h-12 flex-wrap items-center justify-center gap-2 rounded-xl bg-gold px-5 py-3 text-center text-sm font-semibold leading-5 text-bg-primary disabled:opacity-50">{saving ? <><Loader2 size={17} className="shrink-0 animate-spin" /><span>{t("copy103")}</span></> : <><CheckCircle2 size={17} className="shrink-0" /><span>{retrySeconds > 0 ? t("retryFinish", {seconds:retrySeconds}) : completionPending ? t("finishPending") : completionActionLabel}</span></>}</button>}
      </div>}
      <p className="mt-4 text-center text-xs leading-5 text-text-muted">{t("copy104")}</p>
      </div>
    </div>
  </div>;
}

function ReviewSection({ title, onEdit, children }: { title: string; onEdit: () => void; children: ReactNode }) {
  const t = useTranslations("setup");
  return <section className="min-w-0 space-y-3 rounded-xl border border-border bg-bg-primary p-4"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="break-words text-sm font-semibold text-text-primary">{title}</h2><button type="button" onClick={onEdit} className="min-h-11 shrink-0 rounded-lg px-3 text-sm font-semibold text-gold hover:bg-gold/10">{t("copy105")}</button></div>{children}</section>;
}

function ReviewRow({ label, value }: { label: string; value: string }) {
  return <div className="rounded-lg border border-border/70 bg-bg-secondary px-3 py-2"><p className="text-xs text-text-muted">{label}</p><p className="mt-1 break-words whitespace-pre-wrap text-sm text-text-primary">{value || "—"}</p></div>;
}
