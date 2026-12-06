import { locationKey } from '@missa/domain';
import type { LocationSuggestion } from '../ports';

export interface StoredLocation {
  readonly id: string;
  readonly ministryId: string;
  readonly name: string;
}

const MAX_SUGGESTIONS = 8;

/** O local do ministério com este nome, criando-o se preciso (ADR-011). */
export function findOrCreateLocation(
  locations: StoredLocation[],
  { ministryId, name }: { readonly ministryId: string; readonly name: string },
  createId: () => string,
): StoredLocation {
  const key = locationKey(name);
  const known = locations.find(
    (location) => location.ministryId === ministryId && locationKey(location.name) === key,
  );
  if (known) return known;
  const created = { id: createId(), ministryId, name: name.trim() };
  locations.push(created);
  return created;
}

/** Locais em uso, primeiro os que começam com o texto, como no servidor. */
export function suggestLocations(
  locations: readonly StoredLocation[],
  usedIds: ReadonlySet<string>,
  { ministryId, search }: { readonly ministryId: string; readonly search: string },
): LocationSuggestion[] {
  const wanted = locationKey(search);
  const rank = (key: string) => (key.startsWith(wanted) ? '0' : '1') + key;
  return locations
    .filter((location) => location.ministryId === ministryId && usedIds.has(location.id))
    .filter((location) => locationKey(location.name).includes(wanted))
    .map(({ id, name }) => ({ id, name, order: rank(locationKey(name)) }))
    .sort((a, b) => (a.order < b.order ? -1 : a.order > b.order ? 1 : 0))
    .slice(0, MAX_SUGGESTIONS)
    .map(({ id, name }) => ({ id, name }));
}
