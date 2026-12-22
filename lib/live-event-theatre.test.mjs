import test from "node:test";
import assert from "node:assert/strict";
import { DEPARTMENTS_BY_PLATFORM } from "./filmRoles.ts";
import { departments, resolveDepartmentOccupation } from "./departments.ts";
import { findQuickStartRoles } from "./quick-start-flow.ts";
import { jobOccupation } from "./job-occupation.ts";
import { occupationChoices, occupationReference } from "./primary-occupation.ts";
import { filterCrewOccupations } from "./crew-occupations.ts";
import { groupCrewByDepartment } from "./crew-directory-groups.ts";

test("each live event and theatre role identifies one crew choice and the corresponding job", () => {
  assert.deepEqual(DEPARTMENTS_BY_PLATFORM.live.map(d => d.id), ["veranstaltungstechnik", "theater"]);
  for (const dept of DEPARTMENTS_BY_PLATFORM.live) {
    assert.equal(dept.roles.length, 10);
    assert.deepEqual(departments.find(d => d.id === dept.id).roles, dept.roles.map(r => r.label));
    for (const role of dept.roles) {
      for (const term of [role.label, role.labelEn]) {
        const [choice, ...others] = occupationChoices([term]);
        assert.deepEqual(others, [], term);
        assert.equal(choice.departmentId, dept.id);
        assert.equal(choice.label, role.label);
        const job = jobOccupation({ id: "example", title: "", location: "", roleLabel: term });
        assert.equal(job?.department, dept.id, term);
        assert.equal(job?.role, role.id, term);
      }
    }
  }
});

test("search terms lead to existing identities and keep broadcast, live sound and virtual production distinct", () => {
  for (const [query, dept, title] of [
    ["Schärfezieherin", "kamera", "1st AC (Focus Puller)"],
    ["Szenenbildkoordination", "art", "Art Department Coordinator"],
    ["Tonangler", "ton", "Boom Operator"],
    ["Filmbeleuchter", "licht", "Beleuchter (Electrician)"],
    ["First Assistant Director", "regie", "1. Regieassistenz"],
    ["Event Rigger", "broadcast", "Rigger (Broadcast/Event)"],
    ["Veranstaltungstechnikerin", "broadcast", "Veranstaltungstechniker*in"],
    ["Media Server Operator", "virtual", "Media Server Operator"],
    ["FOH", "veranstaltungstechnik", "FOH-Tontechniker*in"],
    ["Inspizienz", "theater", "Inspizient*in"],
    ["Unit Publicist", "public-relations", "Set-Presse"],
    ["Archive Researcher", "redaktion", "Archivrecherche"],
    ["Set Dressing Assistant", "art", "Set-Dressing-Assistenz"],
  ]) {
    assert.equal(resolveDepartmentOccupation(query)?.role, title, query);
    assert.ok(findQuickStartRoles(query).some(r => r.departmentId === dept && r.role === title), query);
  }
  assert.equal(findQuickStartRoles("FOH Ton Techniker", 1)[0]?.role, "FOH-Tontechniker*in");
  assert.deepEqual(findQuickStartRoles("Inspizienz", 10, ["veranstaltungstechnik"]), []);
  assert.deepEqual(occupationChoices(["Theater", "Veranstaltungstechnik"]), []);
});

test("a film crew member with a second live role is discoverable once per matching directory view", () => {
  const [film, live, stage] = ["Boom Operator", "FOH", "Inspizienz"].map(term => occupationReference(occupationChoices([term])[0]));
  const member = { primaryOccupation: film, occupationIds: [film.roleId, live.roleId, stage.roleId] };
  const rows = [member, { primaryOccupation: film, occupationIds: [film.roleId] }];
  assert.deepEqual(groupCrewByDepartment(rows, 24, null, new Set()).map(g => [g.id, g.total]), [["ton", 2]]);
  for (const selection of [live, stage]) {
    const matches = filterCrewOccupations(rows, selection.departmentId, [selection.roleId]);
    assert.deepEqual(matches, [member]);
    const groups = groupCrewByDepartment(matches, 24, null, new Set([selection.roleId]));
    assert.deepEqual(groups.map(g => [g.id, g.total]), [[selection.departmentId, 1]]);
  }
});
