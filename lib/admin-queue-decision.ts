import { adminReviewReason } from "./admin-review";

export type AdminQueueOffer = {
  revision: string;
  companyId: string | null;
  provider: string | null;
  reference: string | null;
  description: string | null;
  category: string | null;
  quantity: number | null;
  priceDay: number | null;
  salePrice: number | null;
  currency: string | null;
  unit: string | null;
  images: string[];
  issues: string[];
  blockingIssues: string[];
  canPublish: boolean;
  available: boolean | null;
};

export type QueueKind = "company_equipment" | "listing";
export type QueueAction = "approve" | "changes_requested" | "reject";
export type QueueRow = {
  id: string;
  title: string;
  published: boolean | null;
  moderation_status?: string;
  draftState?: string | null;
  offer?: AdminQueueOffer;
};
export type PendingRow = QueueRow & { offer: AdminQueueOffer };

export function pendingRow(row: QueueRow): row is PendingRow {
  return row.moderation_status === "pending" && row.published === false &&
    !!row.offer && /^[a-f0-9]{64}$/.test(row.offer.revision);
}

/** A decision always refers to the version shown on screen, never a newly fetched replacement. */
export function queueDecision(row: QueueRow, action: QueueAction, reason: string, confirmed: boolean) {
  if (!confirmed || !pendingRow(row)) return null;
  if (action === "approve") {
    if (!row.offer.canPublish || row.offer.blockingIssues.length) return null;
    return { action, revision: row.offer.revision, reason: "" };
  }
  if (action !== "changes_requested" && action !== "reject") return null;
  const validated = adminReviewReason(action, reason, "");
  return validated ? { action, revision: row.offer.revision, reason: validated } : null;
}

export function savedDecision(action: QueueAction, result: {
  success?: boolean; moderation_status?: string; published?: boolean;
} | null) {
  const expected = { approve: "approved", reject: "rejected", changes_requested: "changes_requested" };
  return result?.success === true && result.moderation_status === expected[action] &&
    result.published === (action === "approve");
}
