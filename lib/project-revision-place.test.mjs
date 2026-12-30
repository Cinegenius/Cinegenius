import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";
import { NextResponse } from "next/server.js";
import * as adminPolicy from "./admin-policy.ts";
import * as drafts from "./project-drafts.ts";
import * as media from "./project-media-rights.ts";
import * as series from "./project-series.ts";
import * as catalog from "./places/catalog.ts";
import * as revision from "./places/project-revision.ts";

const route = new URL("../app/api/project-drafts/[id]/publish/route.ts", import.meta.url);
const handler = ts.transpileModule(readFileSync(route, "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const stamp = "2026-12-30T19:10:00Z";
const location = "  München, Bayern, DE  ";
const place = catalog.placeWriteFields(location, "geonames:2867714");
const approved = {
  ...place, metadata: {
    location, private_note: "preserve", media_rights: { confirmed_by: "original" },
    project_details: { country: "US", shoot_locations: ["München"], synopsis: "Original" },
  },
};

async function submit({ source = approved, sourceError = null, changes = {}, member = false, admin = true, failure = null } = {}) {
  const calls = [];
  const draft = {
    id: "working-copy", updated_at: stamp, user_id: "actor", published_project_id: null,
    source_project_id: member ? null : "existing",
    draft_data: { title: "Example", type: "Spielfilm", ...changes },
  };
  let saved;
  const db = {
    from(table) {
      return {
        select(columns) {
          if (table === "projects") {
            assert.deepEqual(columns.split(",").sort(), [...Object.keys(place), "metadata"].sort());
          }
          return this;
        },
        eq(key, value) {
          if (key === "id") assert.equal(value, table === "projects" ? "existing" : draft.id);
          return this;
        },
        async maybeSingle() {
          calls.push(table);
          if (table === "project_drafts") return { data: draft };
          assert.equal(table, "projects");
          return { data: source, error: sourceError };
        },
      };
    },
    async rpc(name, args) {
      calls.push(name);
      saved = args;
      return { data: failure ? null : member ? draft : "existing", error: failure };
    },
  };
  const mocks = {
    "next/server": { NextResponse }, "next/cache": { revalidatePath() {}, revalidateTag() {} },
    "next-intl/server": { getTranslations: async () => key => key }, "@/lib/db": { db },
    "@/lib/auth": { requireAuth: async () => ({ userId: "actor" }), isAdminSession: async () => admin },
    "@/lib/admin-policy": adminPolicy, "@/lib/project-media-rights": media, "@/lib/project-drafts": drafts,
    "@/lib/project-series": series, "@/lib/project-duplicates-server": { findProjectDuplicates: async () => [] },
    "@/lib/places/catalog": catalog, "@/lib/places/project-revision": revision,
    "@/lib/admin-audit": {
      startAdminAudit: async () => { calls.push("start"); return { id: "audit" }; },
      finishAdminAudit: async (_, outcome) => calls.push(outcome),
    },
  };
  const mod = { exports: {} };
  new Function("require", "module", "exports", handler)(key => mocks[key], mod, mod.exports);
  const response = await mod.exports.POST({
    json: async () => ({
      adminReason: "Add runtime", expectedUpdatedAt: stamp, reviewFlow: 1,
      source_project_id: "other", place_original: "fake", place_city_id: "fake",
    }),
  }, { params: Promise.resolve({ id: draft.id }) });
  return { status: response.status, calls, saved };
}

test("a freshly reviewed location wins over the older draft, forged location and stale metadata", async () => {
  assert.equal(place.place_status, "verified");
  const result = await submit({ changes: {
    country: "US", location: "Köln, DE", selected_place_city_id: "geonames:2886242",
    place_status: "pending", place_original: "lost", shoot_locations: ["other"],
    metadata: { location: "old", media_rights: { confirmed_by: "forged" } },
    runtime_minutes: 92, trailer_url: "https://example.org/trailer",
  } });
  assert.equal(result.status, 200);
  assert.deepEqual(result.calls, ["project_drafts", "start", "projects", "publish_project_draft"]);
  const { p_fields, p_metadata, p_admin_audit } = result.saved;
  assert.equal(p_admin_audit, "audit");
  for (const [key, value] of Object.entries(place)) assert.equal(p_fields[key], value);
  assert.equal(p_metadata.location, location);
  assert.equal(p_metadata.private_note, "preserve");
  assert.equal(p_metadata.media_rights, null); // SQL keeps the original grant when artwork is unchanged.
  assert.deepEqual(p_metadata.project_details, {
    ...approved.metadata.project_details, runtime_minutes: 92, trailer_url: "https://example.org/trailer",
  });
});

test("pending and empty originals keep every value, including nulls and legacy-only sources", async () => {
  for (const raw of ["", "  Springfield  "]) {
    const stored = { ...catalog.placeWriteFields(raw), place_original: raw || null, place_region_name: null };
    const source = { ...stored, metadata: { country: "US", shoot_locations: ["Existing"] } };
    const result = await submit({ source, changes: { country: "United States", shoot_locations: ["Existing"] } });
    assert.equal(result.status, 200);
    for (const [key, value] of Object.entries(stored)) assert.equal(result.saved.p_fields[key], value);
    assert.equal(result.saved.p_metadata.project_details, undefined);
    assert.equal(result.saved.p_metadata.country, "US");
    assert.deepEqual(result.saved.p_metadata.shoot_locations, ["Existing"]);
  }
});

test("a real country-only edit can add, replace or clear the country", async () => {
  for (const [before, after] of [["", "AT"], ["DE", "FR"], ["US", ""]]) {
    const source = { ...catalog.placeWriteFields(before), metadata: { project_details: { country: before } } };
    const { status, saved } = await submit({ source, changes: { country: after } });
    assert.equal(status, 200);
    for (const [key, value] of Object.entries(catalog.placeWriteFields(after))) assert.equal(saved.p_fields[key], value);
    assert.equal(saved.p_metadata.project_details.country, after || null);
  }
});

test("a country change cannot erase a reviewed city, a pending city or an unknown original", async () => {
  for (const source of [approved, { ...catalog.placeWriteFields("York, GB"), metadata: {} }, { ...catalog.placeWriteFields(""), place_original: "Unresolved", metadata: {} }]) {
    const result = await submit({ source, changes: { country: "FR" } });
    assert.equal(result.status, 409);
    assert.deepEqual(result.calls, ["project_drafts", "start", "projects", "failed"]);
  }
});

test("invalid country edits and incomplete place reads cannot erase a location", async () => {
  for (const source of [{ ...catalog.placeWriteFields(""), metadata: {} }, { metadata: {} }]) {
    const result = await submit({ source, changes: { country: "Munich, DE" } });
    assert.equal(result.status, 409);
    assert.equal(result.saved, undefined);
  }
  const incomplete = await submit({ source: { metadata: {}, place_status: "verified" } });
  assert.equal(incomplete.status, 409);
  assert.equal(incomplete.saved, undefined);
  const conflicting = await submit({ source: { ...catalog.placeWriteFields("DE"), metadata: { country: "AT" } }, changes: { country: "DE" } });
  assert.equal(conflicting.status, 409);
  assert.equal(conflicting.saved, undefined);
});

test("missing source, failed read and concurrent source update fail without a guessed location", async () => {
  for (const [options, status] of [[{ source: null }, 404], [{ sourceError: { code: "error" } }, 503]]) {
    const result = await submit(options);
    assert.equal(result.status, status);
    assert.equal(result.saved, undefined);
    assert.equal(result.calls.at(-1), "failed");
  }
  const conflict = await submit({ failure: { code: "PT409" } });
  assert.equal(conflict.status, 409);
  assert.equal(conflict.calls.at(-1), "failed");
});

test("only admin revisions may read the source, new member projects still enter review", async () => {
  const denied = await submit({ admin: false });
  assert.equal(denied.status, 403);
  assert.deepEqual(denied.calls, ["project_drafts"]);
  const member = await submit({ member: true, admin: false, changes: { location, selected_place_city_id: place.place_city_id } });
  assert.equal(member.status, 200);
  assert.deepEqual(member.calls, ["project_drafts", "country_admin_submit_project"]);
  assert.equal(member.saved.p_country, "DE");
});
