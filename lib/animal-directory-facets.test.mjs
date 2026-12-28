import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";
import { intlClientFor } from "./i18n-test-fixture.mjs";
import * as animalTaxonomy from "./animal-taxonomy.ts";
import * as places from "./places/core.ts";
import * as geography from "./browse-geography.ts";

const require = createRequire(import.meta.url);
const code = ts.transpileModule(readFileSync(new URL("../app/tiere/TiereContent.tsx", import.meta.url), "utf8"), {
  compilerOptions: { module:ts.ModuleKind.CommonJS, target:ts.ScriptTarget.ES2022, jsx:ts.JsxEmit.ReactJSX, esModuleInterop:true },
}).outputText;
const place = {country:"DE", region:"", city:""};
const dog = {id:"dog", title:"Dog trainer", category:"Filmhund", trainingLevel:"Erfahren", delivery:false, place_country_code:"DE"};
const cat = {id:"cat", title:"Studio cat", category:"Katzen", trainingLevel:"Kinoprofi", delivery:true, place_country_code:"DE"};
const horse = {id:"horse", title:"Studio horse", category:"Pony", trainingLevel:"Ungeübt", delivery:true, place_country_code:"AT"};

function browse(rows, filters) {
  let controls, training, placeRows;
  const empty = () => null;
  const mocks = {
    "next-intl":intlClientFor("de"), "next/link":empty, "@clerk/nextjs":{useAuth:()=>({isSignedIn:false})},
    "@/components/BrowseGeography":empty, "@/components/ListingImage":empty,
    "@/lib/animal-taxonomy":animalTaxonomy, "@/lib/places/core":places, "@/lib/browse-geography":geography,
    "@/lib/use-browse-geography":{useBrowseGeography:()=>({preferred:null})},
    "@/lib/use-view-state":{useViewState:(key,value)=>React.useState(filters[key.slice("animals.".length)] ?? value)},
    "@/components/MobileBrowseControls":{
      __esModule:true, default:props=>{controls=props;return props.children;},
      MobileFilterField:props=>props.children, MobileFilterSelect:props=>{training=props.options;return null;},
    },
    "@/components/PlaceFilters":{__esModule:true, EMPTY_PLACE_FILTERS:{country:"",region:"",city:""}, default:props=>{placeRows=props.rows;return null;}},
  };
  const mod = {exports:{}};
  new Function("require","module","exports",code)(id=>mocks[id] ?? require(id),mod,mod.exports);
  const html = renderToStaticMarkup(React.createElement(mod.exports.default, {serverListings:rows}));
  return {
    count:controls.resultCount, species:controls.categories.map(item=>item.value), training:training.map(item=>item.value),
    places:placeRows.map(row=>row.id), delivery:html.includes('type="checkbox"'), chips:controls.chips,
  };
}

test("animal filters share the full searched inventory including aliases and entries beyond the first page", () => {
  const rows = [...Array.from({length:27}, (_,i)=>({...dog,id:String(i)})),cat,horse];
  const all = browse(rows,{place,species:["dogs","cats"]});
  assert.equal(all.count,28);
  assert.deepEqual(all.species,["dogs","cats"]);
  assert.deepEqual(all.training,["Erfahren","Kinoprofi"]);
  assert.equal(all.delivery,true);
  const searched = browse(rows,{place,search:"studio"});
  assert.deepEqual(searched.places,["cat","horse"]);
  assert.deepEqual(searched.species,["cats"]);
  assert.deepEqual(searched.training,["Kinoprofi"]);
});

test("each animal field retains alternatives while the other filters constrain it", () => {
  const result = browse([dog,cat,horse], {place,species:"Hunde"});
  assert.equal(result.count,1);
  assert.deepEqual(result.species,["dogs","cats"]);
  assert.deepEqual(result.training,["Erfahren"]);
  assert.deepEqual(result.places,["dog"]);
  assert.equal(result.delivery,false);
  const deliveryOnly = browse([dog,cat,horse], {delivery:true,training:"Kinoprofi"});
  assert.deepEqual(deliveryOnly.species,["cats"]);
  assert.deepEqual(deliveryOnly.training,["Kinoprofi","Ungeübt"]);
  assert.deepEqual(deliveryOnly.places,["cat"]);
});

test("stale animal selections remain removable when nothing matches", () => {
  const result = browse([], {place,species:["cats","dogs"],training:"Erfahren",delivery:true});
  assert.equal(result.count,0);
  assert.deepEqual(result.species,["cats","dogs"]);
  assert.deepEqual(result.training,["Erfahren"]);
  assert.equal(result.delivery,true);
  assert.equal(result.chips.length,5);
  assert.ok(result.chips.every(chip=>typeof chip.onRemove==="function"));
});
