import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";
import { intlClientFor } from "./i18n-test-fixture.mjs";
import * as review from "./admin-review.ts";
import * as decision from "./admin-queue-decision.ts";
import * as moderation from "./offer-moderation.ts";

const require = createRequire(import.meta.url);
const code = ts.transpileModule(readFileSync(new URL("../components/admin/AdminReviewQueue.tsx", import.meta.url), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
}).outputText;
const row = { id: "one", title: "Fixture", published: false, moderation_status: "pending", offer: { revision: "a".repeat(64) } };
const company = "00000000-0000-4000-8000-000000000001";

function fixture(restored = {}) {
  const view = { ...restored };
  const slots = [], requests = [], effects = [];
  let cursor, timer, all = 0;
  const hooks = {
    useRef(initial) { return slots[cursor++] ??= { current: initial }; },
    useState(initial) {
      const index = cursor++;
      if (!(index in slots)) slots[index] = initial;
      return [slots[index], next => { slots[index] = typeof next === "function" ? next(slots[index]) : next; }];
    },
    useEffect(callback) { effects.push(callback); },
  };
  const Preview = () => null;
  const mocks = {
    react: hooks, "next-intl": intlClientFor("de"),
    "@/lib/use-view-state": { useViewState: (key, initial) => [view[key] ?? initial, value => { view[key] = value; }] },
    "@/lib/admin-review": review, "@/lib/admin-queue-decision": decision, "@/lib/offer-moderation": moderation,
    "@/lib/ui-error-message": { uiErrorMessage: () => "failed" },
    "@/components/OfferModerationStatus": { default: () => null }, "./AdminReviewLink": { default: () => null },
    "./AdminOfferReview": { default: Preview },
  };
  const mod = { exports: {} };
  const read = async (url, options) => {
    requests.push({ params: Object.fromEntries(new URL(url, "https://fixture.invalid").searchParams), options });
    return Response.json({ rows: [row], pageSize: 30, total: 62, companyName: "Fixture Co" });
  };
  new Function("require", "module", "exports", "fetch", "setTimeout", code)(
    name => mocks[name] ?? require(name), mod, mod.exports, read, callback => { timer = callback; },
  );
  function render(queue) {
    cursor = 0;
    effects.length = 0;
    const tree = mod.exports.default({ queue, onShowAll: () => { all++; } });
    const nodes = [];
    function visit(node) {
      if (!React.isValidElement(node)) return;
      nodes.push(node);
      React.Children.forEach(node.props.children, visit);
    }
    visit(tree);
    return { html: renderToStaticMarkup(tree), nodes, preview: nodes.find(node => node.type === Preview)?.props,
      showAll: nodes.find(node => node.props["data-admin-show-all"])?.props };
  }
  async function load(queue) {
    render(queue);
    effects.forEach(callback => callback());
    await timer();
    return render(queue);
  }
  return { render, load, view, requests, selectedAll: () => all };
}

for (const queue of ["company_equipment", "listing"]) {
  test(queue + " pins pending and preserves search, exact company, paging and the existing decision component", async () => {
    const f = fixture({ reviewKind: "project", reviewStatus: "approved", reviewCompany: company,
      reviewSearch: "Fixture", reviewPage: 2, reviewFocus: "one" });
    const result = await f.load(queue);
    assert.deepEqual(f.requests[0].params, { kind: queue, status: "pending", q: "Fixture", company, page: "2" });
    assert.equal(f.requests[0].options.cache, "no-store");
    assert.equal(f.requests[0].options.method, undefined);
    assert.doesNotMatch(result.html, /<select/);
    assert.match(result.html, /type="search"/);
    assert.match(result.html, /Alle Prüfbereiche/);
    assert.equal(result.preview.kind, queue);
    assert.equal(result.preview.focus, "one");
    assert.deepEqual(result.preview.rows, [row]);
    assert.equal(result.showAll.disabled, false);
    result.showAll.onClick();
    assert.equal(f.selectedAll(), 1);
    assert.equal(f.view.reviewKind, "project");
    assert.equal(f.view.reviewStatus, "approved");
    result.preview.onLock(true);
    const busy = f.render(queue);
    assert.equal(busy.showAll.disabled, true);
    assert.match(busy.html, /<fieldset disabled/);
    assert.equal(busy.nodes.find(n => n.type === "button" && n.props.className.includes("border-gold/30")).props.disabled, true);
    result.preview.onLock(false);
    const clear = f.render(queue).nodes.find(n => n.type === "button" && n.props.className.includes("border-gold/30"));
    clear.props.onClick();
    assert.equal(f.view.reviewCompany, "");
    assert.equal(f.view.reviewPage, 1);
    assert.equal(f.view.reviewFocus, "");
    assert.equal(f.view.reviewSearch, "");
    assert.equal(f.requests.length, 1);
  });
}

test("the full review keeps both offer filters and its selected non-pending status", async () => {
  const f = fixture({ reviewKind: "listing", reviewStatus: "rejected", reviewCompany: company });
  const result = await f.load(null);
  assert.equal((result.html.match(/<select/g) ?? []).length, 2);
  assert.equal(result.showAll, undefined);
  assert.equal(result.preview, undefined);
  assert.deepEqual(f.requests[0].params, { kind: "listing", status: "rejected", q: "", page: "1" });
});

test("other sources retain their source selector without offer controls", async () => {
  const f = fixture({ reviewKind: "profile" });
  const result = await f.load();
  assert.equal((result.html.match(/<select/g) ?? []).length, 1);
  assert.equal(result.showAll, undefined);
  assert.equal(result.preview, undefined);
  assert.equal(f.requests[0].params.kind, "profile");
});
