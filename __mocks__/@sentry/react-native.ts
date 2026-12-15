/**
 * Ersatz für das native Sentry-Modul in Tests (Jest nimmt Dateien in `__mocks__` neben `node_modules` automatisch).
 * Die echte Bibliothek braucht ein natives Modul, das es in Jest nicht gibt.
 */
export const init = jest.fn();
export const captureException = jest.fn();
export const addBreadcrumb = jest.fn();
export const setTag = jest.fn();
export const wrap = jest.fn(<T,>(component: T): T => component);
