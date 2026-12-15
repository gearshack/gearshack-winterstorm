import { z } from 'zod';

import { supabase } from '@/lib/supabase/client';

const rowSchema = z.object({
  id: z.string(),
  used_count: z.number().catch(0),
  total_days_used: z.number().catch(0),
});

/** Kleine Pakete, damit die `in (...)`-Liste in der URL nicht zu lang wird. */
export function chunk<T>(items: readonly T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let start = 0; start < items.length; start += size) chunks.push(items.slice(start, start + size));
  return chunks;
}

/**
 * Passt die Nutzungszähler an der Ausrüstung an (`gear_items.used_count` und `total_days_used`), wie die Web-App beim
 * Anlegen (+1 Tour, +Tage), Löschen (−1, −Tage) und Umschalten von "genutzt" (±1, ±Tage). Die Werte werden gelesen und
 * geschrieben, weil es keine Datenbankfunktion dafür gibt (gleicher Kompromiss wie im Web, Einzelnutzer-Daten).
 * Nie unter 0. Die Zähler sind Statistik: Ein Fehler hier darf die eigentliche Aktion nicht scheitern lassen,
 * deshalb meldet die Funktion nur true/false.
 */
export async function adjustUsageCounters(userId: string, gearItemIds: readonly string[], usedDelta: number, daysDelta: number): Promise<boolean> {
  const ids = [...new Set(gearItemIds)];
  if (ids.length === 0 || (usedDelta === 0 && daysDelta === 0)) return true;
  let ok = true;
  try {
    for (const part of chunk(ids, 100)) {
      const { data, error } = await supabase.from('gear_items').select('id, used_count, total_days_used').in('id', part).eq('user_id', userId);
      if (error) {
        ok = false;
        continue;
      }
      const rows = (data ?? []).flatMap((row: unknown) => {
        const parsed = rowSchema.safeParse(row);
        return parsed.success ? [parsed.data] : [];
      });
      const results = await Promise.all(
        rows.map((row) =>
          supabase
            .from('gear_items')
            .update({
              used_count: Math.max(0, row.used_count + usedDelta),
              total_days_used: Math.max(0, row.total_days_used + daysDelta),
            })
            .eq('id', row.id)
            .eq('user_id', userId),
        ),
      );
      if (results.some((result) => result.error)) ok = false;
    }
  } catch {
    ok = false;
  }
  return ok;
}
