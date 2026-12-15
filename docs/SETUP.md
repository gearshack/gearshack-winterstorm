# Einrichtung

Was außerhalb des Codes eingerichtet werden muss, damit Anmeldung und Build funktionieren.

## 1. Umgebungsvariablen

`.env.example` nach `.env.local` kopieren (wird nicht committet):

| Variable                        | Wert                                                        |
| ------------------------------- | ----------------------------------------------------------- |
| `EXPO_PUBLIC_SUPABASE_URL`      | URL des Supabase-Projekts der Web-App                       |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | anon/publishable Key, derselbe wie `NEXT_PUBLIC_SUPABASE_ANON_KEY` |
| `EXPO_PUBLIC_API_URL`           | Web-Backend, Standard `https://gearshack.app`               |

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

## 5. Bekannte Lücke: Registrierungssperre

Die Web-App sperrt Neuregistrierungen über das Feature-Flag `public_signup`. Die App blendet
die Registrierung dann aus. Die serverseitige Sperre der Web-App sitzt aber in der
Next.js-Route `/auth/callback`. Sign in with Apple (nativ) und Google (direkt über Supabase) laufen
daran vorbei und könnten bei ausgeschaltetem Flag ein neues Konto anlegen.
Abhilfe gehört ins Backend, z. B. eine Prüfung direkt nach dem Anmelden oder ein Supabase-Auth-Hook
(`before user created`). Bis dahin ist die Sperre in der App nur eine Anzeige.
