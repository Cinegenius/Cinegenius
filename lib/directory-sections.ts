/** Small previews, in catalogue order; never sort sections by a listing's price/date. */
export const DIRECTORY_PREVIEW_SIZE = 3;
export type DirectorySection<T> = { id: string; rows: T[] };

export function directorySections<T>(rows: readonly T[], key: (row: T) => string, order: readonly string[]): DirectorySection<T>[] {
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    const id = key(row);
    const group = groups.get(id) ?? [];
    if (group.length < DIRECTORY_PREVIEW_SIZE) group.push(row);
    groups.set(id, group);
  }
  const ids = [...order.filter(id => groups.has(id)), ...[...groups.keys()].filter(id => !order.includes(id)).sort()];
  return ids.map(id => ({ id, rows: groups.get(id)! }));
}

/** Bound concurrent public reads, keep order and fail the entire overview on a partial error. */
export async function readDirectorySections<T>(ids: readonly string[], read: (id: string, limit: number) => Promise<T[]>): Promise<DirectorySection<T>[]> {
  const sections: DirectorySection<T>[] = new Array(ids.length);
  let next = 0, stopped = false;
  await Promise.all(Array.from({ length: Math.min(3, ids.length) }, async () => {
    while (!stopped && next < ids.length) {
      const index = next++;
      try {
        sections[index] = { id: ids[index], rows: (await read(ids[index], DIRECTORY_PREVIEW_SIZE)).slice(0, DIRECTORY_PREVIEW_SIZE) };
      } catch (error) { stopped = true; throw error; }
    }
  }));
  return sections.filter(section => section.rows.length);
}
