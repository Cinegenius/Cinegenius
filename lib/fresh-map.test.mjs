import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { validateStyleMin } from "@maplibre/maplibre-gl-style-spec";
import { cinegeniusMapStyle, isFramesMap, mapLabelExpression } from "./map-style.ts";
import { homeMapLabel } from "./home-map-label.ts";

for (const file of readdirSync(new URL("../messages/", import.meta.url)).filter(file => file.endsWith(".json"))) {
  const locale = file.slice(0, -5);
  test(`${locale}: dark web map keeps original data, layers and label order`, () => {
    const web = cinegeniusMapStyle(locale, true), original = cinegeniusMapStyle(locale);
    assert.deepEqual(validateStyleMin(web), []);
    assert.deepEqual(web.sources, original.sources);
    assert.deepEqual(web.layers.map(({ id }) => id), original.layers.map(({ id }) => id));
    for (const layer of web.layers.filter(layer => layer.type === "symbol")) {
      assert.deepEqual(layer.layout["text-field"], mapLabelExpression(locale));
    }
    assert.equal(web.layers[0].paint["background-color"], "#343738");
    assert.equal(original.layers[0].paint["background-color"], "#cdd0bd");
    assert.equal(web.layers.find(layer => layer.id === "water").paint["fill-color"], "#192326");
  });
}

test("the native appearance never selects the web palette", () => {
  const previous = globalThis.document;
  try {
    globalThis.document = { documentElement: { getAttribute: name => name === "data-cg-native-community-appearance" ? "app" : null } };
    assert.equal(isFramesMap(), false);
    for (const attribute of ["data-cg-native-work-team-container", "data-cg-native-work-browser-container"]) {
      globalThis.document.documentElement.getAttribute = name => name === attribute ? "v1" : null;
      assert.equal(isFramesMap(), false);
    }
    globalThis.document.documentElement.getAttribute = () => null;
    assert.equal(isFramesMap(), true);
  } finally {
    if (previous === undefined) delete globalThis.document;
    else globalThis.document = previous;
  }
});

test("selection labels use only unique nearby town names from loaded public basemap tiles", () => {
  const point = (name, lng = 11.576) => ({
    geometry: { type: "Point", coordinates: [lng, 48.137] },
    properties: { "name:en": name, "name:latin": "München" },
  });
  const features = [point("Munich"), point("Munich"), point("Faraway", 12.2)];
  const map = { querySourceFeatures(source, opts) {
    assert.equal(source, "openmaptiles");
    assert.equal(opts.sourceLayer, "place");
    assert.deepEqual(opts.filter, ["in", "class", "city", "town", "village"]);
    return features;
  }};
  assert.equal(homeMapLabel(map, 48.137, 11.576, "en-GB"), "Munich");
  assert.equal(homeMapLabel(map, 48.137, 11.576, "de"), "München");
  assert.equal(homeMapLabel(map, 49.2, 11.576, "de"), "");
  features.push(point("Ambiguous"));
  assert.equal(homeMapLabel(map, 48.137, 11.576, "en"), "");
  assert.equal(homeMapLabel(null, 48.137, 11.576, "de"), "");
});
