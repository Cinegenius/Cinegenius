import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";
import { crewDirectoryFacets } from "./crew-directory-facets.ts";
import { occupationCatalogue } from "./primary-occupation.ts";
import { projectProfilePrivacy, profileAccess } from "./profile-privacy.ts";
import { MARKETPLACE_PROVIDER_FILTER } from "./profile-provider-filters.ts";
import { intlClientFor } from "./i18n-test-fixture.mjs";

const role = (id, index = 0) => occupationCatalogue.filter(option => option.departmentId === id)[index].roleId;
const camera = role("kamera"), assistant = role("kamera", 1), light = role("licht"), sound = role("ton");
const berlin = { place_country_code: "DE", place_city_id: "geonames:2950159", place_city_name: "Berlin", place_region_id: "DE:BE", lat: 52.52, lng: 13.40 };
const hongKong = { place_country_code: "HK", place_city_id: "geonames:1819729", place_city_name: "Hong Kong", place_region_id: "HK:01", lat: 22.28, lng: 114.16 };
const member = (id, occupationIds, extra = {}) => ({
  id, name: id, positions: [], role: "", occupationIds, location: "", skills: [], profile_type: "camera",
  available: false, languages: ["Deutsch"], rating: 0, reviews: 0, ...berlin, ...extra,
});
const filters = {
  departments: [], roles: new Set(), provider: null, available: false, vendor: false,
  place: { country: "", city: "", region: "" }, radius: null, cityText: "",
  language: "", profileType: "", hair: "", eyes: "", body: "", travel: "", ageMin: "", ageMax: "",
};
const facets = (rows, patch = {}) => crewDirectoryFacets(rows, {...filters, ...patch, place: {...filters.place, ...patch.place}});
const deptIds = result => result.departments.map(dept => dept.id);
const roles = result => result.occupations.map(entry => entry.roleId);
const ids = rows => rows.map(row => row.id);
const hk = member("HK", [camera, assistant], {...hongKong, languages:["English"], hair_color:"brown", travel:"regional"});

test("one Hong Kong profile offers only its own departments, roles, language and traits even beyond the first 96 profiles", () => {
  const rows = [...Array.from({length: 101}, (_, i) => member(String(i), [sound, light], {
    available: true, isVendor: true, profile_type: "lighting", hair_color:"grey", travel:"worldwide",
  })), hk];
  const result = facets(rows, {place:{country:"HK"}});
  assert.deepEqual(ids(result.matching), ["HK"]);
  assert.deepEqual(deptIds(result), ["kamera"]);
  assert.deepEqual(roles(result), [camera, assistant]);
  assert.deepEqual(result.languages, ["en"]);
  assert.deepEqual(result.profileTypes, ["camera"]);
  assert.deepEqual(result.hair, ["brown"]);
  assert.deepEqual(result.travel, ["regional"]);
  assert.equal(result.available, false);
  assert.equal(result.vendor, false);
  assert.equal(result.places.length, 102);
});

test("all place constraints use the same public base, including radius, text, region and hidden locations", () => {
  const secondary = member("secondary", [light], {additional_locations:[hongKong]});
  const hidden = projectProfilePrivacy(member("hidden", [sound], hongKong), profileAccess({location_visibility:"hidden"}, "hidden", null));
  const rows = [hk, secondary, {...hidden, location:""}, member("Berlin", [sound])];
  for (const patch of [
    {place:{city:hongKong.place_city_id}}, {place:{region:"HK:01"}}, {cityText:"Hong Kong"},
    {place:{country:"DE"}, radius:{city:hongKong.place_city_id,km:10,lat:22.28,lng:114.16}},
  ]) {
    const result = facets(rows, patch);
    assert.deepEqual(ids(result.matching), ["HK", "secondary"]);
    assert.deepEqual(deptIds(result), ["kamera", "licht"]);
    assert.deepEqual(roles(result), [camera, assistant, light]);
  }
  assert.deepEqual(deptIds(facets(rows, {place:{country:"HK",city:berlin.place_city_id}})), []);
});

test("multi selections stay additive within each facet, including secondary occupations, and narrow other facets", () => {
  const rows = [member("A", [camera, light]), member("B", [assistant]), member("C", [sound]), member("D", [light])];
  const cameraOnly = facets(rows, {departments:["kamera"]});
  assert.deepEqual(deptIds(cameraOnly), ["kamera", "licht", "ton"]);
  assert.deepEqual(roles(cameraOnly), [camera, assistant]);
  assert.deepEqual(ids(cameraOnly.places), ["A", "B"]);
  const mixed = facets(rows, {departments:["kamera","licht"], roles:new Set([camera,light])});
  assert.deepEqual(ids(mixed.matching), ["A", "D"]);
  assert.deepEqual(roles(mixed), [camera, assistant, light]);
  assert.deepEqual(deptIds(mixed), ["kamera", "licht"]);
  assert.deepEqual(ids(facets(rows, {departments:["kamera","licht"]}).matching), ["A","B","D"]);
});

test("zero-hit choices stay visible and alternative choices can restore results", () => {
  const result = facets([hk], {departments:["licht"], place:{country:"HK"}});
  assert.deepEqual(result.matching, []);
  assert.deepEqual(deptIds(result), ["kamera", "licht"]);
  assert.deepEqual(roles(result), []);
  const empty = facets([], {
    departments:["licht"], roles:new Set([light]), language:"en", profileType:"lighting", hair:"red",
    eyes:"blue", body:"athletic", travel:"national", ageMax:"44", available:true, vendor:true,
  });
  assert.deepEqual(deptIds(empty), ["licht"]);
  assert.deepEqual(roles(empty), [light]);
  assert.deepEqual(empty.languages, ["en"]);
  assert.deepEqual(empty.profileTypes, ["lighting"]);
  assert.deepEqual([empty.hair,empty.eyes,empty.body,empty.travel], [["red"],["blue"],["athletic"],["national"]]);
  assert.ok(empty.age && empty.available && empty.vendor);
});

test("casting, availability, provider, age overlap and language restrictions affect the same rows as the department menu", () => {
  const first = member("first", [camera], {profile_types:["camera","actor"], available:true, isVendor:true,
    languages:["English"], hair_color:"red", eye_color:"blue", body_type:"athletic", travel:"national",
    playing_age_min:35, playing_age_max:45});
  const other = member("other", [light], {playing_age_min:19, playing_age_max:29, profile_type:"lighting"});
  for (const patch of [{profileType:"actor"}, {available:true}, {vendor:true}, {language:"en"}, {hair:"red"},
    {eyes:"blue"}, {body:"athletic"}, {travel:"national"}, {ageMin:"45"}]) {
    const result = facets([first, other], patch);
    assert.deepEqual(ids(result.matching), ["first"]);
    assert.deepEqual(roles(result), [camera]);
    assert.ok(!deptIds(result).includes("licht"));
  }
  assert.deepEqual(roles(facets([first, other], {ageMax:"29"})), [light]);
  const provider = member("equipment", [], {profile_type:"equipment"});
  const result = facets([first, provider], {provider:MARKETPLACE_PROVIDER_FILTER});
  assert.deepEqual(ids(result.matching), ["equipment"]);
  assert.ok(result.marketplace && result.crew && !result.locations);
  assert.deepEqual(roles(result), []);
  assert.equal(facets([hk, provider], {place:{country:"HK"}}).marketplace, false);
});

test("learning and talent profiles add departments but never invented roles or inferred job titles", () => {
  const result = facets([
    member("learner", [], {careerStage:"training", careerDepartments:["licht"]}),
    member("talent", [], {profile_type:"actor"}),
    member("legacy", ["unknown"], {positions:["Kamera"]}),
  ]);
  assert.deepEqual(deptIds(result), ["licht", "cast"]);
  assert.deepEqual(roles(result), []);
  assert.equal(result.age, false);
});

// Inspect the actual props sent from the page into the shared controls.
const require = createRequire(import.meta.url);
const source = ts.transpileModule(readFileSync(new URL("../app/creators/CreatorsContent.tsx", import.meta.url),"utf8"), {
  compilerOptions:{module:ts.ModuleKind.CommonJS, target:ts.ScriptTarget.ES2022, jsx:ts.JsxEmit.ReactJSX, esModuleInterop:true},
}).outputText;
async function controlsFor(rows, initialFilters) {
  let controls, roleOptions;
  const empty = () => null;
  const mocks = {
    "next-intl":intlClientFor("de"), "next/link":empty,
    "@/components/MobileBrowseControls": {
      __esModule:true, default:props => { controls = props; return props.children; },
      MobileFilterField:empty, MobileFilterSelect:empty, BrowseRoleFilter:props => { roleOptions = props.options; return null; },
    },
    "@/components/app/NativeDirectorySelection": {__esModule:true,default:empty,useNativeDirectorySelection:()=>({})},
    "@/lib/use-view-url":{useViewUrl(){}},
    "@/lib/use-native-app-appearance":{useNativeAppAppearance:()=>false},
    "@/lib/use-native-simple-app":{useNativeFilmjournal:()=>false},
    "@/lib/use-discovery-place-labels":{useDiscoveryPlaceLabels:()=>((_kind,_id,label)=>label)},
    "@/lib/use-creator-mix-epoch":{useCreatorMixEpoch:()=>1},
    "@/lib/use-directory-map":{useDirectoryMap:(_scope,_key,items)=>({rows:items.slice(0,1),bounds:null})},
    "@/lib/use-view-state":{useViewState:(_key,value)=>React.useState(value)},
    "@/lib/profile-update-events":{subscribeToProfileUpdated:()=>()=>{}},
  };
  for (const [,path] of source.matchAll(/require\("([^"]+)"\)/g)) {
    if (Object.hasOwn(mocks,path)) continue;
    if (path.startsWith("@/lib/")) mocks[path] = await import(new URL("./" + path.slice(6) + ".ts", import.meta.url));
    if (path.startsWith("@/components/")) mocks[path] = path.endsWith(".css") ? {} : empty;
  }
  const mod = {exports:{}};
  new Function("require","module","exports",source)(id => mocks[id] ?? require(id),mod,mod.exports);
  renderToStaticMarkup(React.createElement(mod.exports.default, {
    serverCreators:rows, initialFilters:{query:"", city:"", sort:"alphabetical", ...initialFilters}, initialMixEpoch:1,
  }));
  return {controls, roleOptions};
}

test("the actual Crew page applies free text to web, native and country choices before clipping the map results", async () => {
  const rows = [hk, member("A", [light], {skills:["Stunt rigging"]}), member("B", [sound], {skills:["Stunt rigging"]})];
  const {controls,roleOptions} = await controlsFor(rows, {query:"stunt rigging"});
  assert.equal(controls.resultCount, 2);
  assert.deepEqual(controls.categories.map(c=>c.value), ["licht", "ton"]);
  assert.deepEqual(controls.nativeCategory.options.map(c=>c.value), ["licht", "ton"]);
  assert.deepEqual(roleOptions.map(c=>c.value), [light, sound]);
  assert.deepEqual(controls.primaryFilters(null).props.availableCountryCodes, ["DE"]);
  assert.deepEqual(ids(controls.placeFilters.props.rows), ["A","B"]);
  assert.deepEqual(ids(controls.nativePlaceFilters.props.rows), ["A","B"]);
  const blocked = await controlsFor(rows, {country:"HK",department:"licht",role:light});
  assert.equal(blocked.controls.resultCount, 0);
  assert.ok(blocked.controls.chips.some(c=>c.id==="category:licht" && typeof c.onRemove==="function"));
  assert.ok(blocked.controls.chips.some(c=>c.id==="role-"+light && typeof c.onRemove==="function"));
  assert.deepEqual(blocked.roleOptions.map(c=>c.value), [light]);
});
