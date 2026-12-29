import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { getPhotoBandFillerCount, selectHomeDiscoveryPhotos, orderPhotosByAuthor, repeatForSeamlessLoop, shouldAnimatePhotoBand } from "./home-discovery.ts";

test("desktop discovery uses five equal compact columns", () => {
  const css = readFileSync(new URL("../components/HomeDiscovery.module.css", import.meta.url), "utf8");
  assert.match(css, /\.links\s*\{[^}]*display:\s*grid;[^}]*grid-template-columns:\s*repeat\(5,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(css, /min-height:\s*clamp\(84px,\s*8\.25vw,\s*132px\)/);
});

test("phone discovery keeps three equal columns and allows long labels to grow the row", () => {
  const css = readFileSync(new URL("../components/HomeDiscovery.module.css", import.meta.url), "utf8");
  const mobile = css.split(/@media\s*\(max-width:\s*760px\)/)[1];
  assert.match(mobile, /\.links\s*\{[^}]*grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\)/);
  const tile = mobile.match(/\.link\s*\{([^}]*)\}/)[1];
  assert.match(mobile, /\.wideOnly\s*\{[^}]*display:\s*none/);
  assert.doesNotMatch(tile, /(?:^|\s)(?:max-)?height:/);
  assert.match(css, /\.link span\s*\{[^}]*overflow-wrap:\s*anywhere/);
  const [, min, vw, max] = tile.match(/min-height:\s*clamp\(([\d.]+)px,\s*([\d.]+)vw,\s*([\d.]+)px\)/);
  const height = width => Math.max(Number(min), Math.min(width * Number(vw) / 100, Number(max)));
  assert.ok(height(320) >= 44 && height(390) >= 65 && height(390) <= 80 && height(760) <= 90);
});

test("home discovery avoids consecutive photos by the same author when another creator is available", () => {
  const photos = [
    { profileId: "a", imageUrl: "a1" },
    { profileId: "a", imageUrl: "a2" },
    { profileId: "b", imageUrl: "b1" },
    { profileId: "c", imageUrl: "c1" },
  ];
  const ordered = orderPhotosByAuthor(photos);
  assert.deepEqual(ordered.map((photo) => photo.imageUrl), ["a1", "b1", "c1", "a2"]);
});

test("home discovery keeps all photos and stays stable when consecutive authors cannot be avoided", () => {
  const photos = [
    { profileId: "a", imageUrl: "a1" },
    { profileId: "a", imageUrl: "a2" },
  ];
  assert.deepEqual(orderPhotosByAuthor(photos), photos);
});

test("seamless loop repeats the original photo sequence exactly once without changing order", () => {
  const photos = [
    { profileId: "a", imageUrl: "a1" },
    { profileId: "b", imageUrl: "b1" },
    { profileId: "c", imageUrl: "c1" },
  ];
  const loop = repeatForSeamlessLoop(photos);
  assert.deepEqual(loop, [...photos, ...photos]);
  assert.equal(loop.length, photos.length * 2);
  assert.equal(loop[0], loop[photos.length]);
});

test("a single available photo has a matching decorative copy for a seamless loop", () => {
  const onlyPhoto = [{ profileId: "a", imageUrl: "a1" }];
  assert.deepEqual(repeatForSeamlessLoop(onlyPhoto), [...onlyPhoto, ...onlyPhoto]);
});

test("photo band adds whole image passes to fill wide viewports without gaps", () => {
  assert.equal(getPhotoBandFillerCount(1194, 240, 3), 3);
  assert.equal(getPhotoBandFillerCount(390, 165, 2), 2);
  assert.equal(getPhotoBandFillerCount(320, 165, 3), 0);
});

test("photo band fills common phone, tablet and desktop widths while preserving loop order", () => {
  const viewports = [
    [320, 165], [375, 165], [390, 165], [430, 165],
    [768, 200], [820, 200], [1024, 240], [1194, 240], [1366, 250],
  ];
  for (const [viewportWidth, cardWidth] of viewports) {
    for (const photosPerPass of [2, 3]) {
      const fillerCount = getPhotoBandFillerCount(viewportWidth, cardWidth, photosPerPass);
      const totalCards = photosPerPass + fillerCount;
      assert.equal(totalCards % photosPerPass, 0, `whole photo sequence at ${viewportWidth}px`);
      assert.ok(totalCards * cardWidth >= viewportWidth, `filled row at ${viewportWidth}px`);
    }
  }
});

test("photo band filler calculation safely ignores missing or invalid measurements", () => {
  assert.equal(getPhotoBandFillerCount(0, 240, 3), 0);
  assert.equal(getPhotoBandFillerCount(1194, 0, 3), 0);
  assert.equal(getPhotoBandFillerCount(1194, 240, 0), 0);
});

test("photo band stays static with fewer than two photos or reduced-motion preference", () => {
  assert.equal(shouldAnimatePhotoBand(0, false), false);
  assert.equal(shouldAnimatePhotoBand(1, false), false);
  assert.equal(shouldAnimatePhotoBand(6, true), false);
  assert.equal(shouldAnimatePhotoBand(2, false), true);
});


test("homepage uses up to 24 distinct images rather than repeating three per row", () => {
  const photos = Array.from({length: 30}, (_, i) => ({profileId: `member-${i}`, imageUrl: `photo-${i}`}));
  const selected = selectHomeDiscoveryPhotos([...photos.slice(0, 1), ...photos]);
  assert.equal(selected.length, 24);
  assert.equal(new Set(selected.map(photo => photo.imageUrl)).size, 24);
  for (const row of [0, 1]) {
    assert.equal(selected.filter((_, index) => index % 2 === row).length, 12);
  }
  assert.deepEqual(selectHomeDiscoveryPhotos(photos), selected);
});

test("contributors with many uploads cannot occupy the initial selection before other authors", () => {
  const photos = ['a','b','c','d'].flatMap(profileId => Array.from({length:12},(_,i)=>({profileId,imageUrl:`${profileId}-${i}`})));
  const selected = selectHomeDiscoveryPhotos(photos);
  assert.deepEqual(selected.slice(0,4).map(p=>p.profileId),['a','b','c','d']);
  for (const id of ['a','b','c','d']) assert.equal(selected.filter(p=>p.profileId===id).length,6);
  assert.deepEqual(selectHomeDiscoveryPhotos([]),[]);
});
