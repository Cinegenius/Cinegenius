import {test} from "node:test";
import assert from "node:assert/strict";
import {companyDescriptionGroups} from "./company-description.ts";

test("groups keep author order, markers, years, internal slashes and intro", () => {
  const data = companyDescriptionGroups("🚁 Kamera\r\nTeam\r\n\r\nSETUPS:\r\n\r\n// ONE\r\n// TWO <36KG\r\n\r\nAWARDS:\r\n2025 WINNER // TITLE\r\n2023 WINNER // OTHER");
  assert.deepEqual(data, {intro:["🚁 Kamera", "Team"], groups:[
    {title:"SETUPS", items:["// ONE", "// TWO <36KG"]},
    {title:"AWARDS", items:["2025 WINNER // TITLE", "2023 WINNER // OTHER"]},
  ]});
});
test("two compact lists can use translated headings and full width punctuation", () => {
  const data = companyDescriptionGroups("照明：\n光源\n制御\n\nKamera & Zubehör :\n* Dolly\n* Stativ");
  assert.deepEqual(data.groups.map(group => group.title), ["照明", "Kamera & Zubehör"]);
  assert.equal(data.groups[1].items[0], "* Dolly");
});
test("unenumerated prose, URLs and incomplete or long groups stay in the original reader", () => {
  for (const input of ["", "A sentence\ncontinued here.\n\nAnd one more.", "Kontakt:\nhttps://studio.example/x\n12:30", "A:\n1\n2\nB:\n3", "A:\n1\n2\nB:\n3\n4\nC:", "A:\n1\n2\nB:\n3\n"+"x".repeat(111)]) {
    assert.equal(companyDescriptionGroups(input), null);
  }
});
