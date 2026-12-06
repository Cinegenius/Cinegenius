type NamedDirectoryEntry = {
  id: string;
  name: string;
};

export const CREATOR_MIX_PERIOD_MS = 3 * 24 * 60 * 60 * 1000;

export function creatorMixEpoch(now = Date.now()): number {
  return Math.floor(now / CREATOR_MIX_PERIOD_MS);
}

function mixScore(id: string, epoch: number): number {
  let value = 2166136261;
  for (const character of `crew-directory:${epoch}:${id}`) {
    value = Math.imul(value ^ character.charCodeAt(0), 16777619);
  }
  value = Math.imul(value ^ (value >>> 16), 0x85ebca6b);
  value = Math.imul(value ^ (value >>> 13), 0xc2b2ae35);
  return (value ^ (value >>> 16)) >>> 0;
}

/** Presentation only: mix every eligible entry worldwide before visible pagination.
 * Names, locations, verification and registration dates never affect exposure.
 * The caller pins the epoch for the visit, including profile Back navigation.
 */
export function mixCreatorDirectory<T extends { id: string }>(rows: readonly T[], epoch: number): T[] {
  return rows.map(row => ({ row, score: mixScore(row.id, epoch) }))
    .sort((a, b) => a.score - b.score || (a.row.id < b.row.id ? -1 : a.row.id > b.row.id ? 1 : 0))
    .map(({ row }) => row);
}

export function compareCreatorNames(
  left: NamedDirectoryEntry,
  right: NamedDirectoryEntry,
  locale = "de",
) {
  const byName = left.name.localeCompare(right.name, locale, {
    sensitivity: "base",
    numeric: true,
  });

  return byName || left.id.localeCompare(right.id, locale, { numeric: true });
}
