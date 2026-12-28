import { PROJECT_PHASE_IDS } from "./project-phase";

export const FOCUS_KINDS = ["self","company","idea","script","project","funding","film","set"] as const;
export const FOCUS_STATUSES = ["new","review","question","edit","sent","pending","ok","planned","live","no","archive"] as const;
export const FOCUS_PHASES = ["idea","script",...PROJECT_PHASE_IDS] as const;
export const FOCUS_PAY = ["paid","voluntary","partner"] as const;
export type FocusKind = typeof FOCUS_KINDS[number];
export type FocusStatus = typeof FOCUS_STATUSES[number];
export type FocusPhase = typeof FOCUS_PHASES[number];
export type FocusPay = typeof FOCUS_PAY[number];
export type FocusContent = {
  kind: FocusKind; title: string; intro: string; body: string;
  photos?: string[]; clip?: string; image?: string; vimeo?: string; phase?: FocusPhase; need?: string; pay?: FocusPay;
  goal?: number; raised?: number; purpose?: string; campaign?: string; paypal?: string; until?: string;
  city?: string; country?: string; language?: string; genre?: string; year?: number; minutes?: number;
  credits?: string;
};
export type FocusPublic = FocusContent & {
  id: string; author: string; profileSlug: string; highlight: boolean; publishedAt: string;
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
  content?: FocusContent; projectId?: string; rights?: boolean; message?: string;
  scheduledAt?: string; highlight?: boolean;
};
