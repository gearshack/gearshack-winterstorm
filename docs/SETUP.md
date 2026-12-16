# Einrichtung

Was außerhalb des Codes eingerichtet werden muss, damit Anmeldung und Build funktionieren.

## 1. Umgebungsvariablen

`.env.example` nach `.env.local` kopieren (wird nicht committet):

| Variable                        | Wert                                                        |
| ------------------------------- | ----------------------------------------------------------- |
| `EXPO_PUBLIC_SUPABASE_URL`      | URL des Supabase-Projekts der Web-App                       |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | anon/publishable Key, derselbe wie `NEXT_PUBLIC_SUPABASE_ANON_KEY` |
| `EXPO_PUBLIC_API_URL`           | Web-Backend, Standard `https://gearshack.app`               |
| `EXPO_PUBLIC_CF_IMAGES_ACCOUNT_HASH` | Account-Hash von Cloudflare Images, derselbe wie `NEXT_PUBLIC_CF_IMAGES_ACCOUNT_HASH` der Web-App (steckt in jeder Bild-URL, ist nicht geheim). Ohne ihn zeigt die App Platzhalter statt Fotos. |

Für Cloud-Builds dieselben Werte als EAS-Umgebungsvariablen anlegen
(`npx eas-cli@latest env:create`), je Umgebung (development, preview, production).

## 2. Supabase

Authentication → URL Configuration → **Redirect URLs** ergänzen:

- `gearshack://**` (Produktion und Development Build)
- `exp://**` (nur falls Expo Go zum Testen von E-Mail-Login genutzt wird)

Die bestehenden Web-Einträge bleiben unverändert.

### Apple

Authentication → Providers → Apple muss aktiv sein. Stand 2026-12-15 ist Apple im Projekt noch
**aus** (Google ist an). Für den nativen Ablauf der App (`signInWithIdToken`) gilt:

- **Client IDs**: Die Bundle-ID der App (`app.gearshack.app`, siehe unten) eintragen. Beim nativen
  Ablauf akzeptiert Supabase jede ID der Liste, ein Schlüssel ist dafür nicht nötig.
- Soll Apple später auch im Web laufen: Services ID und Schlüssel im Apple-Developer-Konto anlegen,
  die Services ID an **erste** Stelle der Client IDs setzen. Der Schlüssel läuft nach 6 Monaten ab.
- Das Apple-Developer-Konto liegt bei Jyn.

### Google

Der App-Ablauf läuft über den Browser (OAuth mit PKCE) und nutzt den Google-Provider des
Supabase-Projekts. Ist er für die Web-App schon aktiv, ist nur die Redirect-URL `gearshack://**`
aus dem Abschnitt oben neu.

## 3. Bundle-ID bestätigen

In `app.config.ts` steht `app.gearshack.app` (iOS `bundleIdentifier` und Android `package`).
Jyn hat sie am 2026-12-15 bestätigt. Nach dem ersten Eintrag in App Store Connect lässt sie sich nicht mehr ändern.

## 4. Apple Developer und App Store Connect

- App ID mit der Capability **Sign in with Apple** anlegen (macht EAS beim ersten Build auf Wunsch selbst).
- App in App Store Connect anlegen, gleiche Bundle-ID.
- `eas.json` → `submit.production` mit der App-Store-Connect-App-ID füllen, sobald sie existiert.
- Für das Abo später: In-App-Käufe/Abos in App Store Connect anlegen.

## 5. Fehler-Tracking (Sentry, optional)

Die App kann Abstürze und Fehler an Sentry melden (`src/lib/monitoring.ts`). Ohne Einrichtung bleibt es aus, die App läuft normal.

1. Das Projekt `gearshack-ios` (Typ React Native) existiert seit 2026-12-16 in der Sentry-Organisation `gearshack` (EU-Region, `https://gearshack.sentry.io`); die DSN steht dort unter Projekteinstellungen > Client Keys und ist öffentlich.
2. `EXPO_PUBLIC_SENTRY_DSN` als EAS-Umgebungsvariable für `preview` und `production` setzen. In Entwicklungs-Builds (`__DEV__`) meldet die App nie.
3. Für lesbare Fehlerberichte (Quellkarten und Debug-Symbole beim Build hochladen) zusätzlich in EAS setzen: `SENTRY_ORG=gearshack` und `SENTRY_PROJECT=gearshack-ios` (Umgebungsvariablen; `SENTRY_URL` steht standardmäßig auf die EU-Region `https://de.sentry.io/`) sowie `SENTRY_AUTH_TOKEN` (**Geheimnis**, nur EAS, nie im Repo). Ohne `SENTRY_ORG`/`SENTRY_PROJECT` wird der Upload-Schritt gar nicht in das Xcode-Projekt aufgenommen.
4. Datensparsamkeit (Entscheidung für den Datenschutz, bitte gegenlesen): keine personenbezogenen Standarddaten, keine Bildschirmfotos, kein Nutzerbezug am Ereignis, keine Konsolenausgaben, Netzwerkadressen ohne Abfrageteil, keine Leistungsmessung. In Sentry zusätzlich „Prevent Storing of IP Addresses“ einschalten (Projekteinstellungen > Security & Privacy).
