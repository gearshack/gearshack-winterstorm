import { gramsToUnit, type WeightDisplayUnit } from './units';

function number(value: number, locale: string, maximumFractionDigits: number): string {
  return new Intl.NumberFormat(locale, { maximumFractionDigits, minimumFractionDigits: 0 }).format(value);
}

/**
 * Formatiert ein Gewicht für die Anzeige. Bei 'g' wechselt die Darstellung ab 1000 g auf kg,
 * damit Packlisten lesbar bleiben ("1,25 kg" statt "1250 g").
 */
export function formatWeight(grams: number | null | undefined, unit: WeightDisplayUnit, locale: string): string {
  if (grams === null || grams === undefined || !Number.isFinite(grams)) return '–';

  if (unit === 'g' || unit === 'kg') {
    if (unit === 'kg' || Math.abs(grams) >= 1000) return `${number(grams / 1000, locale, 2)} kg`;
    return `${number(grams, locale, 0)} g`;
  }
  if (unit === 'oz') return `${number(gramsToUnit(grams, 'oz'), locale, 1)} oz`;
  return `${number(gramsToUnit(grams, 'lb'), locale, 2)} lb`;
}

/** Formatiert einen Geldbetrag. Unbekannte Währungscodes fallen auf "Betrag + Code" zurück. */
export function formatPrice(amount: number | null | undefined, currency: string | null | undefined, locale: string): string {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) return '–';
  const code = (currency ?? '').trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(code)) return number(amount, locale, 2);
  try {
    return new Intl.NumberFormat(locale, { style: 'currency', currency: code }).format(amount);
  } catch {
    return `${number(amount, locale, 2)} ${code}`;
  }
}

/** Datum ("2026-12-15" oder ISO-Zeitstempel) in der Landesschreibweise, ohne Zeitzonen-Verschiebung bei reinen Datumswerten. */
export function formatDate(value: string | Date | null | undefined, locale: string): string {
  if (!value) return '–';
  const date = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? parseDateOnly(value) : new Date(value);
  if (Number.isNaN(date.getTime())) return '–';
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(date);
}

/** Uhrzeit ("14:05" bzw. "2:05 PM") eines ISO-Zeitstempels in der Landesschreibweise; leer bei ungültigen Werten. */
export function formatTime(value: string | Date | null | undefined, locale: string): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(locale, { timeStyle: 'short' }).format(date);
}

/** Liest "YYYY-MM-DD" als lokales Datum (new Date('2026-12-15') wäre UTC und kann den Tag verschieben). */
export function parseDateOnly(value: string): Date {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}

/** Datum als "YYYY-MM-DD" in lokaler Zeit, wie es die date-Spalten erwarten. */
export function toDateOnly(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Wandelt Nutzereingaben wie "1,5" oder "1.5" in eine Zahl. Leer oder ungültig ergibt null. */
export function parseDecimal(input: string): number | null {
  const normalized = input.trim().replace(/\s/g, '').replace(',', '.');
  if (normalized === '') return null;
  if (!/^-?\d*\.?\d+$|^-?\d+\.$/.test(normalized)) return null;
  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
}

export type RelativeTime = { unit: 'now' } | { unit: 'minutes' | 'hours' | 'days'; amount: number } | { unit: 'date' };

/**
 * Zerlegt einen Zeitstempel in "vor wie langer Zeit": gerade eben, Minuten, Stunden, Tage; ab 7 Tagen `date`
 * (dann das Datum zeigen). Bewusst ohne `Intl.RelativeTimeFormat`, das Hermes nicht kennt. Die Texte kommen aus den
 * Übersetzungen. Zeitstempel in der Zukunft (leicht abweichende Uhr) gelten als "gerade eben".
 */
export function relativeTime(value: string, now: Date = new Date()): RelativeTime | null {
  const time = new Date(value).getTime();
  if (Number.isNaN(time)) return null;
  const seconds = Math.max(0, Math.floor((now.getTime() - time) / 1000));
  if (seconds < 60) return { unit: 'now' };
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return { unit: 'minutes', amount: minutes };
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return { unit: 'hours', amount: hours };
  const days = Math.floor(hours / 24);
  if (days < 7) return { unit: 'days', amount: days };
  return { unit: 'date' };
}
