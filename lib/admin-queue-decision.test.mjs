import test from "node:test";
import assert from "node:assert/strict";
import { pendingRow, queueDecision, savedDecision } from "./admin-queue-decision.ts";

const revision = "a".repeat(64);
const offer = { revision, canPublish: true, blockingIssues: [], issues: ["category"] };
const row = { id: "first", title: "Camera", moderation_status: "pending", published: false, offer };

test("only a private pending item with a complete revision supports quick review", () => {
  assert.equal(pendingRow(row), true);
  for (const patch of [{ moderation_status: "draft" }, { moderation_status: "approved" },
    { published: true }, { published: null }, { offer: undefined }, { offer: { ...offer, revision: "bad" } }]) {
    assert.equal(pendingRow({ ...row, ...patch }), false);
    assert.equal(queueDecision({ ...row, ...patch }, "approve", "", true), null);
  }
});

test("explicit confirmation is needed for every action and no bulk action exists", () => {
  for (const action of ["approve", "changes_requested", "reject"]) {
    assert.equal(queueDecision(row, action, "Valid reason", false), null);
  }
  assert.equal(queueDecision(row, "approve_all", "", true), null);
  assert.equal(queueDecision(row, "hide", "Valid reason", true), null);
});

test("approval preserves the checked revision and never reuses a rejection reason", () => {
  assert.deepEqual(queueDecision(row, "approve", "Previous reason", true), { action: "approve", revision, reason: "" });
  for (const patch of [{ canPublish: false }, { blockingIssues: ["provider"] }]) {
    assert.equal(queueDecision({ ...row, offer: { ...offer, ...patch } }, "approve", "", true), null);
  }
});

test("requests and rejections require a valid reason even for unpublishable items", () => {
  const blocked = { ...row, offer: { ...offer, canPublish: false } };
  for (const action of ["changes_requested", "reject"]) {
    for (const value of ["", "    ", " abcd ", "x".repeat(501)]) {
      assert.equal(queueDecision(blocked, action, value, true), null);
    }
    assert.deepEqual(queueDecision(blocked, action, "  Fix price  ", true), { action, revision, reason: "Fix price" });
  }
});

test("the queue advances only on an explicit, matching server response", () => {
  for (const [action, moderation_status] of Object.entries({ approve: "approved", reject: "rejected", changes_requested: "changes_requested" })) {
    const result = { success: true, published: action === "approve", moderation_status };
    assert.equal(savedDecision(action, result), true);
    for (const invalid of [null, {}, { ...result, success: false }, { ...result, published: !result.published },
      { ...result, moderation_status: "pending" }]) assert.equal(savedDecision(action, invalid), false);
  }
});
