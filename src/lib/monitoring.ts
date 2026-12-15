import * as Sentry from '@sentry/react-native';
import type { ComponentType } from 'react';

import { env } from './env';

/**
 * Absturz- und Fehlerberichte über Sentry. Datensparsam und abschaltbar:
 * - Nur aktiv, wenn `EXPO_PUBLIC_SENTRY_DSN` gesetzt ist und es kein Entwicklungs-Build ist.
 * - Keine personenbezogenen Standarddaten (`sendDefaultPii` aus), keine Bildschirmfotos, keine Ansichtshierarchie, kein Nutzerkonto am Ereignis.
 * - Keine Leistungsmessung (`tracesSampleRate` 0).
 * - Aus Breadcrumbs fallen Konsolenausgaben weg, bei Netzwerkaufrufen bleiben nur Host und Pfad (Abfrageteile enthalten Suchbegriffe und Kennungen).
 */

type Breadcrumb = Parameters<NonNullable<Parameters<typeof Sentry.init>[0]['beforeBreadcrumb']>>[0];
type SentryEvent = Parameters<NonNullable<Parameters<typeof Sentry.init>[0]['beforeSend']>>[0];

/** Entfernt Abfrage und Fragment einer Adresse. Nicht lesbare Werte bleiben unverändert. */
export function stripQuery(url: string): string {
  const cut = url.search(/[?#]/);
  return cut === -1 ? url : url.slice(0, cut);
}

/** Filter für Breadcrumbs: Konsole weg, Adressen ohne Abfrageteil. */
export function scrubBreadcrumb(breadcrumb: Breadcrumb): Breadcrumb | null {
  if (breadcrumb.category === 'console') return null;
  const url = breadcrumb.data?.url;
  if (typeof url === 'string') return { ...breadcrumb, data: { ...breadcrumb.data, url: stripQuery(url) } };
  return breadcrumb;
}

/** Filter für Ereignisse: Nutzer- und Anfragedaten entfernen, Adressen ohne Abfrageteil. */
export function scrubEvent(event: SentryEvent): SentryEvent {
  const scrubbed = { ...event };
  delete scrubbed.user;
  if (scrubbed.request?.url) scrubbed.request = { ...scrubbed.request, url: stripQuery(scrubbed.request.url), headers: undefined, cookies: undefined, data: undefined, query_string: undefined };
  return scrubbed;
}

let started = false;

/** Startet das Fehler-Tracking, falls konfiguriert. Gibt zurück, ob es läuft. Mehrfaches Aufrufen schadet nicht. */
export function initMonitoring(options: { dsn?: string; development?: boolean } = {}): boolean {
  const dsn = options.dsn ?? env.sentryDsn;
  const development = options.development ?? __DEV__;
  if (started) return true;
  if (!dsn || development) return false;
  Sentry.init({
    dsn,
    environment: 'production',
    sendDefaultPii: false,
    tracesSampleRate: 0,
    attachScreenshot: false,
    attachViewHierarchy: false,
    beforeBreadcrumb: scrubBreadcrumb,
    beforeSend: scrubEvent,
  });
  started = true;
  return true;
}

/** Meldet einen abgefangenen Fehler (z. B. aus einer Fehlergrenze). Ohne gestartetes Tracking passiert nichts. */
export function reportError(error: unknown, context?: string): void {
  if (!started) return;
  Sentry.captureException(error, context ? { tags: { context } } : undefined);
}

/** Umhüllt die Wurzelkomponente, damit Sentry Touch-Ereignisse und den App-Start erfasst. Ohne Tracking bleibt sie unverändert. */
export function wrapRoot<P extends Record<string, unknown>>(component: ComponentType<P>): ComponentType<P> {
  return started ? Sentry.wrap(component) : component;
}

/** Nur für Tests: setzt den Zustand zurück. */
export function resetMonitoringForTests(): void {
  started = false;
}
