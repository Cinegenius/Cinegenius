import * as companyVideo from "./company-video.ts";
import * as fundus from "./fundus.ts";
import * as privacy from "./profile-privacy.ts";
import {intlServerFor} from './i18n-test-fixture.mjs';
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import ts from "typescript";
import * as profileTypes from "./profile-types.ts";
import * as profileDisplay from "./profile-display.ts";
import * as placeCatalog from "./places/catalog.ts";
import * as placeCore from "./places/core.ts";
import * as currency from "./currency.ts";
import * as occupationForm from "./occupation-form.ts";
import * as occupations from "./crew-occupations.ts";
import * as departments from "./departments.ts";
import * as profileLocations from "./profile-locations-server.ts";

const require = createRequire(import.meta.url);
const pageSource = readFileSync(new URL("../app/profile/[slug]/page.tsx", import.meta.url), "utf8");
const compiledPage = ts.transpileModule(`${pageSource}\nexport { _getProfile as loadProfile };`, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
    jsx: ts.JsxEmit.ReactJSX,
    esModuleInterop: true,
  },
}).outputText;

function fixture(overrides = {}, similarProfiles = [], organizationLinks = async () => null, options = {}) {
  const saved = {
    user_id: "own-legacy-profile",
    slug: "own-legacy-profile",
    display_name: "Legacy Crew Test",
    role: "",
    positions: ["Zusatzbeleuchter*in", "Lichtassistent*in", "Fotograf/in", "Fotoassistenz"],
    location: "Berlin, Deutschland",
    bio: "Saved public introduction",
    avatar_url: null,
    profile_images: [],
    ...structuredClone(overrides),
  };
  const queries = [];
  const db = {
    async rpc(name, params) {
      queries.push({ table: name, params, filters: [] });
      if (options.messagingFailure) throw new Error("Messaging unavailable");
      return { data: options.canMessage ? [{ user_id: saved.user_id }] : [], error: null };
    },
    from(table) {
      const query = { table, select: "", filters: [], single: false };
      const execute = () => {
        queries.push(structuredClone(query));
        if (table === "listings") return { data: options.listings ?? [], error: null };
        if (table !== "profiles") return { data: table === "profile_image_likes" ? options.likes ?? [] : [], error: null };
        if (query.single) {
          const extraFields = query.select.startsWith("physical,");
          return { data: extraFields ? {} : structuredClone(saved), error: null };
        }
        const typeFilter = query.filters.find(([method, field]) => method === "eq" && field === "profile_type");
        return {
          data: typeFilter ? similarProfiles.filter((profile) => profile.profile_type === typeFilter[2]) : [],
          error: null,
        };
      };
      const builder = {
        select(value) { query.select = value; return builder; },
        maybeSingle() { query.single = true; return Promise.resolve(execute()); },
        then(resolve, reject) { return Promise.resolve(execute()).then(resolve, reject); },
      };
      for (const method of ["eq", "neq", "is", "not", "in", "order", "limit"]) {
        builder[method] = (...args) => { query.filters.push([method, ...args]); return builder; };
      }
      return builder;
    },
  };
  function ProfileViewFixture() { return null; }
  const dependencies = {
    "@/components/focus/StoryLinks": { profileSpotlight: async () => null },
    "@/lib/company-video": companyVideo,
    "@/lib/currency": currency,
    "@/lib/profile-locations-server": profileLocations,
    "@/lib/fundus": fundus,
    "@/lib/fundus-server": { publicFundus: async (owner, viewer) => {
      queries.push({ table: "publicFundus", owner, viewer, filters: [] });
      if (options.inventoryFailure) throw new Error("Inventory unavailable");
      return options.items ?? [];
    } },
    "@/components/fundus/PersonalCatalog": () => null,
    "@/lib/occupation-form": occupationForm,
    "@/lib/crew-occupations": occupations,
    "@/lib/departments": departments,
    "@/lib/project-series-server": { withProjectSeries: async rows => rows },
    "@/components/apps/PublicProfileApps": async () => null,
    "@/lib/profile-privacy": privacy,
    "@/lib/profile-privacy-server": {profileAccessFor:async ids=>new Map(ids.map(id=>[id,privacy.profileAccess(null,id,null)])),filterPublicListings:async rows=>rows},
    "next-intl/server": intlServerFor(),
    "@/lib/places/catalog": placeCatalog,
    "@/lib/places/core": placeCore,
    "@/components/organizations/PublicOrganizationLinks": organizationLinks,
    "@/lib/project-media-rights": { publicProjectCredits: (rows) => rows },
    "@/lib/linked-profile-access": { visibleLinkedProfileIds: async (ids) => new Set(ids) },
    "next/navigation": { notFound: () => { throw new Error("Unexpected missing fixture profile"); } },
    "@/lib/db": { db },
    "@/lib/profile-views": { recordProfileView: async () => {} },
    "next/cache": { unstable_cache: (read) => read },
    react: { ...require("react"), cache: (read) => read },
    "@/lib/listing-price": { listingPriceMetadata: () => ({}) },
    "@/components/JsonLd": () => null,
    "@clerk/nextjs/server": { auth: async () => ({ userId: options.viewer ?? null }) },
    "./ProfileView": ProfileViewFixture,
    "@/lib/trust": {
      canViewProfile: async () => !options.hidden,
      getBlockStatus: async () => options.blockStatus ?? null,
      getProfileContactVisibility: async () => ({ phone: "hidden", contact_email: "hidden" }),
    },
    "@/lib/contact-visibility": {
      visibleProfileContactFields: () => [],
      projectProfileContacts: () => ({}),
    },
    "@/lib/profile-types": profileTypes,
    "@/lib/profile-display": profileDisplay,
  };
  const loaded = { exports: {} };
  new Function("require", "module", "exports", compiledPage)(
    (name) => Object.hasOwn(dependencies, name) ? dependencies[name] : require(name),
    loaded,
    loaded.exports,
  );
  return {
    saved,
    queries,
    loadProfile: () => loaded.exports.loadProfile(saved.slug),
    async publicPageProps() {
      const element = await loaded.exports.default({ params: Promise.resolve({ slug: saved.slug }) });
      const view = element.props.children.find((child) => child.type === ProfileViewFixture);
      assert.ok(view, "the public page must pass its loaded profile to ProfileView");
      return view.props;
    },
  };
}

test("public legacy profiles without a stored type keep their occupations and use neutral crew modules", async () => {
  const missingTypes = [
    {},
    { profile_type: null, profile_types: null },
    { profile_type: "", profile_types: [] },
    { profile_type: "   ", profile_types: [] },
    { profile_types: [] },
  ];
  const moduleVariants = [
    undefined,
    [],
    [{ type: "hero", enabled: true, order: 0, config: {} }],
    [{ type: "about", enabled: false, order: 0, config: {} }],
  ];
  for (const storedTypes of missingTypes) {
    for (const modules of moduleVariants) {
      const app = fixture({ ...storedTypes, modules });
      const profile = await app.loadProfile();
      assert.equal(profile.profile_type, null, JSON.stringify(storedTypes));
      assert.deepEqual(profile.profile_types, []);
      assert.deepEqual(profile.positions, app.saved.positions);
      assert.equal(profile.role, app.saved.role);
      assert.deepEqual(profile.modules, profileTypes.PROFILE_PRESETS.crew);
      assert.deepEqual(profileDisplay.getProfileDisplayPositions({
        positions: profile.positions,
        profileTypes: profile.profile_types,
        primaryType: profile.profile_type,
        labels: profileTypes.PROFILE_TYPE_LABELS,
      }), app.saved.positions);
    }
  }
});

test("explicit talent types and primary-first multiple selections retain their existing presets", async () => {
  const cases = [
    { input: { profile_type: "actor" }, types: ["actor"], category: "talent" },
    { input: { profile_type: "model", profile_types: [] }, types: ["model"], category: "talent" },
    { input: { profile_types: ["actor"] }, types: ["actor"], category: "talent" },
    { input: { profile_types: ["model", "actor", "model"] }, types: ["model", "actor"], category: "talent" },
    { input: { profile_type: "camera", profile_types: ["model", "actor", "model"] }, types: ["camera", "model", "actor"], category: "crew" },
    { input: { profile_type: "actor", profile_types: ["model", "extra", "model"] }, types: ["actor", "model", "extra"], category: "talent" },
  ];
  for (const { input, types, category } of cases) {
    const profile = await fixture(input).loadProfile();
    assert.equal(profile.profile_type, types[0]);
    assert.deepEqual(profile.profile_types, types);
    assert.deepEqual(profile.modules, profileTypes.PROFILE_PRESETS[category]);
  }
});

test("a typeless profile retains saved module settings while missing crew modules stay disabled", async () => {
  const modules = [
    { type: "portfolio", enabled: true, order: 17, config: { layout: "grid", maxVisible: 3, captions: false } },
    { type: "about", enabled: false, order: 4, config: { expanded: true } },
  ];
  const profile = await fixture({ profile_type: null, profile_types: [], modules }).loadProfile();
  assert.equal(profile.profile_type, null);
  assert.deepEqual(profile.modules.slice(0, modules.length), modules);
  assert.equal(new Set(profile.modules.map((module) => module.type)).size, profile.modules.length);
  for (const expected of profileTypes.PROFILE_PRESETS.crew) {
    const actual = profile.modules.find((module) => module.type === expected.type);
    assert.ok(actual, `missing crew module ${expected.type}`);
    if (!modules.some((module) => module.type === expected.type)) {
      assert.equal(actual.enabled, false, `${expected.type} must not become enabled automatically`);
      assert.deepEqual(actual.config, expected.config);
    }
  }
  assert.equal(profile.modules.some((module) => module.type === "agency"), false);
});

test("public pages skip type-based recommendations when no type is stored and retain them for explicit talent", async () => {
  const legacy = fixture({ profile_type: null, profile_types: [] });
  const legacyProps = await legacy.publicPageProps();
  assert.equal(legacyProps.profile.profile_type, null);
  assert.deepEqual(legacyProps.similarProfiles, []);
  assert.equal(legacy.queries.some((query) => query.table === "profiles" && !query.single), false);
  assert.equal(legacy.queries.some((query) => query.filters.some(([, field]) => field === "profile_type")), false);

  for (const type of ["actor", "model"]) {
    const recommendation = {
      user_id: `other-${type}`, slug: `other-${type}`, display_name: "Other Test Profile",
      profile_type: type, location: "Berlin, Deutschland", avatar_url: null,
    };
    const explicit = fixture({ profile_type: type }, [recommendation]);
    const props = await explicit.publicPageProps();
    assert.equal(props.profile.profile_type, type);
    assert.deepEqual(props.similarProfiles, [{ ...recommendation, lat: null, lng: null, last_seen_at: null, last_active_at: null, price_currency: "EUR", occupationForm: "standard" }]);
    const queries = explicit.queries.filter((query) => query.filters.some(([method, field]) => method === "eq" && field === "profile_type"));
    assert.equal(queries.length, 1);
    assert.ok(queries[0].filters.some(([method, field, value]) => method === "eq" && field === "profile_type" && value === type));
  }
});

test("the profile page passes resolved organization content or null rather than an async component wrapper", async () => {
  const section = require("react").createElement("section", null, "Public organization fixture");
  for (const expected of [null, section]) {
    const calls = [];
    const app = fixture({}, [], async props => { calls.push(props); return expected; });
    const props = await app.publicPageProps();
    assert.deepEqual(calls, [{ userId: app.saved.user_id }]);
    assert.equal(props.organizationSection, expected);
  }
});

test("a pending organization lookup is resolved before the client profile props are handed off", async () => {
  let resolveLinks;
  let notifyRequested;
  const requested = new Promise(resolve => { notifyRequested = resolve; });
  const app = fixture({}, [], () => {
    notifyRequested();
    return new Promise(resolve => { resolveLinks = resolve; });
  });
  let handedOff = false;
  const pageProps = app.publicPageProps().then(props => { handedOff = true; return props; });
  await requested;
  assert.equal(handedOff, false);
  resolveLinks(null);
  assert.equal((await pageProps).organizationSection, null);
});


test("public profile client props exclude private, conflicting and removed photo references from all like state", async () => {
  const publicUrl = '/api/media/owner/public.webp';
  const privateUrl = 'https://test.supabase.co/storage/v1/object/public/images/hidden-original.jpg';
  const conflictUrl = '/api/media/owner/conflict.webp';
  const removedUrl = '/api/media/owner/removed.webp';
  const images = [{url:publicUrl},{url:privateUrl,visibility:'private'},{url:conflictUrl},{url:conflictUrl,public:false}];
  const likes = [publicUrl, privateUrl, conflictUrl, removedUrl].map(image_url => ({image_url,liker_id:'viewer'}));
  for (const viewer of [null, 'viewer']) {
    const props = await fixture({profile_images:images}, [], async()=>null, {viewer,likes}).publicPageProps();
    const serialized = JSON.stringify(props);
    for (const secret of [privateUrl, conflictUrl, removedUrl]) assert.equal(serialized.includes(secret), false, secret);
    assert.deepEqual(props.profile.profile_images, [{url:publicUrl}]);
    assert.deepEqual(props.imageLikes, {[publicUrl]:1});
    assert.deepEqual(props.myImageLikes, viewer ? [publicUrl] : []);
  }
});

test("profile owners retain private current photos and like state while removed references stay excluded", async () => {
  const image = '/api/media/owner/private.webp';
  const props = await fixture({profile_images:[{url:image,public:false}]}, [], async()=>null, {
    viewer:'own-legacy-profile', likes:[{image_url:image,liker_id:'own-legacy-profile'},{image_url:'/removed.webp',liker_id:'other'}],
  }).publicPageProps();
  assert.equal(props.isOwner,true);
  assert.deepEqual(props.imageLikes,{[image]:1});
  assert.deepEqual(props.myImageLikes,[image]);
});

test("a public profile shows eligible personal listings in the collection exactly once", async () => {
  const items = [{ id: "item", listingId: "linked", mode: "rent" }, { id: "coat", listingId: null, mode: "display" }];
  const listings = [{ id: "linked", type: "prop", city: "Paris" }, { id: "other", type: "location", city: "Paris" }];
  const instance = fixture({}, [], undefined, { items, listings });
  const props = await instance.publicPageProps();
  assert.deepEqual(props.listings.map(entry => entry.id), ["other"]);
  assert.deepEqual(props.fundusSection.props.items, items);
  assert.equal(props.fundusSection.props.ownerId, instance.saved.user_id);
  assert.equal(props.fundusSection.props.viewerId, null);
  assert.equal(props.fundusSection.props.canInquire, true, "a guest can follow the sign-in link");
  assert.deepEqual(instance.queries.find(q => q.table === "publicFundus"), {
    table: "publicFundus", owner: instance.saved.user_id, viewer: null, filters: [],
  });
});

test("the collection respects ownership, empty inventory, blocked profiles and request-local messaging permissions", async () => {
  const owner = "own-legacy-profile";
  const viewer = "reader";
  const items = [{ id: "item", mode: "crew", listingId: null }];
  for (const options of [{}, { items, blockStatus: { youBlocked: true } }, { items, blockStatus: { theyBlocked: true } }, { inventoryFailure: true }]) {
    const instance = fixture({}, [], undefined, { viewer, ...options });
    assert.equal((await instance.publicPageProps()).fundusSection, null);
    assert.equal(instance.queries.some(q => q.table === "messaging_available_recipients"), false);
  }
  const setup = await fixture({}, [], undefined, { viewer: owner }).publicPageProps();
  assert.deepEqual(setup.fundusSection.props.items, []);
  assert.equal(setup.fundusSection.props.canInquire, false);
  const ownFailure = await fixture({}, [], undefined, { viewer: owner, inventoryFailure: true }).publicPageProps();
  assert.equal(ownFailure.fundusSection.props.items, null);
  const hidden = fixture({}, [], undefined, { viewer, items, hidden: true });
  await assert.rejects(hidden.publicPageProps(), /Unexpected missing fixture profile/);
  assert.equal(hidden.queries.some(q => q.table === "publicFundus"), false);

  for (const options of [{ canMessage: true }, { canMessage: false }, { messagingFailure: true }]) {
    const instance = fixture({}, [], undefined, { viewer, items, ...options });
    const props = await instance.publicPageProps();
    assert.equal(props.fundusSection.props.canInquire, !!options.canMessage);
    assert.equal(instance.queries.find(q => q.table === "publicFundus").viewer, viewer);
    assert.deepEqual(instance.queries.find(q => q.table === "messaging_available_recipients").params, {
      p_sender: viewer, p_recipients: [owner],
    });
  }
});

test("a costume collection keeps standalone lights off the profile without hiding locations or changing the marketplace",async()=>{
  const listings = [{id:'light', type:'prop', category:'licht-quellen',city:'Berlin'},
    {id:'location', type:'location',city:'Berlin'}];
  const coat = {id:'coat',kind:'costume',listingId:null,mode:'display'};
  const onlyCostume = await fixture({},[],undefined,{items:[coat],listings}).publicPageProps();
  assert.deepEqual(onlyCostume.listings.map(row=>row.id),['location']);
  assert.deepEqual(onlyCostume.fundusSection.props.items,[coat]);
  const original = await fixture({},[],undefined,{items:[],listings}).publicPageProps();
  assert.deepEqual(original.listings.map(row=>row.id),['light','location']);
});
