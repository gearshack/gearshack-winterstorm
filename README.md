# Gearshack App

Native App (iOS zuerst, Android danach) für [Gearshack](https://gearshack.app).
React Native mit Expo (SDK 58), Expo Router, Supabase. Die Web-App läuft parallel weiter und
bleibt Quelle für Daten, Backend und Texte.

## Stand

Dieses Repo enthält das **Grundgerüst**:

- Projektstruktur, Navigation (Expo Router, Tab-Leiste mit Inventar, Loadouts, Trips, Community, Einstellungen)
- Supabase-Client mit Session in der Keychain (verschlüsselter Speicher des Geräts)
- Registrierung und Anmeldung per E-Mail und Passwort, Magic Link, Google und Sign in with Apple, Passwort-vergessen
- Mehrsprachigkeit in den 5 Sprachen der Web-App (en, de, es, fr, it), folgt der Gerätesprache
- Design-Tokens und Schriften aus dem Web-Design („Topographic Journal“), helles und dunkles Theme
- Die Tabs sind noch Platzhalter. Fachliche Screens kommen in späteren Schritten.

Noch nicht enthalten: In-App-Kauf für das Abo, Push, Konto löschen in der App, Fehler-Tracking,
die eigentlichen Funktionen (Inventar, Loadouts, Nachrichten, Social, Community, Angebote).

## Loslegen

```bash
npm install
cp .env.example .env.local     # Werte eintragen, siehe docs/SETUP.md
npm start                      # Dev-Server
```

Apple- und Google-Login brauchen native Module und laufen deshalb **nicht in Expo Go**, sondern nur
in einem Development Build:

```bash
npx eas-cli@latest build --profile development --platform ios   # Simulator-Build in der Cloud
# oder lokal (Xcode nötig):
npx expo run:ios
```

Ohne `.env.local` startet die App mit einer Hinweisseite statt mit einem Absturz.

## Skripte

| Befehl              | Zweck                                             |
| ------------------- | ------------------------------------------------- |
| `npm start`         | Dev-Server                                        |
| `npm run ios`       | Dev-Server und iOS-Simulator öffnen               |
| `npm run lint`      | ESLint (`expo lint`)                              |
| `npm run typecheck` | TypeScript                                        |
| `npm test`          | Jest-Tests                                        |
| `npm run doctor`    | `expo-doctor`: Abhängigkeiten und Konfiguration   |

Vor jedem Pull Request: Lint, Typecheck und Tests laufen lassen.

## Struktur

```
src/
  app/                  Routen (Expo Router). Nur Screens und Layouts.
    (auth)/             Anmelden, Registrieren, Passwort vergessen, Magic Link
    (app)/              Eingeloggter Bereich mit Tabs
    auth/callback.tsx   Rückkehr-Link von Supabase (Magic Link, Google)
  components/           Gemeinsame Bausteine (ui/: Text, Button, Eingabefeld, …)
  features/auth/        Auth-Logik: Aktionen, Session, Validierung, Fehlertexte, Deep Links
  i18n/                 i18next, Übersetzungen in locales/*.json (en ist die Referenz)
  lib/                  Umgebung, Supabase-Client, Schriften, React-Query
  theme/                Farben, Abstände, Typografie
assets/images/          Icon, Splash, Logo (vorläufig aus dem Web-Logo abgeleitet)
docs/SETUP.md           Einrichtung von Supabase, Apple, Google, EAS
```

## Wichtige Entscheidungen

- **Abo:** In der App nur über In-App-Kauf. Stripe bleibt im Web. Es gibt in der App keinen Link zum Bezahlen im Web.
- **Anmeldung:** Sign in with Apple wird zusammen mit Google angeboten. Die App-Store-Richtlinie 4.8 verlangt bei Drittanbieter-Login eine gleichwertige, datensparsame Alternative.
- **Registrierung:** Offen für alle, die App prüft kein Feature-Flag. Die frühere Sperre `public_signup` der Web-App (nur für die Zeit vor dem Start) wird nicht mehr gebraucht.
- **Passwort zurücksetzen:** Nutzt die bestehende Web-Route `/api/auth/forgot-password`. Der Link in der Mail öffnet die Web-Seite. Danach meldet man sich in der App neu an.
- **Sprache:** Folgt der Systemsprache. Ein eigener Umschalter in der App ist nicht vorgesehen, die Einstellungen verlinken in die iOS-Spracheinstellung.
- **Typisierte Routen:** `typedRoutes` ist aktiv. Die Typen entstehen erst beim Start des Dev-Servers (`.expo/types`), `npm run typecheck` ohne vorherigen Start prüft `href`-Strings daher nicht.
- **Geheimnisse:** Nichts davon gehört ins Repo. `EXPO_PUBLIC_*` landet im App-Bundle und ist öffentlich lesbar, dort nie den Service-Role-Key eintragen.

Für KI-Assistenten gelten zusätzlich die Hinweise in [AGENTS.md](AGENTS.md).
