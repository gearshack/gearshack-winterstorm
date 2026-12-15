# Gearshack App

Native App (iOS zuerst, Android danach) für [Gearshack](https://gearshack.app).
React Native mit Expo (SDK 58), Expo Router, Supabase. Die Web-App läuft parallel weiter und
bleibt Quelle für Daten, Backend und Texte.

## Stand

Dieses Repo enthält das **Grundgerüst** und die Fachbereiche **Inventar**, **Loadouts**, **Trips**, **Community (Pinnwand, Nachrichten)** und **Einstellungen** (Plan und Fortschritt: [docs/ROADMAP.md](docs/ROADMAP.md)):

- Projektstruktur, Navigation (Expo Router, Tab-Leiste mit Inventar, Loadouts, Trips, Community, Einstellungen)
- Supabase-Client mit Session in der Keychain (verschlüsselter Speicher des Geräts)
- Registrierung und Anmeldung per E-Mail und Passwort, Magic Link, Google und Sign in with Apple, Passwort-vergessen
- Mehrsprachigkeit in den 5 Sprachen der Web-App (en, de, es, fr, it), folgt der Gerätesprache
- Design-Tokens und Schriften aus dem Web-Design („Topographic Journal“), helles und dunkles Theme
- **Inventar:** Liste mit Suche, Filtern, Sortierung und Kennzahlen, Detailansicht, Anlegen und Bearbeiten
  (Kategorie-Auswahl, Foto per Kamera oder Mediathek, Gewicht in der Einheit des Profils), Löschen, Favoriten
- **Loadouts:** Packlisten mit Suche und Sortierung, Detail mit Gewichtsübersicht (Basisgewicht, Getragen, Verbrauchbar,
  Gesamt, Gewichtsklasse wie im Web), Einträge nach Kategorie gruppiert, Teile per Mehrfachauswahl aus dem Inventar hinzufügen,
  Stückzahl sowie Getragen/Verbrauchbar/Luxus ändern, Anlegen, Bearbeiten, Duplizieren, Löschen
- **Trips:** Touren nach anstehend und vergangen, Detail mit Auswertung (genutzt, nicht genutzt, unnötig mitgetragenes Gewicht),
  Ausrüstung abhaken, Anlegen und Bearbeiten, Tour aus einer Packliste planen (Schnappschuss der Ausrüstung), Löschen. Der Bereich folgt
  dem Feature-Schalter `trip_reports` des Webs und erscheint erst, wenn er an ist.
- **Feature-Schalter:** Die App wertet die Schalter des Webs aus (`feature_flags`), damit sie nur zeigt, was dort freigegeben ist.
- **Community:** Pinnwand mit Suche und Schlagwörtern, Beiträge mit Antworten, Schreiben und Ändern, Melden und Blockieren
  (Apple 1.2). Der Bereich folgt dem Schalter `community` des Webs.
- **Nachrichten:** Unterhaltungen mit Archiv und Stummschalten, Chat mit Senden und Wiederholen, neue Unterhaltung per Suche,
  Löschen, Melden und Blockieren, Echtzeit und Zähler am Community-Tab. Folgt dem Schalter `messaging` des Webs.
- **Freunde:** Anfragen annehmen, ablehnen oder zurückziehen, Freundesliste, Anfrage aus dem Chat senden (Schalter `messaging`).
- **Benachrichtigungen und Privatsphäre:** Liste mit Gelesen-Markierung und Löschen, Zähler in den Einstellungen; wer schreiben darf
  und ob man in der Mitgliedersuche erscheint.
- **Angebote:** Angebote von Händlern annehmen, ablehnen, melden und Händler blockieren (Einstellungen, erscheint ab dem ersten Angebot).
- **VIP-Bereich:** Verzeichnis und Profile von Outdoor-Profis mit Folgen, Links und Videos, ihre Packlisten ansehen und als eigene kopieren.
  Folgt dem Schalter `vip_area` des Webs.
- **Einstellungen:** Profil bearbeiten, Gewichtseinheit und Währung, Blockierte verwalten, Rechtstexte, Support, Abmelden und
  **Konto löschen** (30 Tage Frist, danach wiederherstellbar; Apple 5.1.1 v).

Noch nicht enthalten: Folgen von Mitgliedern, Wiki, Shakedowns, In-App-Kauf für das Abo,
Push. Fehler-Tracking (Sentry) ist eingebaut und startet erst mit einer Sentry-Adresse (docs/SETUP.md).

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
  features/categories/  Kategoriebaum (3 Ebenen), Namen je Sprache, Suche
  features/inventory/   Ausrüstung: Datenmodell, Formularlogik, Filter/Sortierung, Abfragen, Komponenten
  features/profile/     Profil und Einheiten (Gewicht, Währung)
  i18n/                 i18next, Übersetzungen in locales/*.json (en ist die Referenz)
  lib/                  Umgebung, Supabase-Client, API-Client (Bearer-Token), Formatierung, Einheiten, Bild-URLs
  test/                 Hilfen für Tests (Render mit Safe Area, Router-Mock, Fixtures)
  theme/                Farben, Abstände, Typografie
assets/images/          Icon, Splash, Logo (vorläufig aus dem Web-Logo abgeleitet)
docs/SETUP.md           Einrichtung von Supabase, Apple, Google, EAS, Sentry
docs/APP_STORE.md       Texte, Datenschutzangaben und Prüfhinweise für App Store Connect
```

## Wichtige Entscheidungen

- **Abo:** In der App nur über In-App-Kauf. Stripe bleibt im Web. Es gibt in der App keinen Link zum Bezahlen im Web.
- **Anmeldung:** Sign in with Apple wird zusammen mit Google angeboten. Die App-Store-Richtlinie 4.8 verlangt bei Drittanbieter-Login eine gleichwertige, datensparsame Alternative.
- **Registrierung:** Offen für alle, die App prüft kein Feature-Flag. Die frühere Sperre `public_signup` der Web-App (nur für die Zeit vor dem Start) wird nicht mehr gebraucht.
- **Passwort zurücksetzen:** Nutzt die bestehende Web-Route `/api/auth/forgot-password`. Der Link in der Mail öffnet die Web-Seite. Danach meldet man sich in der App neu an.
- **Sprache:** Folgt der Systemsprache. Ein eigener Umschalter in der App ist nicht vorgesehen, die Einstellungen verlinken in die iOS-Spracheinstellung.
- **Typisierte Routen:** `typedRoutes` ist aktiv. Die Typen entstehen erst beim Start des Dev-Servers (`.expo/types`), `npm run typecheck` ohne vorherigen Start prüft `href`-Strings daher nicht.
- **Geheimnisse:** Nichts davon gehört ins Repo. `EXPO_PUBLIC_*` landet im App-Bundle und ist öffentlich lesbar, dort nie den Service-Role-Key eintragen.

## Daten und Backend

- **Direkt auf Supabase (unter RLS des Nutzers):** Inventar, Loadouts (samt Einträgen und Titelbild-Verweis), Trips, Profil, Kategorien. Dafür reicht der anon-Key.
- **Über die Web-API `/api/*`:** alles, was Server-Logik braucht (Foto-Upload zu Cloudflare Images, KI-Assistent,
  Konto löschen, Stripe-Themen im Web). Der Client [`src/lib/api.ts`](src/lib/api.ts) sendet das Supabase-Access-Token als
  Bearer-Token. Das Web-Backend braucht dafür die Token-Authentifizierung (Web-Repo, `docs/guides/mobile-app-api-auth.md`);
  sie ist in `development` gemergt, **aber erst mit dem Release auf `main` und dem Vercel-Deploy in Produktion**.
  Bis dahin schlägt der Foto-Upload gegen die Produktions-API mit 401 fehl.

Für KI-Assistenten gelten zusätzlich die Hinweise in [AGENTS.md](AGENTS.md).
