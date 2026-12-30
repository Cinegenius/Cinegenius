import type { FocusReference } from "./focus-references";
import { PROJECT_PHASE_IDS } from "./project-phase";

export const FOCUS_KINDS = ["self","company","idea","script","project","funding","film","set","equipment","other"] as const;
export const FOCUS_STATUSES = ["new","review","question","edit","sent","pending","ok","planned","live","no","archive"] as const;
export const FOCUS_PHASES = ["idea","script",...PROJECT_PHASE_IDS] as const;
export const FOCUS_PAY = ["paid","voluntary","partner"] as const;
export type FocusKind = typeof FOCUS_KINDS[number];
export type FocusStatus = typeof FOCUS_STATUSES[number];
export type FocusPhase = typeof FOCUS_PHASES[number];
export type FocusPay = typeof FOCUS_PAY[number];
export const FOCUS_SCREENPLAY_AUDIENCES = ["private","public","members","producers","writers","directors"] as const;
export type FocusScreenplayAudience = typeof FOCUS_SCREENPLAY_AUDIENCES[number];
export type FocusContent = {
  screenplay?: string; screenplayAudience?: FocusScreenplayAudience;
  kind: FocusKind; title: string; intro: string; body: string;
  photos?: string[]; clip?: string; image?: string; vimeo?: string; phase?: FocusPhase; need?: string; pay?: FocusPay;
  goal?: number; raised?: number; purpose?: string; campaign?: string; paypal?: string; until?: string;
  city?: string; country?: string; language?: string; genre?: string; year?: number; minutes?: number;
  credits?: string; references?: FocusReference[];
  kinds?: FocusKind[]; needs?: FocusNeed[];
  sections?: Partial<Record<FocusKind,string>>;
  application?: boolean; videoFirst?: boolean; expertise?: string; availableFor?: string;
  answers?: Partial<Record<FocusQuestion,string>>; facts?: FocusFact[];
};
export type FocusPublic = FocusContent & {
  id: string; author: string; profileSlug: string; highlight: boolean; publishedAt: string;
  editorial?: {project:"horrorFilm"; request:"productionAndDirection"; book:string; screenplay:string};
};
export type FocusEntry = {
  id: string; revision: number; status: FocusStatus; author: string; profileSlug: string;
  content: FocusContent; highlight: boolean; updatedAt: string;
  approvedAt?: string; scheduledAt?: string; projectId?: string;
  messages: { admin: boolean; text: string; at: string }[];
};
export type FocusSources = {
  author: string; profileSlug: string; images: string[]; videos?: string[];
  projects: { id: string; title: string; intro?: string; body?: string; phase?: FocusPhase; image?: string }[];
};
export type FocusCommand = {
  accountId: string; id?: string; revision?: number; status: FocusStatus;
  content?: FocusContent; projectId?: string; rights?: boolean; publicationConsent?: true; message?: string;
  scheduledAt?: string; highlight?: boolean;
};

// Question IDs are persisted with the answers. Never repurpose one when the
// author changes topics or a reader switches languages.
export const FOCUS_GENERAL_QUESTIONS = ["origin","craft","scene","challenge","team","next","collaboration","support"] as const;
export const FOCUS_KIND_QUESTIONS = {
  self: ["selfStart","selfMoment","selfStyle","selfWish"],
  company: ["companySpecialty","companyTeam","companyExample","companyProcess"],
  idea: ["ideaSpark","ideaWorld","ideaQuestion","ideaTry"],
  script: ["scriptConflict","scriptScene","scriptVoice","scriptDraft"],
  project: ["projectStage","projectTeam","projectShoot","projectNext"],
  funding: ["fundingUse","fundingSecured","fundingStep","fundingPartners"],
  film: ["filmScene","filmCut","filmAudience","filmWatch"],
  set: ["setTask","setTrick","setSurprise","setHidden"],
  equipment: ["equipmentTask","equipmentSetup","equipmentPractice","equipmentLimits"],
  other: [],
} as const satisfies Record<FocusKind,readonly string[]>;
export type FocusQuestion = typeof FOCUS_GENERAL_QUESTIONS[number] | typeof FOCUS_KIND_QUESTIONS[FocusKind][number];

// General answers also exist on older submissions of every kind. Keep them
// readable alongside the questions from the currently selected topics.
export function focusQuestions(kinds: readonly FocusKind[]): FocusQuestion[] {
  return [...kinds.flatMap<FocusQuestion>(kind=>FOCUS_KIND_QUESTIONS[kind]),...FOCUS_GENERAL_QUESTIONS];
}
export type FocusFact = {
  type: "award" | "agency" | "screening";
  name: string; detail?: string; date?: string; time?: string; url?: string;
  result?: "winner" | "nominee" | "selection";
};
export type FocusNeed = { need: string; pay: FocusPay };
export function focusKinds(item: Partial<FocusContent>): FocusKind[] {
  return item.kinds?.length ? item.kinds : item.kind ? [item.kind] : [];
}
// A self-portrait often uses the author's name as its headline.
export function focusByline(title: string | undefined, author: string, locale: string) {
  return title?.trim().toLocaleLowerCase(locale)===author.trim().toLocaleLowerCase(locale) ? "" : author;
}

const projectKinds = new Set<string>(["idea","script","project","funding"]);
export function focusHasProject(kinds: readonly string[]) {
  return kinds.some(k=>projectKinds.has(k));
}
// Existing publications use a single kind. A project primary keeps the
// existing database protections for campaigns and donations in force.
export function focusPrimary(kinds: readonly FocusKind[]): FocusKind | undefined {
  return kinds.find(k=>projectKinds.has(k)) ?? kinds[0];
}
export function focusNeeds(item: Partial<FocusContent>): FocusNeed[] {
  return item.needs?.length ? item.needs : item.need && item.pay ? [{need:item.need,pay:item.pay}] : [];
}
