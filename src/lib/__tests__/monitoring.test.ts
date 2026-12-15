import * as Sentry from '@sentry/react-native';

import { initMonitoring, reportError, resetMonitoringForTests, scrubBreadcrumb, scrubEvent, stripQuery, wrapRoot } from '../monitoring';

const DSN = 'https://abc@o1.ingest.sentry.io/2';

beforeEach(() => {
  jest.clearAllMocks();
  resetMonitoringForTests();
});

describe('stripQuery', () => {
  it('schneidet Abfrage und Fragment ab', () => {
    expect(stripQuery('https://x.supabase.co/rest/v1/profiles?display_name=ilike.*anna*&id=eq.1#a')).toBe('https://x.supabase.co/rest/v1/profiles');
  });
  it('lässt Adressen ohne Abfrage unverändert', () => {
    expect(stripQuery('https://gearshack.app/api/images/upload')).toBe('https://gearshack.app/api/images/upload');
  });
});

describe('scrubBreadcrumb', () => {
  it('verwirft Konsolenausgaben', () => {
    expect(scrubBreadcrumb({ category: 'console', message: 'Token abc' })).toBeNull();
  });
  it('kürzt Netzwerkadressen und behält sonst alles', () => {
    expect(scrubBreadcrumb({ category: 'fetch', type: 'http', data: { url: 'https://x.co/a?q=Anna', method: 'GET', status_code: 200 } })).toEqual({
      category: 'fetch',
      type: 'http',
      data: { url: 'https://x.co/a', method: 'GET', status_code: 200 },
    });
    const navigation = { category: 'navigation', data: { from: '/a', to: '/b' } };
    expect(scrubBreadcrumb(navigation)).toBe(navigation);
  });
});

describe('scrubEvent', () => {
  it('entfernt Nutzer und Anfragedetails', () => {
    const result = scrubEvent({
      type: undefined,
      message: 'Fehler',
      user: { id: 'u1', email: 'a@b.de', ip_address: '1.2.3.4' },
      request: { url: 'https://x.co/p?token=1', headers: { Authorization: 'Bearer x' }, cookies: { a: 'b' }, data: 'body', query_string: 'token=1' },
    });
    expect(result.user).toBeUndefined();
    expect(result.request).toEqual({ url: 'https://x.co/p', headers: undefined, cookies: undefined, data: undefined, query_string: undefined });
    expect(result.message).toBe('Fehler');
  });
  it('lässt Ereignisse ohne Anfrage in Ruhe', () => {
    expect(scrubEvent({ type: undefined, message: 'x' })).toEqual({ type: undefined, message: 'x' });
  });
});

describe('initMonitoring', () => {
  it('bleibt ohne Adresse aus', () => {
    expect(initMonitoring({ dsn: '', development: false })).toBe(false);
    expect(Sentry.init).not.toHaveBeenCalled();
  });

  it('bleibt in Entwicklungs-Builds aus, auch mit Adresse', () => {
    expect(initMonitoring({ dsn: DSN, development: true })).toBe(false);
    expect(Sentry.init).not.toHaveBeenCalled();
  });

  it('startet datensparsam und nur einmal', () => {
    expect(initMonitoring({ dsn: DSN, development: false })).toBe(true);
    expect(initMonitoring({ dsn: DSN, development: false })).toBe(true);
    expect(Sentry.init).toHaveBeenCalledTimes(1);
    expect(Sentry.init).toHaveBeenCalledWith(
      expect.objectContaining({
        dsn: DSN,
        sendDefaultPii: false,
        tracesSampleRate: 0,
        attachScreenshot: false,
        attachViewHierarchy: false,
        beforeBreadcrumb: scrubBreadcrumb,
        beforeSend: scrubEvent,
      }),
    );
  });
});

describe('reportError und wrapRoot', () => {
  it('melden nichts und lassen die Komponente unverändert, solange das Tracking aus ist', () => {
    const Root = () => null;
    reportError(new Error('x'));
    expect(Sentry.captureException).not.toHaveBeenCalled();
    expect(wrapRoot(Root)).toBe(Root);
  });

  it('melden mit Kontext-Tag und umhüllen die Wurzel, sobald es läuft', () => {
    initMonitoring({ dsn: DSN, development: false });
    const error = new Error('x');
    reportError(error, 'error-boundary');
    expect(Sentry.captureException).toHaveBeenCalledWith(error, { tags: { context: 'error-boundary' } });
    reportError(error);
    expect(Sentry.captureException).toHaveBeenLastCalledWith(error, undefined);
    const Root = () => null;
    wrapRoot(Root);
    expect(Sentry.wrap).toHaveBeenCalledWith(Root);
  });
});
