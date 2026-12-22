import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server.js";
import ts from "typescript";
import * as policy from "./admin-policy.ts";
import * as review from "./admin-review.ts";
import * as listings from "./listing-routes.ts";
import * as responsible from "./responsible-person.ts";

const require = createRequire(import.meta.url);
function load(file, mocks) {
  const source = ts.transpileModule(readFileSync(new URL(file, import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const mod = { exports: {} };
  new Function("require", "module", "exports", source)(name => mocks[name] ?? require(name), mod, mod.exports);
  return mod.exports;
}

const id = n => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const company = id(77);
const base = { published: false, moderation_status: "pending", company_id: company, content_revision: 2 };
const equipment = {
  ...base, id: id(1), name: "Device", category: "light", catalog_reference: "PX-101", quantity: 0, available: false,
  description: "Fixture", price_day: 0, catalog_sale_price: "15.50", currency: "EUR", catalog_rent_unit: "day",
  images: ["/api/media/PRIVATE/original.webp", "https://PRIVATE.invalid/second.jpg"], private_field: "PRIVATE",
};

function fixture({ denied, fail, routes = [], items = [equipment], rangeError = false } = {}) {
  const calls = [];
  const services = [];
  const data = {
    company_equipment: items, listings: items, profiles: [{ user_id: "PRIVATE-owner", display_name: "Provider", email: "PRIVATE" }],
    companies: [{ id: company, name: "Fixture Co", slug: "fixture", owner_user_id: "PRIVATE-owner", published: true, phone: "PRIVATE" }],
    offer_moderation_events: [], projects: items,
  };
  const db = createClient("https://fixture.invalid", "test", { auth: { persistSession: false }, global: {
    fetch: async (input, init) => {
      const url = new URL(input);
      const table = url.pathname.split("/").at(-1);
      const params = url.searchParams;
      calls.push({ table, params, method: init.method });
      if (fail === table) return Response.json({ code: "FIXTURE", message: "PRIVATE" }, { status: 400 });
      if (rangeError && params.get("offset") === "30") return Response.json({ code: "PGRST103" }, { status: 416 });
      let rows = data[table] ?? [];
      for (const key of ["id", "user_id", "company_id", "moderation_status"]) {
        const value = params.get(key);
        if (value?.startsWith("eq.")) rows = rows.filter(row => row[key] === value.slice(3));
        if (value?.startsWith("in.")) rows = rows.filter(row => value.slice(4, -1).split(",").includes(row[key]));
      }
      const total = rows.length;
      const offset = Number(params.get("offset"));
      rows = rows.slice(offset, offset + Number(params.get("limit") ?? total));
      const headers = { "Content-Range": "*/" + total };
      return init.method === "HEAD" ? new Response(null, { headers }) : Response.json(rows, { headers });
    },
  } });
  const mocks = {
    "server-only": {}, "next/server": { NextResponse }, "next-intl/server": { getTranslations: async () => key => key },
    "@/lib/auth": { requireAdmin: async () => denied ? NextResponse.json({ error: "locked" }, { status: denied }) : { userId: "fixture-admin" } },
    "@/lib/managed-services-server": { servicePublicRoutes: async ids => {
      services.push(ids);
      if (fail === "routes") throw new Error("PRIVATE");
      return routes.filter(route => ids.includes(route.listing_id));
    } },
    "@/lib/managed-services": { serviceName: key => "Service " + key }, "@/lib/db": { db }, "@/lib/admin-policy": policy,
    "@/lib/admin-review": review, "@/lib/listing-routes": listings, "@/lib/responsible-person": responsible,
  };
  const detail = load("./admin-review-server.ts", mocks);
  mocks["@/lib/admin-review-server"] = detail;
  mocks["@/lib/admin-offer-queue-server"] = load("./admin-offer-queue-server.ts", mocks);
  const { GET } = load("../app/api/admin/reviews/route.ts", mocks);
  return { calls, services, data, detail, get: (query = "kind=company_equipment") => GET({ nextUrl: new URL("https://fixture.invalid/?" + query) }) };
}

test("admin session and password denial, invalid or ambiguous company filters precede any read", async () => {
  for (const denied of [401, 403, 423]) {
    const f = fixture({ denied });
    assert.equal((await f.get()).status, denied);
    assert.deepEqual(f.calls, []);
  }
  const f = fixture();
  for (const query of ["company=bad", "company=", "company=" + company + "&company=" + id(9)]) {
    assert.equal((await f.get(query)).status, 400);
  }
  assert.deepEqual(f.calls, []);
});

test("one read per table for 30 pending items, stable pages, exact revision and only guarded media", async () => {
  const f = fixture({ items: Array.from({ length: 31 }, (_, i) => ({ ...equipment, id: id(i + 1) })) });
  const res = await f.get();
  assert.equal(res.status, 200);
  assert.match(res.headers.get("cache-control"), /private.*no-store/);
  const body = await res.json();
  assert.equal(body.total, 31);
  assert.equal(body.rows.length, 30);
  assert.equal(body.pageSize, 30);
  assert.doesNotMatch(JSON.stringify(body), /PRIVATE|responsible_person|email|owner_user_id|phone/);
  assert.deepEqual(f.calls.map(c => c.table), ["company_equipment", "companies", "profiles"]);
  assert.ok(f.calls.every(c => c.method === "GET"));
  assert.deepEqual(f.services, []);
  assert.equal(f.calls[0].params.get("order"), "created_at.desc,id.desc");
  assert.equal(f.calls[0].params.get("moderation_status"), "eq.pending");
  assert.equal(f.calls[1].params.get("id"), "in.(" + company + ")");
  assert.equal(f.calls[2].params.get("user_id"), "in.(PRIVATE-owner)");
  const { dto } = await f.detail.loadAdminReview("company_equipment", equipment.id);
  assert.deepEqual(body.rows[0].offer, {
    revision: dto.revision, companyId: company, provider: "Fixture Co", reference: "PX-101", description: "Fixture", category: "light",
    quantity: 0, priceDay: 0, salePrice: 15.5, currency: "EUR", unit: "day", available: false,
    images: dto.images.map(image => image.src), issues: [], blockingIssues: [], canPublish: true,
  });
  assert.ok(body.rows[0].offer.images.every(src => /^\/api\/admin\/reviews\/company_equipment\/[a-f0-9-]+\/media\?index=\d&ref=[a-f0-9]{64}$/.test(src)));
  const next = await (await f.get("kind=company_equipment&page=2")).json();
  assert.deepEqual(next.rows.map(row => row.id), [id(31)]);
  f.data.profiles[0].email = "PRIVATE-change";
  assert.notEqual((await (await f.get()).json()).rows[0].offer.revision, dto.revision);
});

test("service, personal and company listings match detail revisions, advisory issues and blockers", async () => {
  const personal = { ...base, id: id(1), type: "location", title: "Test", company_id: null, user_id: "PRIVATE-owner", responsible_person: { userId: "PRIVATE-other" } };
  const items = [personal, { ...personal, id: id(2), type: "prop", metadata: { price_currency: "CAD", marketplace: { rent_price: 12, unit: "week", quantity: "2" } } },
    { ...personal, id: id(3), company_id: company, user_id: "PRIVATE-unrelated" }, { ...personal, id: id(4), company_id: id(99) }];
  const routes = [{ listing_id: id(2), scope_id: id(7), service: "market", country: "US" }];
  const f = fixture({ items, routes });
  const body = await (await f.get("kind=listing&status=pending")).json();
  assert.deepEqual(f.services, [items.map(item => item.id)]);
  assert.equal(f.calls.length, 3);
  assert.doesNotMatch(JSON.stringify(body), /PRIVATE|responsible_person|scope_id/);
  for (const row of body.rows) {
    const { dto } = await f.detail.loadAdminReview("listing", row.id);
    for (const key of ["revision", "issues", "blockingIssues", "canPublish"]) assert.deepEqual(row.offer[key], dto[key]);
  }
  assert.deepEqual(body.rows[0].offer.blockingIssues, ["responsibleOwnership"]);
  assert.equal(body.rows[1].offer.provider, "Service market");
  assert.equal(body.rows[1].offer.canPublish, true);
  assert.deepEqual(body.rows[1].offer.issues, ["city", "category"]);
  assert.equal(body.rows[1].offer.currency, "CAD");
  assert.equal(body.rows[1].offer.quantity, 2);
  assert.equal(body.rows[2].offer.provider, "Fixture Co");
  assert.deepEqual(body.rows[3].offer.blockingIssues, ["provider"]);
  routes[0].country = "DE";
  assert.notEqual((await (await f.get("kind=listing")).json()).rows[1].offer.revision, body.rows[1].offer.revision);
});

test("name, reference and company search are applied before paging with quoted search values", async () => {
  const f = fixture();
  const q = new URLSearchParams({ kind: "company_equipment", company, q: "PX-101" });
  const body = await (await f.get(q)).json();
  const { params } = f.calls[0];
  assert.equal(body.companyName, "Fixture Co");
  assert.equal(params.get("company_id"), "eq." + company);
  assert.equal(params.get("select"), "*,company_match:companies!company_equipment_company_id_fkey()");
  assert.equal(params.get("or"), '(name.ilike."%PX-101%",catalog_reference.ilike."%PX-101%",company_match.not.is.null)');
  assert.equal(params.get("company_match.name"), "ilike.%PX-101%");
  const g = fixture({ items: [] });
  const input = 'a"),id.neq.1,or("b%_\\';
  const empty = await (await g.get(new URLSearchParams({ kind: "listing", company, q: input }))).json();
  assert.deepEqual(empty, { rows: [], total: 0, pageSize: 30, companyName: "Fixture Co" });
  const lookup = g.calls[0].params;
  assert.equal(lookup.get("select"), "*,company_match:companies!listings_company_id_fkey()");
  const pattern = "%" + input.replace(/[\\%_]/g, "\\$&") + "%";
  assert.equal(lookup.get("or"), "(title.ilike." + JSON.stringify(pattern) + ",company_match.not.is.null)");
  assert.equal(lookup.get("company_match.name"), "ilike." + pattern);
  assert.deepEqual(g.calls.map(c => c.table), ["listings", "companies"]);
});

test("the last page can disappear after review, returning an exact recount with unchanged filters", async () => {
  const f = fixture({ rangeError: true });
  const result = await (await f.get("kind=company_equipment&page=2&q=PX&company=" + company)).json();
  assert.deepEqual(result, { rows: [], total: 1, pageSize: 30, companyName: "Fixture Co" });
  assert.equal(f.calls[1].method, "HEAD");
  for (const key of ["or", "company_id", "moderation_status", "company_match.name"]) assert.equal(f.calls[1].params.get(key), f.calls[0].params.get(key));
});

test("read failures never return partial rows or a false zero", async () => {
  for (const fail of ["company_equipment", "companies", "profiles", "routes"]) {
    const f = fixture({ fail });
    const res = await f.get(fail === "routes" ? "kind=listing" : undefined);
    assert.equal(res.status, 503);
    assert.deepEqual(await res.json(), { error: "loadError" });
    assert.match(res.headers.get("cache-control"), /no-store/);
  }
});

test("other statuses and sources keep the original compact projection", async () => {
  for (const query of ["kind=company_equipment&status=draft", "kind=project"]) {
    const f = fixture({ items: [{ ...equipment, moderation_status: "draft" }] });
    const body = await (await f.get(query)).json();
    assert.equal(body.rows[0].offer, undefined);
    assert.equal(f.calls.length, 1);
    assert.doesNotMatch(f.calls[0].params.get("select"), /\*/);
    assert.doesNotMatch(JSON.stringify(body), /PRIVATE/);
  }
});
