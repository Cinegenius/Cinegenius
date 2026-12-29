import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import ts from "typescript";
import { NextResponse } from "next/server.js";
import { directoryDestination, takeDirectorySearch } from "./directory-search.ts";
import { requestMarketplacePage, pushMarketplaceSection } from "./marketplace-browse.ts";
import * as origin from "./request-origin.ts";
import * as errors from "./genie-error.ts";

const site = "https://www.cinegenius.co";
const text = { q: "Kamera & Licht", cityText: "Köln" };
const require = createRequire(import.meta.url);

test("directory navigation consumes the text once, for the right destination only", () => {
  const url = new URL(directoryDestination("/props", text.q, text.cityText), site);
  assert.equal(url.search, "");
  assert.match(url.hash, /^#browse-[\da-f-]{36}$/);
  assert.equal(takeDirectorySearch({ pathname: "/jobs", hash: url.hash }), undefined);
  assert.equal(takeDirectorySearch({ pathname: "/props", hash: "" }), undefined);
  assert.deepEqual(takeDirectorySearch(url), { query: text.q, cityText: text.cityText });
  assert.equal(takeDirectorySearch(url), undefined);
});

test("abandoned, superseded and expired searches never populate a new visit", t => {
  t.mock.timers.enable({ apis: ["Date"], now: 1000 });
  const old = new URL(directoryDestination("/jobs", text.q, ""), site);
  const latest = new URL(directoryDestination("/jobs", "", text.cityText), site);
  assert.equal(takeDirectorySearch(old), undefined);
  t.mock.timers.tick(60_001);
  assert.equal(takeDirectorySearch(latest), undefined);
  const abandoned = new URL(directoryDestination("/props", text.q, ""), site);
  assert.equal(directoryDestination("/props", "", ""), "/props");
  assert.equal(takeDirectorySearch(abandoned), undefined);
});

test("category navigation preserves selected filters and discards free text in both links", () => {
  const filters = new URLSearchParams({ ...text, country: "DE" });
  const history = { state: { existing: true }, pushState(state, _, path) {
    assert.deepEqual(state, { existing: true, marketplaceParent: "/props?country=DE" });
    assert.equal(path, "/props?country=DE&dept=kamera");
    this.called = true;
  }};
  pushMarketplaceSection({ location: new URL("/props?" + filters, site), history }, "/props", filters, "kamera");
  assert.ok(history.called);
  assert.equal(filters.get("q"), text.q);
});

test("search, map and pagination use request bodies, without retrying text in a URL on error", async () => {
  for (const values of [{ q: text.q }, { cityText: text.cityText }, { ...text, map: "1", page: "2" }, { ...text, facets: "1" }]) {
    const fields = { marketplace: "1", ...values };
    const signal = new AbortController().signal;
    const calls = [];
    const result = await requestMarketplacePage(new URLSearchParams(fields), signal, async (url, init) => {
      calls.push(url);
      assert.equal(init.method, "POST");
      assert.equal(init.referrerPolicy, "origin");
      assert.equal(init.signal, signal);
      assert.equal(init.cache, "no-store");
      assert.deepEqual(JSON.parse(init.body), fields);
      return new Response(null, { status: 503 });
    });
    assert.equal(result.status, 503);
    assert.deepEqual(calls, ["/api/listings/search"]);
  }
});

function load(file, mocks) {
  const code = ts.transpileModule(readFileSync(new URL(file, import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const exports = {};
  new Function("require", "exports", code)(name => {
    if (name.startsWith("node:")) return require(name);
    assert.ok(Object.hasOwn(mocks, name), "Unexpected dependency " + name);
    return mocks[name];
  }, exports);
  return exports;
}

function fixture() {
  const calls = [];
  const { POST } = load("../app/api/listings/search/route.ts", {
    "next/server": { NextResponse },
    "@/lib/bounded-request": load("./bounded-request.ts", { "server-only": {}, "@/lib/genie-error": errors }),
    "@/lib/request-origin": origin,
    "../public-read": { readPublicListings: async params => {
      calls.push(Object.fromEntries(params));
      return NextResponse.json({ data: [] });
    }},
  });
  const submit = (body, from = site) => POST(new Request(site + "/api/listings/search", {
    method: "POST", body: JSON.stringify(body), headers: { origin: from, "content-type": "application/json" },
  }));
  return { calls, submit };
}

test("guest POST admits only bounded public marketplace filters and never selects owner listings", async () => {
  const { calls, submit } = fixture();
  const body = { ...text, marketplace: "1", country: "DE", facets: "1", page: "2" };
  for (const [input, status, from] of [
    [{ ...body, mine: "true" }, 400], [{ ...body, user_id: "1" }, 400], [{ ...body, q: [] }, 400],
    [{ ...body, marketplace: "0" }, 400], [{ marketplace: "1" }, 400], [body, 403, "https://foreign.invalid"],
    [{ ...body, q: "x".repeat(41 * 1024) }, 413],
  ]) {
    const response = await submit(input, from);
    assert.equal(response.status, status);
    assert.match(response.headers.get("cache-control"), /no-store/);
    assert.ok(!(await response.text()).includes(text.cityText));
  }
  assert.deepEqual(calls, []);
  const response = await submit(body);
  assert.equal(response.status, 200);
  assert.match(response.headers.get("cache-control"), /private, no-store/);
  assert.deepEqual(calls, [body]);
});

test("company member searches keep the original account, team permission checks and limit", async () => {
  const bounded = load("./bounded-request.ts", { "server-only": {}, "@/lib/genie-error": errors });
  const people = load("./people-search-input.ts", { "@/lib/bounded-request": bounded });
  const calls = [];
  let role = "editor", limited = false;
  const route = load("../app/api/company-member-search/route.ts", {
    "next/server": { NextResponse }, "next-intl/server": { getTranslations: async () => key => key },
    "@/lib/people-search-input": people,
    "@/lib/auth": { requireAuth: async () => role ? { userId: "owner" } : NextResponse.json({}, { status: 401 }) },
    "@/lib/company-access": { getCompanyAccess: async (company, actor) => {
      assert.equal(company, "co"); assert.equal(actor, "owner");
      return { role };
    }},
    "@/lib/company-roles": { canCompanyRole: (value, permission) => permission === "manage_team" && value === "owner" },
    "@/lib/rateLimit": { rateLimit: async key => { assert.equal(key, "company-search:owner"); return { allowed: !limited }; } },
    "@/lib/db": { db: { rpc: async (name, fields) => { calls.push([name, fields]); return { data: [] }; } } },
  });
  const params = { q: "Müller", company_id: "co" };
  const path = site + "/api/company-member-search";
  const run = (body = params) => route.POST(new Request(path, {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
  }));
  assert.equal((await run()).status, 403);
  role = null;
  assert.equal((await run()).status, 401);
  role = "owner";
  assert.equal((await run({ ...params, user_id: "other" })).status, 400);
  assert.equal((await run({ ...params, q: "x".repeat(41000) })).status, 400);
  limited = true; assert.equal((await run()).status, 429);
  assert.deepEqual(calls, []);
  limited = false;
  const response = await run();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("cache-control"), /private, no-store/);
  const legacy = await route.GET(new Request(path + "?" + new URLSearchParams(params)));
  assert.equal(legacy.status, 200);
  assert.deepEqual(calls, Array(2).fill(["search_company_candidates", {
    p_actor: "owner", p_company: "co", p_query: params.q,
  }]));
});
