import assert from "node:assert/strict";
import test from "node:test";
import {focusEdition} from "./focus-editions.ts";
import {FOCUS_GENERAL_QUESTIONS} from "./focus.ts";
import {focusCard,cardView} from "./focus-browse.ts";
import {SUPPORTED_LOCALES} from "./i18n/locales.ts";

const source=Object.freeze({
  id:"12b46f47-c2b6-4f5a-95ff-ab766eaa79e3",publishedAt:"2026-12-29T13:28:30.152762+00:00",
  kind:"funding",kinds:["funding","script","self"],author:"Writer",title:"Original title",
  intro:"Original pitch",body:"Biography",expertise:"Experience",availableFor:"Services",
  answers:Object.freeze(Object.fromEntries(FOCUS_GENERAL_QUESTIONS.map(key=>[key,"Original "+key]))),
});

test("Spotlight editions are scoped to a single public revision and fall back to the source",()=>{
  for(const other of [{...source,id:"x"},{...source,publishedAt:"2027-01-01T00:00:00Z"}])
    assert.equal(focusEdition(other,"en"),other);
  for(const locale of ["es","unknown","__proto__"]) assert.equal(focusEdition(source,locale),source);
  const partial=focusEdition({...source,expertise:undefined,answers:{next:"Próximo"}},"de");
  assert.deepEqual(Object.keys(partial.answers),["next"]);
  assert.equal(partial.expertise,undefined);
});
test("each reading copy covers the public pitch, interview, portrait and search previews",()=>{
  for(const locale of SUPPORTED_LOCALES.filter(code=>code!=="es")) {
    const read=focusEdition(source,locale);
    for(const key of ["intro","body","expertise","availableFor"]) {
      assert.ok(read[key].trim(),locale);
      assert.notEqual(read[key],source[key],locale);
    }
    for(const key of FOCUS_GENERAL_QUESTIONS) {
      assert.ok(read.answers[key].trim(),locale);
      assert.notEqual(read.answers[key],source.answers[key],locale);
    }
    assert.match(read.body,/Sospechoso número siete/);
    assert.match(read.answers.team,/George A. Romero/);
    assert.match(read.answers.next,/2027/);
    assert.equal(read.author,source.author);
    assert.equal(read.title,source.title);
    const card=focusCard(read);
    assert.equal(cardView(card,"script").summary,read.intro);
    assert.ok(read.body.startsWith(cardView(card,"self").summary.slice(0,12)));
    assert.equal(card.answers,undefined);
  }
});
