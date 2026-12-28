import { careerDepartmentIds } from "./career-stage";
import { departments } from "./departments";
import { occupationById, readPrimaryOccupation, type PrimaryOccupation } from "./primary-occupation";
import { normalizeProfileTypes } from "./profile-display";
import { PROFILE_CATEGORY_MAP } from "./profile-types";

type CrewRow = {
  primaryOccupation?: PrimaryOccupation | null;
  occupationIds?: readonly string[];
  careerStage?: string;
  careerDepartments?: readonly string[];
  profile_type?: string;
  profile_types?: readonly string[];
};

const departmentById = new Map(departments.map(dept => [dept.id, dept]));
const groupOrder = [...departmentById.keys(), "__equipment", "__vehicle", "__props", "__locations", "__other"];

function groupId(row: CrewRow, selectedRoles: ReadonlySet<string>): string {
  const primary = readPrimaryOccupation(row.primaryOccupation);
  if (primary && (!selectedRoles.size || selectedRoles.has(primary.roleId))) return primary.departmentId;

  // Directory rows may contain translated display titles. Only use the saved
  // occupation references, including roles outside the abbreviated card text.
  const matches = new Set<string>();
  for (const id of row.occupationIds ?? []) {
    const role = occupationById(id);
    if (role && (!selectedRoles.size || selectedRoles.has(role.roleId))) matches.add(role.departmentId);
  }
  if (matches.size) return matches.size === 1 ? [...matches][0] : "__other";

  const subjects = careerDepartmentIds(row);
  if (subjects.length === 1) return subjects[0];
  const types = normalizeProfileTypes(row.profile_types, row.profile_type);
  if (types.some(type => PROFILE_CATEGORY_MAP[type] === "talent")) return "cast";
  for (const type of types) {
    if (type === "location" || type === "studio") return "__locations";
    if (type === "equipment" || type === "vehicle" || type === "props") return `__${type}`;
  }
  return "__other";
}

/** Keep the same visible people as the grid. Count all matching profiles in
 * the viewport, but only create headings for groups with visible rows. */
export function groupCrewByDepartment<T extends CrewRow>(
  rows: readonly T[], visibleCount: number, department: string | readonly string[] | null, selectedRoles: ReadonlySet<string>,
) {
  const selected = (typeof department === "string" ? [department] : department ?? []).filter(id => departmentById.has(id));
  const groups = new Map<string, { members: T[]; total: number }>();
  rows.forEach((row, index) => {
    // A department filter can explicitly match a secondary job or a subject.
    const preferred = groupId(row, selectedRoles);
    const id = !selected.length || selected.includes(preferred) ? preferred
      : selected.find(value => (row.occupationIds ?? []).some(role => occupationById(role)?.departmentId === value)
        || careerDepartmentIds(row).includes(value)) ?? selected[0];
    let group = groups.get(id);
    if (!group) {
      group = { members: [], total: 0 };
      groups.set(id, group);
    }
    group.total++;
    if (index < visibleCount) group.members.push(row);
  });
  return groupOrder.flatMap(id => {
    const group = groups.get(id);
    return group?.members.length ? [{ id, department: departmentById.get(id), ...group }] : [];
  });
}
