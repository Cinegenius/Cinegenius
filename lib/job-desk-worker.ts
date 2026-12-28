import { parseProposal } from "./external-jobs";

// The operator supplies an approved source register, a durable claim ledger
// and a dedicated authenticated transport. No scheduler or credentials here.
type Approval = {
  sourceHost: string; applyHost: string; expires: string;
  permission: "link" | "granted"; evidence: string;
};
type Dependencies = {
  approvals: readonly Approval[];
  claim: (identity: string) => Promise<boolean>;
  post: (path: "/api/job-proposals", body: object) => Promise<Response>;
};

export async function submitJobDraft(input: unknown, deps: Dependencies, now = new Date()) {
  const proposal = parseProposal(input, now);
  if (!proposal || !proposal.trade || !proposal.evidence || proposal.permission === "required" ||
      now.getTime() - Date.parse(proposal.last_checked_at) > 86_400_000) return "research";
  const {source_identity, ...body} = proposal;
  const approved = deps.approvals.some(rule =>
    rule.sourceHost === new URL(body.source_url).hostname && rule.applyHost === new URL(body.apply_url).hostname &&
    rule.permission === body.permission && rule.evidence === body.evidence && Date.parse(rule.expires) > now.getTime());
  if (!approved) return "research";
  if (!await deps.claim(source_identity)) return "duplicate";
  // A lost response must be reconciled before any retry.
  try {
    const res = await deps.post("/api/job-proposals", body);
    if (res.status === 401 || res.status === 403) return "stop";
    if (res.status === 409) return "duplicate";
    if (res.status === 400) return "research";
    if (res.status !== 201) return "reconcile";
    const result = await res.json();
    return result.status === "pending" && typeof result.id === "string" && result.id
      ? {status:"pending", id:result.id} : "reconcile";
  } catch { return "reconcile"; }
}
