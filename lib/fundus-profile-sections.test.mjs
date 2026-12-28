import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";
import { intlClientFor } from "./i18n-test-fixture.mjs";
import * as fundus from "./fundus.ts";
import * as offer from "./marketplace-offer.ts";
import * as sections from "../components/fundus/FundusSections.ts";

const require = createRequire(import.meta.url);
const source = readFileSync(new URL("../components/fundus/PersonalCatalog.tsx", import.meta.url), "utf8");
const code = ts.transpileModule(source + "\nexport { catalogView, sectionHash, Inventory, initial };", {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
}).outputText;
const mocks = {
  "@/components/OfferDetail.module.css": { fundus: "fundus" },
  "next/dynamic": () => () => null, "next/link": "a", "next/navigation": { useRouter: () => ({}) },
  "next-intl": intlClientFor("de"), "@clerk/nextjs": { useUser: () => ({ isLoaded: true, user: null }) },
  "@/lib/fundus": fundus, "./FundusSections": sections, "@/lib/marketplace-offer": offer,
  "@/components/ListingImage": () => null, "@/lib/auth-redirect": {}, "@/lib/listing-routes": {},
  "@/lib/use-view-state": { useViewState: () => [stale] },
};
const loaded = { exports: {} };
new Function("require", "module", "exports", code)(name => mocks[name] ?? require(name), loaded, loaded.exports);
const { default: Catalog, catalogView, sectionHash, Inventory, initial } = loaded.exports;
const stale = { ...initial, kind: "equipment", q: "Panel", category: "licht-quellen", collection: "Licht",
  specs: { manufacturer: "Luma", power: "300 W", size: "56" } };
const coat = { id: "0027d14f-3dea-4810-8250-0a6cc30038aa", title: "Wollmantel", kind: "costume",
  category: "kostuem-kleidung", images: [], specs: { size: "40", color: "Rot" }, mode: "display" };
const stock = [coat,
  { ...coat, id: "lamp", title: "Flächenlicht", kind: "equipment", category: "licht-quellen", specs: { power: "300 W" } },
  { ...coat, id: "case", title: "Reisekoffer", kind: "props", category: "requisiten-hand", specs: { quantity: "3" } },
];
const render = (items, hash, filters) => renderToStaticMarkup(React.createElement(Inventory, {
  items, view: catalogView(items, hash), filters, update: () => {}, open: () => {},
}));

test("a costume-only profile never inherits an equipment heading, filters or icons from history", () => {
  const preview = renderToStaticMarkup(React.createElement(Catalog, {
    items: [coat], ownerId: "owner", slug: "lena", viewerId: null, canInquire: false,
  }));
  assert.match(preview, /aria-label="Kostümfundus"/);
  assert.match(preview, /lucide-shirt/);
  for (const html of [preview, render([coat], "#fundus", stale), render([coat], "#fundus-costume", { ...stale, kind: "costume", q: "" })]) {
    assert.match(html, /Wollmantel/);
    assert.doesNotMatch(html, /lucide-camera|lucide-box|Flächenlicht|Hersteller|Leistung|300 W|Panel|Requisitenfundus/);
  }
  assert.match(render([coat], "#fundus", stale), /Größe/);
});

test("each populated section can be shared, while item links and the full catalogue keep distinct targets", () => {
  for (const item of stock) {
    const hash = sectionHash(item.kind);
    assert.equal(hash, "#fundus-" + item.kind);
    const view = catalogView(stock, hash);
    assert.equal(view.kind, item.kind);
    assert.equal(view.expanded, true);
    assert.equal(view.active, undefined);
    const html = render(stock, hash, initial);
    for (const other of stock) assert.equal(html.includes(other.title), other.id === item.id);
  }
  assert.equal(catalogView(stock, "#fundus").kind, "");
  assert.equal(catalogView(stock, "#fundus-" + coat.id).active, coat);
  assert.equal(catalogView([coat], "#fundus-equipment").kind, "costume");
  assert.equal(catalogView([], "#fundus-equipment").kind, "");
});

test("public Fundus search applies all other fields before offering a value, including later items", () => {
  const items = [
    ...Array.from({length: 25}, (_, i) => ({...coat, id: "coat" + i, collection: "Winter"})),
    {...coat, id: "red", title: "Wollmantel 42", collection: "Sommer", specs: {size: "42", color: "Rot"}},
    {...coat, id: "blue", title: "Blaue Jacke", collection: "Sommer", specs: {size: "44", color: "Blau"}},
  ];
  const choices = (q, specs) => render(items, "#fundus-costume", {...initial, kind: "costume", q, specs})
    .match(/<select[^>]*>[\s\S]*?<\/select>/g)?.join("") || "";
  const red = choices("", {color: "Rot"});
  assert.match(red, />42<\/option>/);
  assert.doesNotMatch(red, />44<\/option>/);
  assert.match(red, />Blau<\/option>/);
  assert.doesNotMatch(choices("Wollmantel", {color: "Rot"}), />Blau<\/option>/);
  const empty = choices("Wollmantel", {color: "Blau", size: "42"});
  assert.match(empty, /selected="">Blau<\/option>/);
  assert.match(empty, /selected="">42<\/option>/);
  assert.match(empty, />Rot<\/option>/);
  assert.doesNotMatch(empty, />44<\/option>/);
});
