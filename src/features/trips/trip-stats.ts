import { normalizeSearch } from '@/features/inventory/gear-list';
import { parseDateOnly } from '@/lib/format';

import type { Trip, TripGearItem } from './trip';

/** Dauer in Tagen, Start und Ende eingeschlossen, mindestens 1 (ohne Enddatum: ein Tag). Wie in der Web-App. */
export function computeTripDays(startDate: string, endDate: string | null): number {
  if (!endDate) return 1;
  const start = parseDateOnly(startDate);
  const end = parseDateOnly(endDate);
  // Über lokale Kalendertage rechnen, damit Zeitumstellungen keinen Tag kosten oder schenken.
  const days = Math.round((Date.UTC(end.getFullYear(), end.getMonth(), end.getDate()) - Date.UTC(start.getFullYear(), start.getMonth(), start.getDate())) / 86_400_000);
  return Math.max(1, days + 1);
}

export interface TripGroups {
  /** Laufende und kommende Touren, die nächste zuerst. */
  upcoming: Trip[];
  /** Vergangene Touren, die jüngste zuerst. */
  past: Trip[];
}

/** Eine Tour ist vergangen, sobald ihr letzter Tag vor `today` liegt ("YYYY-MM-DD"). */
export function groupTrips(trips: readonly Trip[], today: string): TripGroups {
  const upcoming: Trip[] = [];
  const past: Trip[] = [];
  for (const trip of trips) {
    const lastDay = trip.endDate ?? trip.startDate;
    (lastDay >= today ? upcoming : past).push(trip);
  }
  upcoming.sort((a, b) => a.startDate.localeCompare(b.startDate) || a.title.localeCompare(b.title));
  past.sort((a, b) => b.startDate.localeCompare(a.startDate) || a.title.localeCompare(b.title));
  return { upcoming, past };
}

export interface TripGearTotals {
  entries: number;
  usedCount: number;
  unusedCount: number;
  totalGrams: number;
  usedGrams: number;
  /** Gewicht, das mitgetragen, aber nicht genutzt wurde: die wichtigste Zahl für die nächste Packliste. */
  unusedGrams: number;
  withoutWeight: number;
}

export function summarizeTripGear(items: readonly TripGearItem[]): TripGearTotals {
  const totals: TripGearTotals = { entries: items.length, usedCount: 0, unusedCount: 0, totalGrams: 0, usedGrams: 0, unusedGrams: 0, withoutWeight: 0 };
  for (const item of items) {
    const grams = item.weightGrams ?? 0;
    if (item.weightGrams === null) totals.withoutWeight += 1;
    totals.totalGrams += grams;
    if (item.wasUsed) {
      totals.usedCount += 1;
      totals.usedGrams += grams;
    } else {
      totals.unusedCount += 1;
      totals.unusedGrams += grams;
    }
  }
  return totals;
}

export type TripGearFilter = 'all' | 'used' | 'unused';

/** Filtert und sortiert die Ausrüstung einer Tour: schwerstes Teil zuerst, bei Gleichstand nach Name. */
export function visibleTripGear(items: readonly TripGearItem[], filter: TripGearFilter, locale: string): TripGearItem[] {
  return items
    .filter((item) => filter === 'all' || (filter === 'used' ? item.wasUsed : !item.wasUsed))
    .sort((a, b) => (b.weightGrams ?? -1) - (a.weightGrams ?? -1) || a.name.localeCompare(b.name, locale, { sensitivity: 'base' }));
}

/** Suche über Name, Ort und Beschreibung; ohne Suchbegriff bleibt alles sichtbar. */
export function filterTrips(trips: readonly Trip[], query: string): Trip[] {
  const needle = normalizeSearch(query.trim());
  if (needle === '') return [...trips];
  return trips.filter((trip) => normalizeSearch([trip.title, trip.location, trip.description].filter(Boolean).join(' ')).includes(needle));
}

/** Läuft die Tour am Tag `today` gerade? */
export function isTripRunning(trip: Trip, today: string): boolean {
  return trip.startDate <= today && (trip.endDate ?? trip.startDate) >= today;
}
