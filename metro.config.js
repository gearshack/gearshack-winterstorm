// Metro-Konfiguration mit Sentry-Erweiterung: fügt jedem Bundle eine „Debug-ID“ hinzu, damit Sentry
// Fehlerberichte mit den beim Build hochgeladenen Quellkarten lesbar macht. Ohne Sentry-Zugang ändert sich nichts.
const { getSentryExpoConfig } = require('@sentry/react-native/metro');

module.exports = getSentryExpoConfig(__dirname);
