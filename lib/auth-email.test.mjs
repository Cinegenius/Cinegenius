import assert from "node:assert/strict";
import test from "node:test";
import { isValidAuthEmail } from "./auth-email.ts";

test("authentication accepts international addresses, tags, common punctuation and pasted outer spacing", () => {
  for (const email of [
    "  Editor+Cut.2@Uk.Example.test  ",
    "o'connor+promo@film-studio.test",
    "name_under-score@xn--bcher-kva.test",
    "Zoë@bücher.test",
    "名前@例子.测试",
    "फिल्म@सिनेमा.भारत",
    "محرر@مثال.إختبار",
    "member@privaterelay.appleid.com",
  ]) assert.equal(isValidAuthEmail(email), true, email);
});

test("authentication rejects malformed email structure before any service call", () => {
  for (const email of [
    "", "  ", null, false, 1, {}, ["member@example.test"],
    "member", "@example.test", "member@", "member@@example.test", "a@b@c.test",
    "member@example.test@", "member@example", "member@example.", "member@.test",
    "member@example..test", "member@-example.test", "member@example-.test",
    "member@example_test.org", "member@example.test/path", "member@example.test:443",
    "first last@example.test", "member@exam\nple.test", "member@exam\u00a0ple.test",
    "member\u0000@example.test", "member..name@example.test", ".member@example.test",
    "member.@example.test", "<member@example.test>", "user[a]@example.test",
    "member@example.test,other@example.test",
  ]) assert.equal(isValidAuthEmail(email), false, String(email));
});

test("authentication preserves the existing 254-character registration limit after trimming", () => {
  const domain = ["a".repeat(63), "b".repeat(63), "c".repeat(57), "test"].join(".");
  const email = "m".repeat(63) + "@" + domain;
  assert.equal(email.length, 254);
  assert.equal(isValidAuthEmail(" " + email + " "), true);
  assert.equal(isValidAuthEmail("m" + email), false);
});
