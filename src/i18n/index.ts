import { getLocales } from 'expo-localization';
import { createInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';

import de from './locales/de.json';
import en from './locales/en.json';
import es from './locales/es.json';
import fr from './locales/fr.json';
import it from './locales/it.json';

/** Sprachen der Web-App (next-intl: en, de, es, fr, it). */
export const SUPPORTED_LOCALES = ['en', 'de', 'es', 'fr', 'it'] as const;
export type AppLocale = (typeof SUPPORTED_LOCALES)[number];
export const FALLBACK_LOCALE: AppLocale = 'en';

export const resources = {
  en: { translation: en },
  de: { translation: de },
  es: { translation: es },
  fr: { translation: fr },
  it: { translation: it },
} as const;

/**
 * Wählt aus den Gerätesprachen (nach Nutzerpräferenz sortiert) die erste, die
 * die App unterstützt. Sonst Englisch.
 */
export function resolveLocale(languageCodes: readonly (string | null | undefined)[]): AppLocale {
  for (const code of languageCodes) {
    const base = code?.toLowerCase().split('-')[0];
    const match = SUPPORTED_LOCALES.find((locale) => locale === base);
    if (match) return match;
  }
  return FALLBACK_LOCALE;
}

export function detectDeviceLocale(): AppLocale {
  return resolveLocale(getLocales().map((locale) => locale.languageCode));
}

const i18n = createInstance();

void i18n.use(initReactI18next).init({
  resources,
  lng: detectDeviceLocale(),
  fallbackLng: FALLBACK_LOCALE,
  supportedLngs: [...SUPPORTED_LOCALES],
  interpolation: { escapeValue: false }, // React escapet selbst
  returnNull: false,
});

export default i18n;
