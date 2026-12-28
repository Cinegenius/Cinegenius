import { portfolioDependencies } from "./test-fixtures/portfolio-routes.mjs";
import * as career from "./career-stage.ts";
import * as currency from "./currency.ts";
import * as presentation from "./profile-presentation.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { intlServerFor, translatorFor } from "./i18n-test-fixture.mjs";
import { getDepartmentRoleLabel } from "./departments.ts";
import * as forms from "./occupation-form.ts";
import * as occupations from "./crew-occupations.ts";
import * as primary from "./primary-occupation.ts";
import * as types from "./profile-types.ts";
import * as display from "./profile-display.ts";
import * as identity from "./profile-identity.ts";
import * as compatibility from "./profile-db-compat.ts";
import * as links from "./profile-links.ts";
import * as locations from "./profile-locations-server.ts";
import { activeQuickStartRoles, normalizeQuickStartDraft, validateQuickStartDraft } from "./quick-start-flow.ts";
import { setupProfilePayload } from "./provider-profile-setup.ts";
const require = createRequire(import.meta.url), ts = require("typescript");
const { NextRequest, NextResponse } = require("next/server");
const source = readFileSync(new URL("../app/api/profile/route.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;

function fixture(crew = null, { signedIn = true, profile = {}, validateVideos } = {}) {
  const actor = "own-test-user", reads = [], writes = [], invalidated = [];
  let saved = profile === null ? null : { user_id: actor, display_name: "Own test", location: "Berlin", place_city_name: "Berlin", place_status: "verified", role: "member", positions: [], profile_type: "actor", profile_types: ["actor"], crew: structuredClone(crew), bio: "Keep", ...structuredClone(profile) };
  const db = { from(table) {
    assert.equal(table, "profiles");
    let projection, payload, mutation, scoped;
    const query = {
      select(value) { projection = value; return query; },
      eq(key, value) { assert.equal(key, "user_id"); assert.equal(value, actor); scoped = value; return query; },
      upsert(value) { payload = structuredClone(value); mutation = "POST"; assert.equal(payload.user_id, actor); return query; },
      update(value) { payload = structuredClone(value); mutation = "PATCH"; return query; },
      async maybeSingle() { return result(); }, async single() { return result(); },
    };
    function result() {
      if (mutation === "PATCH" || !mutation) assert.equal(scoped, actor);
      if (mutation) { writes.push({ mutation, payload }); saved = { ...saved, ...payload }; return { data: structuredClone(saved), error: null }; }
      reads.push(projection);
      if (!saved) return { data: null, error: null };
      const keys = String(projection).split(",").map(value => value.trim());
      return { data: Object.fromEntries(keys.filter(key => Object.hasOwn(saved, key)).map(key => [key, structuredClone(saved[key])])), error: null };
    }
    return query;
  } };
  const deps = {
    ...portfolioDependencies,
    "@/lib/profile-links": links,
    "@/lib/profile-locations-server": locations,
    "@/lib/career-stage": career,
    "@/lib/profile-art-save-server": {saveProfileWithArt(){throw Error("No exclusive choice in this ordinary-profile fixture");}},
    "@/lib/profile-art-reservations": {profileArtDatabaseFailure(){throw Error("No art error expected");}},
    "@/lib/profile-presentation": presentation, "@/lib/currency": currency, "@/lib/occupation-form": forms,
    "@/lib/profile-identity": identity,
    "@/lib/places/catalog": { profilePlaceWriteFields: () => ({ place_city_name: "Berlin", place_status: "verified" }) },
    "@/lib/places/core": { PLACE_COLUMNS: "place_city_name,place_status" },
    "@/lib/crew-occupations": occupations, "@/lib/primary-occupation": primary,
    "@/lib/profile-types": types, "@/lib/profile-display": display,
    "@/lib/profile-cover": {}, "@/lib/profile-db-compat": compatibility,
    "@/lib/db": { db },
    "@/lib/auth": { requireAuth: async () => signedIn ? { userId: actor } : NextResponse.json({ error: "unauthorized" }, { status: 401 }) },
    "@clerk/nextjs/server": { clerkClient: async () => ({ users: { updateUserMetadata: async () => {} } }) },
    "next/cache": { revalidateTag: (...args) => invalidated.push(args) },
    "next-intl/server": intlServerFor(), "next/server": { NextRequest, NextResponse },
  };
  if (validateVideos) deps["@/lib/company-video-server"] = { canPersistProfileVideos: validateVideos };
  const loaded = { exports: {} };
  new Function("require", "module", "exports", compiled)(name => { assert.ok(Object.hasOwn(deps, name), name); return deps[name]; }, loaded, loaded.exports);
  return { reads, writes, invalidated, saved: () => structuredClone(saved),
    call: (method, body, expectedAccount = actor) => loaded.exports[method](new NextRequest("https://fixture.invalid/api/profile", { method, headers: { "content-type": "application/json", "X-Profile-Account": expectedAccount }, ...(method !== "GET" ? { body: JSON.stringify(body) } : {}) })),
  };
}
const post = crew => ({ display_name: "Own test", location: "Berlin", profile_types: ["actor"], positions: [], ...(crew === undefined ? {} : { crew }) });

for (const method of ["POST", "PATCH"]) test(`${method}: explicit grammatical form persists through the real save and own-profile reload`, async () => {
  const f = fixture({ certificates: ["Keep"] });
  for (const occupationForm of ["feminine", "masculine", "neutral", "standard"]) {
    const crew = { occupationForm, certificates: ["Keep"] };
    assert.equal((await f.call(method, method === "POST" ? post(crew) : { crew })).status, 200);
    const response = await f.call("GET"); assert.equal(response.status, 200);
    const { profile } = await response.json();
    assert.equal(forms.occupationFormFromCrew(profile.crew), occupationForm);
    assert.equal(profile.user_id, "own-test-user");
    assert.deepEqual(profile.crew.certificates, ["Keep"]);
    assert.equal(Object.hasOwn(profile.crew, "occupationForm"), occupationForm !== "standard");
    assert.deepEqual(profile.positions, []);
  }
  assert.equal(f.invalidated.length, 4);
  assert.ok(f.invalidated.every(([tag, options]) => tag === "profiles" && options.expire === 0));
});

for (const method of ["POST", "PATCH"]) test(`${method}: older client omission, partial crew and null do not erase a confirmed choice`, async () => {
  for (const nextCrew of [undefined, null, { certificates: ["New"] }]) {
    const f = fixture({ occupationForm: "feminine", certificates: ["Keep"] });
    const body = method === "POST" ? post(nextCrew) : nextCrew === undefined ? { bio: "Updated" } : { crew: nextCrew };
    assert.equal((await f.call(method, body)).status, 200);
    assert.equal(f.saved().crew.occupationForm, "feminine");
    assert.deepEqual(f.saved().positions, []);
  }
});

for (const method of ["POST", "PATCH"]) test(`${method}: malformed explicit forms fail before private reads or writes`, async () => {
  for (const occupationForm of [null, false, [], {}, "female", " feminine ", ""]) {
    const f = fixture({ occupationForm: "feminine" });
    const crew = { occupationForm };
    const response = await f.call(method, method === "POST" ? post(crew) : { crew });
    assert.equal(response.status, 400); assert.equal(f.reads.length, 0); assert.equal(f.writes.length, 0);
    assert.equal(f.saved().crew.occupationForm, "feminine");
  }
});

for (const method of ["POST", "PATCH"]) test(`${method}: signed-out and changed-account saves cannot alter the preference`, async () => {
  const body = method === "POST" ? post({ occupationForm: "feminine" }) : { crew: { occupationForm: "feminine" } };
  const guest = fixture(null, { signedIn: false }); assert.equal((await guest.call(method, body)).status, 401);
  const changed = fixture(); assert.equal((await changed.call(method, body, "other-account")).status, 409);
  for (const f of [guest, changed]) { assert.equal(f.reads.length, 0); assert.equal(f.writes.length, 0); }
});

test("the default remains absent and personal attributes never choose a grammatical form", async () => {
  const f = fixture();
  assert.equal((await f.call("POST", { ...post(undefined), display_name: "Anna", pronouns: "she/her", show_pronouns: true, physical: { gender: "female" } })).status, 200);
  assert.equal(forms.occupationFormFromCrew(f.saved().crew), "standard");
  assert.equal(f.saved().crew, null);
});


test("form changes and reset preserve canonical positions, primary occupation and existing crew fields", async () => {
  const title = "Gaffer (Oberbeleuchter)";
  const main = primary.occupationReference(primary.occupationChoices([title])[0]);
  const crew = { primaryOccupation: main, occupations: [main], occupationForm: "feminine", certificates: ["Keep"] };
  const f = fixture(crew, { profile: { positions: [title], profile_type: "lighting", profile_types: ["lighting"] } });
  for (const occupationForm of ["feminine", "masculine", "neutral", "standard"]) {
    assert.equal((await f.call("PATCH", { crew: { occupationForm }, user_id: "other-account" })).status, 200);
    assert.deepEqual(f.saved().positions, [title]);
    assert.deepEqual(f.saved().crew.primaryOccupation, main);
    assert.deepEqual(f.saved().crew.occupations, [main]);
    assert.deepEqual(f.saved().crew.certificates, ["Keep"]);
    assert.equal(f.saved().user_id, "own-test-user");
    const { profile: reloaded } = await (await f.call("GET")).json();
    const rendered = getDepartmentRoleLabel("licht", reloaded.positions[0], "de", translatorFor("de", "FilmAnimals"), translatorFor("de", "Taxonomy"), forms.occupationFormFromCrew(reloaded.crew));
    const expected = { feminine: "Gaffer (Oberbeleuchterin)", masculine: "Gaffer (Oberbeleuchter)", neutral: "Gaffer", standard: "Gaffer (Oberbeleuchter*in)" };
    assert.equal(rendered, expected[occupationForm], "the saved explicit form reaches the actual localized public-role formatter");
  }
  const response = await f.call("POST", { ...post({ ...crew, occupationForm: "neutral" }), profile_types: ["lighting"], positions: [title] });
  assert.equal(response.status, 200); assert.deepEqual(f.saved().positions, [title]); assert.deepEqual(f.saved().crew.primaryOccupation, main);
});

for (const method of ["POST", "PATCH"]) test(`${method}: photo presentation persists, resets explicitly and preserves unrelated data`, async () => {
  const media={avatar_url:"/api/media/own-avatar",cover_image_url:"/api/media/own-cover",physical:{height_cm:180},performance:{dialects:["Own dialect"]}};
  const f = fixture({ occupationForm: "feminine", certificates: ["Keep"] }, {profile:media});
  for (const profilePresentation of presentation.PROFILE_PRESENTATIONS) {
    const crew = {...f.saved().crew, profilePresentation};
    assert.equal((await f.call(method, method === "POST" ? {...post(crew),...media} : {crew})).status,200);
    const {profile}=await (await f.call("GET")).json();
    assert.equal(presentation.profilePresentationFromCrew(profile.crew),profilePresentation);
    assert.equal(profile.crew.occupationForm,"feminine");
    assert.deepEqual(profile.crew.certificates,["Keep"]);
    for(const [key,value] of Object.entries(media))assert.deepEqual(profile[key],value);
  }
  assert.equal(f.invalidated.length,4);
});
for (const method of ["POST", "PATCH"]) test(`${method}: older writers retain photo preference; invalid values and account switches cannot write`, async () => {
  for (const crew of [undefined,null,{}, {occupationForm:"standard"}]) {
    const f=fixture({profilePresentation:"portrait",occupationForm:"feminine"});
    assert.equal((await f.call(method,method==="POST"?post(crew):crew===undefined?{bio:"Keep"}:{crew})).status,200);
    assert.equal(f.saved().crew.profilePresentation,"portrait");
  }
  for(const value of [null,false,[],{},"large"," cover ",""]) {
    const f=fixture();const crew={profilePresentation:value};
    assert.equal((await f.call(method,method==="POST"?post(crew):{crew})).status,400);
    assert.equal(f.writes.length,0);assert.equal(f.reads.length,0);
  }
  const f=fixture();
  assert.equal((await f.call(method,method==="POST"?post({profilePresentation:"cover"}):{crew:{profilePresentation:"cover"}},"other-account")).status,409);
  assert.equal(f.writes.length,0);assert.equal(f.reads.length,0);
});

for (const method of ['POST','PATCH']) test(`${method}: learning status persists without claiming a job and older clients preserve it`,async()=>{
 const f=fixture();
 for(const stage of ['student','training','entry']){
  const crew={careerStage:stage,careerDepartments:["kamera"]};
  assert.equal((await f.call(method,method==='POST'?post(crew):{crew})).status,200);
  assert.equal(f.saved().crew.careerStage,stage);assert.deepEqual(f.saved().crew.careerDepartments,["kamera"]);assert.deepEqual(f.saved().positions,[]);
  assert.equal((await f.call(method,method==='POST'?post({certificates:['Keep']}):{crew:{certificates:['Keep']}})).status,200);
  assert.equal(f.saved().crew.careerStage,stage);assert.deepEqual(f.saved().crew.careerDepartments,["kamera"]);
 }
 const count=f.writes.length;
 assert.equal((await f.call(method,method==='POST'?post({careerStage:'verified'}):{crew:{careerStage:'verified'}})).status,400);
 assert.equal(f.writes.length,count);
 const crew={careerStage:'none'};
 assert.equal((await f.call(method,method==='POST'?post(crew):{crew})).status,200);
 assert.equal(Object.hasOwn(f.saved().crew,'careerStage'),false);
});

for (const method of ["POST","PATCH"]) test(`${method}: rejects unrecognized learning departments without writing`,async()=>{
 const f=fixture();const crew={careerStage:"student",careerDepartments:["unknown"]};
 assert.equal((await f.call(method,method==="POST"?post(crew):{crew})).status,400);
});

async function saveAndReloadCrew(departmentId, role, profileType) {
  const main = role ? { departmentId, roleId: `${departmentId}/${encodeURIComponent(role)}` } : null;
  const draft = normalizeQuickStartDraft({
    version: 3, step: "review", name: "Test Crew", personCity: "Berlin", personCountry: "DE", intents: ["crew"],
    careerStage: role ? "none" : "student", primaryOccupation: main,
    sections: { crew: { departmentIds: [departmentId], roles: role ? [{ departmentId, role }] : [] } },
  });
  assert.equal(validateQuickStartDraft(draft), null);
  const f = fixture(null, { profile: null });
  const payload = setupProfilePayload(draft, null, activeQuickStartRoles(draft));
  assert.equal((await f.call("POST", payload)).status, 200);
  const response = await f.call("GET");
  assert.equal(response.status, 200);
  const { profile } = await response.json();
  assert.equal(profile.profile_type, profileType);
  assert.deepEqual(profile.profile_types, [profileType]);
  assert.deepEqual(profile.positions, role ? [role] : []);
  assert.deepEqual(profile.crew.primaryOccupation, main);
  assert.deepEqual(profile.crew.occupations, main ? [main] : []);
  return profile;
}

for (const [departmentId, type, roles] of [
  ["veranstaltungstechnik", "production", [
    "Fachkraft für Veranstaltungstechnik", "FOH-Tontechniker*in", "Monitortontechniker*in", "Funktechniker*in (HF)",
    "Systemtechniker*in (PA)", "Lichtdesigner*in (Live)", "Medienserver-Operator*in (Live)", "Stagehand", "Backliner*in", "Showcaller*in",
  ]],
  ["theater", "production", [
    "Inspizient*in", "Souffleur / Souffleuse", "Theaterdramaturg*in", "Theaterpädagog*in", "Theaterregisseur*in",
    "Regieassistenz (Theater)", "Bühnenbildner*in (Theater)", "Bühnenmaschinist*in", "Ankleider*in (Theater)", "Korrepetitor*in",
  ]],
  ["public-relations", "creator", ["Set-Presse"]],
  ["redaktion", "filmmaker", ["Archivrecherche"]],
  ["art", "art_department", ["Set-Dressing-Assistenz"]],
]) {
  for (const role of roles) test(`Crew setup saves and reloads ${departmentId} / ${role}`, async () => {
    await saveAndReloadCrew(departmentId, role, type);
  });
}

for (const departmentId of ["veranstaltungstechnik", "theater"]) test(`Crew setup saves and reloads ${departmentId} without a job title`, async () => {
  const profile = await saveAndReloadCrew(departmentId, null, "production");
  assert.equal(profile.crew.careerStage, "student");
  assert.deepEqual(profile.crew.careerDepartments, [departmentId]);
});

for (const method of ["POST", "PATCH"]) test(method + " retains private profile uploads, validates before saving and supports clearing the portfolio", async () => {
  const portfolio_videos = [{
    project:"Blaue Stunde", role:"Licht", year:"2026", description:"Ein Test.\nBei Nacht.", credits:[{name:"Alex",href:"/profile/alex"}], coverTime:0.52, title: "Blue hour", after: "/api/media/own-test-user/" + "a".repeat(32) + ".webp",
    before: "/api/media/own-test-user/" + "b".repeat(32) + ".webp",
  }];
  const checked = [];
  const f = fixture(null, {validateVideos: (...args) => { checked.push(args); return true; }});
  const save = (instance, fields) => instance.call(method, method === "POST" ? { ...post(), ...fields } : fields);
  assert.equal((await save(f, {portfolio_videos})).status, 200);
  assert.deepEqual(checked[0], [portfolio_videos, [], "own-test-user"]);
  const read = await (await f.call("GET")).json();
  assert.deepEqual(read.profile.portfolio_videos, portfolio_videos);
  assert.equal((await save(f, {bio:"Changed"})).status, 200);
  assert.deepEqual(f.saved().portfolio_videos, portfolio_videos);
  assert.equal((await save(f, {portfolio_videos:[]})).status, 200);
  assert.deepEqual(checked[1], [[], portfolio_videos, "own-test-user"]);
  assert.deepEqual(f.saved().portfolio_videos, []);
  const denied = fixture(null, {validateVideos: () => false});
  for (const value of [null, {}, [{title:"",after:"https://example.invalid"}], portfolio_videos]) {
    const response = await save(denied, {portfolio_videos:value});
    assert.equal(response.status, 400);
    assert.equal((await response.json()).field, "portfolio_videos");
  }
  assert.equal(denied.writes.length, 0);
});

for (const method of ["POST","PATCH"]) test(`${method}: named profile videos, old clients and deliberate removal agree across readers`, async () => {
  const f = fixture(null, {profile:{showreel_url:"stale",reel_url:"old",video_links:["old"]}});
  const save = body => f.call(method, method==="POST" ? {...post(undefined),...body} : body);
  const canonical = [
    {url:"https://www.youtube.com/watch?v=AbCdEF_0-12",title:"Debut"},
    {url:"https://vimeo.com/123/unlisted",title:""},
  ];
  const input = [{url:"https://youtu.be/AbCdEF_0-12",title:" Debut "},{url:"https://player.vimeo.com/video/123?h=unlisted",title:""}];
  const stale = {video_links:["stale"],reel_url:"stale",showreel_url:"stale"};
  assert.equal((await save({...stale,video_reels:input})).status,200);
  const read = async () => (await (await f.call("GET")).json()).profile;
  const current = await read();
  assert.deepEqual(current.video_reels,canonical);
  assert.deepEqual(current.video_links,canonical.map(reel=>reel.url));
  assert.equal(current.reel_url,canonical[0].url);
  assert.equal(current.showreel_url,canonical[0].url);
  assert.equal((await save({bio:"Changed"})).status,200);
  assert.deepEqual((await read()).video_reels,canonical);
  for (const field of ["video_reels","video_links","reel_url","showreel_url"]) assert.ok(!Object.hasOwn(f.writes.at(-1).payload,field));
  assert.equal((await save({...stale,video_reels:[]})).status,200);
  const cleared = await read();
  assert.deepEqual(cleared.video_reels,[]);
  assert.deepEqual(cleared.video_links,[]);
  assert.equal(cleared.reel_url,null);
  assert.equal(cleared.showreel_url,null);
});

for (const method of ["POST","PATCH"]) test(`${method}: invalid or unauthorized external video edits never write`, async () => {
  const f = fixture();
  const reel = {url:"https://vimeo.com/42",title:"Test"};
  for (const video_reels of [null,"",{},[{}],[reel,{...reel,url:"https://player.vimeo.com/video/42"}],
    [{...reel,title:"t".repeat(101)}],[{...reel,url:"https://example.invalid/watch"}],Array(13).fill(reel)]) {
    const response = await f.call(method,{video_reels});
    assert.equal(response.status,400);
    assert.equal((await response.json()).field,"video_reels");
  }
  assert.equal((await f.call(method,{video_reels:[reel]},"wrong-account")).status,409);
  assert.equal(f.reads.length,0);
  assert.equal(f.writes.length,0);
});
