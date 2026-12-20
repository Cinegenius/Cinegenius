import { readPrimaryOccupation, type PrimaryOccupation } from "./primary-occupation";
import { taxonomyLabel } from "./departments";
import type { OccupationForm } from "./occupation-form";

/** Fields already projected by the permission-checked friendships.v1 reader. */
export type FilmjournalContact = {
  friendship_id: string;
  user_id: string;
  display_name: string;
  profile_visible?: boolean;
  primary_occupation?: PrimaryOccupation | null;
  occupation_ids?: readonly string[];
  occupationForm?: OccupationForm;
};

export function filmjournalPrimaryOccupation(contact: FilmjournalContact) {
  if (contact.profile_visible !== true) return null;
  const primary = readPrimaryOccupation(contact.primary_occupation);
  // No inference from display role, access role, secondary jobs or array order.
  return primary && Array.isArray(contact.occupation_ids) && contact.occupation_ids.some(id => readPrimaryOccupation({
    departmentId: primary.departmentId, roleId: id,
  })?.roleId === primary.roleId) ? primary : null;
}

export function filmjournalOccupationLabel(contact: FilmjournalContact, translate: (key: string) => string): string {
  const primary = filmjournalPrimaryOccupation(contact);
  return primary ? taxonomyLabel(primary.label, translate, contact.occupationForm) : "";
}

/** The canonical occupation catalogue owns the department identity and label. */
export function filmjournalDepartmentLabel(contact: FilmjournalContact, translate: (key: string) => string): string {
  const primary = filmjournalPrimaryOccupation(contact);
  return primary ? taxonomyLabel(primary.departmentLabel, translate) : "";
}

const stableCompare = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;

/** Sort a copy: the reader's contact order and all conversation arrays stay intact. */
export function sortFilmjournalContacts<T extends FilmjournalContact>(contacts: readonly T[], locale: string): T[] {
  const collator = new Intl.Collator(locale, { usage: "sort", sensitivity: "base" });
  return [...contacts].sort((a, b) => collator.compare(a.display_name, b.display_name)
    || stableCompare(a.user_id, b.user_id) || stableCompare(a.friendship_id, b.friendship_id));
}

export function groupFilmjournalContacts<T extends FilmjournalContact>(
  contacts: readonly T[], locale: string, translate: (key: string) => string, unassignedLabel: string,
): { id: string; label: string; contacts: T[] }[] {
  const groups = new Map<string, { id: string; label: string; contacts: T[] }>();
  for (const contact of sortFilmjournalContacts(contacts, locale)) {
    const primary = filmjournalPrimaryOccupation(contact);
    const id = primary?.departmentId ?? "unassigned";
    const group = groups.get(id) ?? { id, label: primary ? taxonomyLabel(primary.departmentLabel, translate) : unassignedLabel, contacts: [] };
    group.contacts.push(contact);
    groups.set(id, group);
  }
  const collator = new Intl.Collator(locale, { usage: "sort", sensitivity: "base" });
  return [...groups.values()].sort((a, b) => collator.compare(a.label, b.label) || stableCompare(a.id, b.id));
}
