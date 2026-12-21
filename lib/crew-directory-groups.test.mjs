import assert from "node:assert/strict";
import test from "node:test";
import { groupCrewByDepartment } from "./crew-directory-groups.ts";
import { filterCrewOccupations } from "./crew-occupations.ts";
import { occupationCatalogue, occupationReference } from "./primary-occupation.ts";

const role = dept => occupationReference(occupationCatalogue.find(o => o.departmentId === dept));
const camera = role("kamera"), light = role("licht"), sound = role("ton");
const member = (id, main, ...other) => ({
  id, primaryOccupation: main, occupationIds: [main, ...other].filter(Boolean).map(job => job.roleId),
});
const groups = (rows, count = rows.length, dept = null, roles = []) =>
  groupCrewByDepartment(rows, count, dept, new Set(roles));
const summary = sections => sections.map(({ id, total, members }) => [id, total, members.map(row => row.id)]);

test("groups the current map results once in catalogue order, retaining sort within each department", () => {
  const rows = [member("B", sound, camera), member("C", light), member("A", sound), member("D", camera)];
  assert.deepEqual(summary(groups(rows)), [
    ["kamera", 1, ["D"]], ["licht", 1, ["C"]], ["ton", 2, ["B", "A"]],
  ]);
  assert.deepEqual(summary(groups(rows.slice(1, 2))), [["licht", 1, ["C"]]]);
  assert.deepEqual(groups([]), []);
});

test("the explicit department or role also finds a secondary job outside the card preview", () => {
  const rows = [member("A", camera, sound, role("regie"), light), member("B", sound)];
  const filtered = filterCrewOccupations(rows, "licht");
  assert.deepEqual(summary(groups(filtered, 24, "licht")), [["licht", 1, ["A"]]]);
  assert.deepEqual(summary(groups(filtered, 24, "__crew", [light.roleId])), [["licht", 1, ["A"]]]);
  assert.deepEqual(summary(groups(filtered, 24, null, [camera.roleId, light.roleId])), [["kamera", 1, ["A"]]]);
});

test("the grid, map selection and load more share one mixed window with full filtered counts", () => {
  const rows = Array.from({ length: 50 }, (_, i) => member(i, i % 2 ? camera : sound));
  rows[48] = member(48, light);
  for (const count of [24, 48, 49, 72]) {
    const sections = groups(rows, count);
    const visible = sections.flatMap(s => s.members).sort((a, b) => a.id - b.id);
    assert.deepEqual(visible, rows.slice(0, count));
    assert.equal(sections[0].total, 25);
    assert.equal(sections.at(-1).total, 24);
    assert.equal(sections.some(s => s.id === "licht"), count > 48);
  }
});

test("preserves providers, talent, learning subjects and uncertain legacy profiles without inventing a job", () => {
  const rows = [
    { id: "gear", profile_type: "equipment" },
    { id: "place", profile_types: ["studio"] },
    { id: "talent", profile_type: "actor" },
    { id: "trainee", careerStage: "training", careerDepartments: ["licht"] },
    { id: "unknown", displayPositions: ["Kamera"], occupationIds: ["unknown"] },
    member("several", null, light, sound),
    member("legacy", null, ...occupationCatalogue.filter(o => o.departmentId === "ton").slice(0, 2)),
  ];
  assert.deepEqual(summary(groups(rows)), [
    ["licht", 1, ["trainee"]], ["ton", 1, ["legacy"]], ["cast", 1, ["talent"]],
    ["__equipment", 1, ["gear"]], ["__locations", 1, ["place"]], ["__other", 2, ["unknown", "several"]],
  ]);
});

test("every catalogue role lands in its own translated department including identical job titles", () => {
  const rows = occupationCatalogue.map(option => member(option.roleId, occupationReference(option)));
  const sections = groups(rows);
  assert.equal(sections.reduce((sum, section) => sum + section.total, 0), rows.length);
  for (const { department, members } of sections) {
    assert.ok(department);
    assert.ok(members.every(row => row.primaryOccupation.departmentId === department.id));
  }
});
