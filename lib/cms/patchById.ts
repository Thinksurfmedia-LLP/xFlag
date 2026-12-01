// Client-safe: no server imports.

// Returns a new list with the item that has `id` shallow-merged with `patch`.
// Items with other ids are returned as-is. Used by admin upload callbacks so
// they patch the latest state by id, not by a list index captured earlier.
export function patchById<T extends { id: string }>(items: T[], id: string, patch: Partial<T>): T[] {
  return items.map(item => (item.id === id ? { ...item, ...patch } : item));
}
