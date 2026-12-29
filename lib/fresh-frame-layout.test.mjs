import test from "node:test";
import assert from "node:assert/strict";
import { FRESH_FRAME_GAP, FRESH_FRAME_MIN_WIDTH, nextFrameOffset, selectPortraitFrames } from "./fresh-frame-layout.ts";

const photo = poster => ({ poster, photo: `/photo/${poster}`, title: poster });
const portrait = { width: 200, height: 300 };
const ids = frames => frames.map(frame => frame.poster);

test("portrait groups keep one, two or three photographs according to the measured space", () => {
  const works = [photo("a"), photo("b"), photo("c"), photo("d")];
  const dimensions = Object.fromEntries(works.map(frame => [frame.poster, portrait]));
  for (const [width, expected] of [
    [320, ["a"]],
    [500, ["a", "b"]],
    [700, ["a", "b", "c"]],
    [2000, ["a", "b", "c"]],
  ]) {
    assert.deepEqual(ids(selectPortraitFrames(works, works[0], dimensions, { width, height: 300 })), expected);
  }
});

test("the active photo stays alone until its own portrait dimensions and the screen are valid", () => {
  const works = [photo("a"), photo("b")];
  const invalidDimensions = [
    undefined,
    { width: 0, height: 300 },
    { width: 200, height: 0 },
    { width: -1, height: 300 },
    { width: 200, height: -1 },
    { width: NaN, height: 300 },
    { width: 200, height: NaN },
    { width: Infinity, height: 300 },
    { width: 200, height: Infinity },
    { width: 300, height: 300 },
    { width: 400, height: 300 },
  ];
  for (const measurement of invalidDimensions) {
    const dimensions = { b: portrait, ...(measurement ? { a: measurement } : {}) };
    assert.deepEqual(selectPortraitFrames(works, works[0], dimensions, { width: 1000, height: 300 }), [works[0]]);
  }
});

test("invalid or unmeasured screens never add a second image", () => {
  const works = [photo("a"), photo("b")];
  const dimensions = { a: portrait, b: portrait };
  for (const screen of [
    { width: 0, height: 300 },
    { width: 1000, height: 0 },
    { width: -1, height: 300 },
    { width: 1000, height: -1 },
    { width: NaN, height: 300 },
    { width: 1000, height: NaN },
    { width: Infinity, height: 300 },
    { width: 1000, height: Infinity },
  ]) {
    assert.deepEqual(selectPortraitFrames(works, works[0], dimensions, screen), [works[0]]);
  }
});

test("video posters stay single and never join a group of photographs", () => {
  const first = photo("a");
  const clip = { poster: "clip", title: "Reel" };
  const last = photo("b");
  const works = [first, clip, last];
  const dimensions = { a: portrait, clip: portrait, b: portrait };
  const screen = { width: 1000, height: 300 };
  assert.deepEqual(selectPortraitFrames(works, clip, dimensions, screen), [clip]);
  assert.deepEqual(ids(selectPortraitFrames(works, first, dimensions, screen)), ["a", "b"]);
});

test("unknown, landscape, square and invalid candidates are skipped without hiding later portraits", () => {
  const works = ["a", "unknown", "landscape", "square", "zero", "negative", "nan", "infinite", "b", "c"].map(photo);
  const dimensions = {
    a: portrait,
    landscape: { width: 400, height: 300 },
    square: { width: 300, height: 300 },
    zero: { width: 0, height: 300 },
    negative: { width: -20, height: 300 },
    nan: { width: 200, height: NaN },
    infinite: { width: 200, height: Infinity },
    b: portrait,
    c: portrait,
  };
  assert.deepEqual(ids(selectPortraitFrames(works, works[0], dimensions, { width: 1000, height: 300 })), ["a", "b", "c"]);
});

test("selection follows the existing order after the active image and wraps once", () => {
  const works = [photo("a"), photo("b"), photo("c"), photo("d")];
  const dimensions = Object.fromEntries(works.map(frame => [frame.poster, portrait]));
  const selected = selectPortraitFrames(works, works[2], dimensions, { width: 1000, height: 300 });
  assert.deepEqual(ids(selected), ["c", "d", "a"]);
  assert.equal(selected[0], works[2]);
  assert.equal(selected[1], works[3]);
  assert.equal(selected[2], works[0]);
});

test("a candidate that is too wide does not prevent a later narrower portrait from fitting", () => {
  const works = [photo("a"), photo("wide-portrait"), photo("narrow-portrait")];
  const dimensions = {
    a: { width: 200, height: 400 },
    "wide-portrait": { width: 380, height: 400 },
    "narrow-portrait": { width: 200, height: 400 },
  };
  assert.deepEqual(ids(selectPortraitFrames(works, works[0], dimensions, { width: 420, height: 400 })), ["a", "narrow-portrait"]);
});

test("a second image fits at the exact sum of natural widths and the shared gap", () => {
  assert.equal(FRESH_FRAME_GAP, 8);
  const works = [photo("a"), photo("b")];
  const dimensions = { a: portrait, b: portrait };
  const exactWidth = 400 + FRESH_FRAME_GAP;
  assert.deepEqual(ids(selectPortraitFrames(works, works[0], dimensions, { width: exactWidth, height: 300 })), ["a", "b"]);
  assert.deepEqual(ids(selectPortraitFrames(works, works[0], dimensions, { width: exactWidth - 0.01, height: 300 })), ["a"]);
});

test("very narrow portraits reserve the minimum readable width and every gap", () => {
  assert.equal(FRESH_FRAME_MIN_WIDTH, 128);
  const works = [photo("a"), photo("b"), photo("c")];
  const dimensions = Object.fromEntries(works.map(frame => [frame.poster, { width: 10, height: 300 }]));
  const twoWidth = FRESH_FRAME_MIN_WIDTH * 2 + FRESH_FRAME_GAP;
  const threeWidth = FRESH_FRAME_MIN_WIDTH * 3 + FRESH_FRAME_GAP * 2;
  for (const [width, expected] of [
    [twoWidth - 0.01, ["a"]],
    [twoWidth, ["a", "b"]],
    [threeWidth - 0.01, ["a", "b"]],
    [threeWidth, ["a", "b", "c"]],
  ]) {
    assert.deepEqual(ids(selectPortraitFrames(works, works[0], dimensions, { width, height: 300 })), expected);
  }
});

test("duplicate posters never occupy multiple places", () => {
  const works = [photo("a"), photo("a"), photo("b"), photo("b"), photo("c")];
  const dimensions = { a: portrait, b: portrait, c: portrait };
  assert.deepEqual(ids(selectPortraitFrames(works, works[0], dimensions, { width: 2000, height: 300 })), ["a", "b", "c"]);
});

test("selection remains deterministic and preserves frozen source data and object identities", () => {
  const works = Object.freeze([photo("a"), photo("b"), photo("c")].map(Object.freeze));
  const dimensions = Object.freeze(Object.fromEntries(works.map(frame => [frame.poster, Object.freeze({ ...portrait })])));
  const screen = Object.freeze({ width: 1000, height: 300 });
  const before = JSON.stringify({ works, dimensions, screen });
  const first = selectPortraitFrames(works, works[1], dimensions, screen);
  const second = selectPortraitFrames(works, works[1], dimensions, screen);
  assert.deepEqual(first, second);
  assert.deepEqual(ids(first), ["b", "c", "a"]);
  assert.ok(first.every(frame => works.includes(frame)));
  assert.equal(JSON.stringify({ works, dimensions, screen }), before);
});

test("mixed frame widths advance to each real edge and the partial end before wrapping", () => {
  const starts = [0, 270.25, 360.5, 445, 711.25];
  const max = 402;
  assert.deepEqual([0, 270, 360.5, max].map(x => nextFrameOffset(starts, x, max, 1)), [270.25, 360.5, max, 0]);
  assert.deepEqual([max, 361, 270.25, 0].map(x => nextFrameOffset(starts, x, max, -1)), [360.5, 270.25, 0, max]);
  assert.equal(nextFrameOffset(starts, 20, 0, 1), 0);
  assert.equal(nextFrameOffset(starts, 401.5, max, 1), 0);
  assert.equal(nextFrameOffset(starts, 0.5, max, -1), max);
});
