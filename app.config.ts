import type { ExpoConfig } from 'expo/config';

/**
 * Gearshack Winterstorm: native Gearshack-App (iOS zuerst, Android folgt).
 *
 * Bundle-ID und URL-Scheme bitte vor dem ersten App-Store-Connect-Eintrag
 * bestätigen: Die Bundle-ID lässt sich danach nicht mehr ändern.
 * Siehe docs/SETUP.md.
 */
const BUNDLE_ID = 'app.gearshack.app';

/** Berechtigungstexte der Basissprache (Englisch). Übersetzungen liegen in src/i18n/native/*.json. */
const CAMERA_PERMISSION = 'Gearshack uses the camera so you can take photos of your gear.';
const PHOTOS_PERMISSION = 'Gearshack accesses your photos so you can add pictures of your gear.';

const config: ExpoConfig = {
  name: 'Gearshack',
  slug: 'gearshack',
  scheme: 'gearshack',
  version: '0.1.0',
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  userInterfaceStyle: 'automatic',
  platforms: ['ios', 'android'],
  ios: {
    bundleIdentifier: BUNDLE_ID,
    // v1 nur iPhone. iPad-Layouts und -Screenshots kommen bei Bedarf später.
    supportsTablet: false,
    // Aktiviert die Capability "Sign in with Apple" (Pflicht wegen Google-Login, Richtlinie 4.8).
    usesAppleSignIn: true,
    infoPlist: {
      // Die App nutzt nur Standard-Verschlüsselung (HTTPS). Spart die Export-Compliance-Rückfrage.
      ITSAppUsesNonExemptEncryption: false,
    },
  },
  android: {
    package: BUNDLE_ID,
    adaptiveIcon: {
      backgroundColor: '#fdfaf4',
      foregroundImage: './assets/images/android-icon-foreground.png',
    },
    predictiveBackGestureEnabled: false,
  },
  // Übersetzte Texte der Systemdialoge (Kamera, Fotos). Die Sprachen entsprechen den App-Sprachen.
  locales: {
    en: './src/i18n/native/en.json',
    de: './src/i18n/native/de.json',
    es: './src/i18n/native/es.json',
    fr: './src/i18n/native/fr.json',
    it: './src/i18n/native/it.json',
  },
  plugins: [
    'expo-router',
    [
      'expo-image-picker',
      {
        photosPermission: PHOTOS_PERMISSION,
        cameraPermission: CAMERA_PERMISSION,
        // Nur Fotos, kein Video: so fragt die App nie nach dem Mikrofon.
        microphonePermission: false,
      },
    ],
    [
      'expo-splash-screen',
      {
        backgroundColor: '#fdfaf4',
        dark: { backgroundColor: '#010502' },
        image: './assets/images/splash-icon.png',
        imageWidth: 200,
      },
    ],
    // Face-ID-Hinweistext nicht nötig: Wir lesen nie mit biometrischer Abfrage aus dem Keychain.
    ['expo-secure-store', { faceIDPermission: false }],
    'expo-apple-authentication',
    [
      'expo-localization',
      {
        // Sprachen der Web-App. iOS bietet sie unter Einstellungen > Gearshack > Sprache an.
        supportedLocales: ['en', 'de', 'es', 'fr', 'it'],
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
};

export default config;
