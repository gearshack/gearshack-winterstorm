import { parseDateOnly, toDateOnly } from '@/lib/format';

import type { Trip, TripInput } from './trip';

export const TRIP_TITLE_MAX_LENGTH = 200;
export const TRIP_DESCRIPTION_MAX_LENGTH = 2000;
export const TRIP_LOCATION_MAX_LENGTH = 500;

/** Eingabewerte des Formulars. */
export interface TripFormValues {
  title: string;
  location: string;
  description: string;
  /** "YYYY-MM-DD". */
  startDate: string;
  endDate: string | null;
  activityType: string | null;
  loadoutId: string | null;
}

/** Schlüssel für Fehlertexte (`trips.form.errors.<code>`). */
export type TripFormErrorCode =
  | 'titleRequired'
  | 'titleTooLong'
  | 'locationTooLong'
  | 'descriptionTooLong'
  | 'startInvalid'
  | 'endBeforeStart';

export type TripFormErrors = Partial<Record<'title' | 'location' | 'description' | 'startDate' | 'endDate', TripFormErrorCode>>;

/** Neue Tour: Start heute, Packliste und Aktivität optional (`loadoutId` kann aus einer Packliste vorbelegt werden). */
export function emptyTripForm(today: string, loadoutId: string | null = null): TripFormValues {
  return { title: '', location: '', description: '', startDate: today, endDate: null, activityType: null, loadoutId };
}

export function tripFormFromTrip(trip: Trip): TripFormValues {
  return {
    title: trip.title,
    location: trip.location ?? '',
    description: trip.description ?? '',
    startDate: trip.startDate,
    endDate: trip.endDate,
    activityType: trip.activityType,
    loadoutId: trip.loadoutId,
  };
}

/** Nur echte Kalenderdaten: "2026-13-45" würde sonst in den Folgemonat rutschen. */
export function isValidDateOnly(value: string | null | undefined): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  return toDateOnly(parseDateOnly(value)) === value;
}

export type ParsedTripForm = { ok: true; input: TripInput } | { ok: false; errors: TripFormErrors };

export function parseTripForm(values: TripFormValues): ParsedTripForm {
  const errors: TripFormErrors = {};
  const title = values.title.trim();
  const location = values.location.trim();
  const description = values.description.trim();

  if (title === '') errors.title = 'titleRequired';
  else if (title.length > TRIP_TITLE_MAX_LENGTH) errors.title = 'titleTooLong';
  if (location.length > TRIP_LOCATION_MAX_LENGTH) errors.location = 'locationTooLong';
  if (description.length > TRIP_DESCRIPTION_MAX_LENGTH) errors.description = 'descriptionTooLong';
  if (!isValidDateOnly(values.startDate)) errors.startDate = 'startInvalid';
  // Ein Enddatum vor dem Start verletzt auch die Datenbankregel trips_date_range_check.
  if (values.endDate && (!isValidDateOnly(values.endDate) || (isValidDateOnly(values.startDate) && values.endDate < values.startDate))) {
    errors.endDate = 'endBeforeStart';
  }
  if (Object.keys(errors).length > 0) return { ok: false, errors };

  return {
    ok: true,
    input: {
      title,
      description: description === '' ? null : description,
      location: location === '' ? null : location,
      startDate: values.startDate,
      endDate: values.endDate,
      activityType: values.activityType,
      loadoutId: values.loadoutId,
    },
  };
}
