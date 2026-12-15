import type { LoadoutItem } from '@/features/loadouts/loadout';

/** Das Inventarteil, soweit der Schnappschuss es braucht. */
export interface SnapshotGear {
  id: string;
  name: string;
  brand: string | null;
  weightGrams: number | null;
}

export interface SnapshotRow {
  trip_id: string;
  gear_item_id: string | null;
  user_id: string;
  snapshot_name: string;
  snapshot_brand: string | null;
  snapshot_weight_grams: number | null;
  was_used: boolean;
}

/**
 * Baut die Zeilen für `trip_gear_items` aus den Einträgen einer Packliste (wie die Web-App):
 * verknüpfte Teile übernehmen Name, Marke und Gewicht aus dem Inventar, Referenzeinträge aus ihren eigenen Feldern.
 * Teile, die inzwischen aus dem Inventar gelöscht sind, entfallen. Alles startet als "genutzt".
 *
 * Bewusste Abweichung von der Web-App: Das Gewicht eines Eintrags wird mit der Stückzahl der Packliste multipliziert
 * (die Web-App speichert das Einzelgewicht und unterschätzt damit die Summe bei mehreren Stück).
 */
export function buildSnapshotRows(
  items: readonly LoadoutItem[],
  gearById: ReadonlyMap<string, SnapshotGear>,
  tripId: string,
  userId: string,
): SnapshotRow[] {
  const rows: SnapshotRow[] = [];
  for (const item of items) {
    const quantity = Math.max(1, item.quantity);
    if (item.kind === 'linked' && item.gearItemId) {
      const gear = gearById.get(item.gearItemId);
      if (!gear) continue;
      rows.push({
        trip_id: tripId,
        gear_item_id: gear.id,
        user_id: userId,
        snapshot_name: gear.name,
        snapshot_brand: gear.brand,
        snapshot_weight_grams: gear.weightGrams === null ? null : gear.weightGrams * quantity,
        was_used: true,
      });
    } else if (item.reference) {
      rows.push({
        trip_id: tripId,
        gear_item_id: null,
        user_id: userId,
        snapshot_name: item.reference.name,
        snapshot_brand: item.reference.brand,
        snapshot_weight_grams: item.reference.weightGrams === null ? null : item.reference.weightGrams * quantity,
        was_used: true,
      });
    }
  }
  return rows;
}

/** Summe der Gewichte in Gramm; null, wenn nichts Gewogenes dabei ist (wie die Web-App: 0 wird nicht gespeichert). */
export function snapshotTotalWeight(rows: readonly Pick<SnapshotRow, 'snapshot_weight_grams'>[]): number | null {
  const total = rows.reduce((sum, row) => sum + (row.snapshot_weight_grams ?? 0), 0);
  return total > 0 ? total : null;
}
