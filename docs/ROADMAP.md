# Fahrplan bis zum App Store

Ziel: native iOS-App (danach Android) mit dem Funktionsumfang der Web-App, die im App Store erscheint.
v1 laut Entscheidung: Inventar, Loadouts, Trips, Nachrichten, Social, Community, VIP/Angebote.
Abo nur per In-App-Kauf. Admin und Händlerportal bleiben im Web.

Jede Phase ist ein eigener Pull Request mit Tests. Vor dem Abschluss: `npm run lint && npm run typecheck && npm test`.

| Phase | Inhalt | Stand |
| ----- | ------ | ----- |
| 1 | Grundgerüst, Login (E-Mail, Magic Link, Google, Apple), 5 Sprachen, Design-Tokens | fertig (PR 1) |
| 2 | Inventar: Liste, Suche, Filter, Detail, Anlegen/Bearbeiten, Foto-Upload | fertig |
| 3 | Loadouts: Packlisten, Gewichtsauswertung, Teile aus dem Inventar hinzufügen, Duplizieren | fertig (Teilen per Link folgt, siehe „Bekannte Lücken“) |
| 4 | Trips und Trip-Berichte | offen |
| 5 | Community: Pinnwand, Shakedowns, Wiki | offen |
| 6 | Nachrichten, Freunde, Folgen, Benachrichtigungen, Push | offen |
| 7 | VIP-Loadouts und Angebote | offen |
| 8 | Abo per In-App-Kauf (StoreKit), Abgleich mit dem Konto im Web | offen, braucht Produkte in App Store Connect |
| 9 | Einstellungen, Profil, Konto löschen (Apple 5.1.1 v), Datenexport | offen |
| 10 | Fehler-Tracking (Sentry), Datenschutz-Manifest, Barrierefreiheit-Durchgang, App-Store-Material | offen |

## Was nur Jyn erledigen kann

- Apple-Developer-Konto, App in App Store Connect anlegen (Bundle-ID `app.gearshack.app`), EAS-Konto verknüpfen.
- Release im Web-Repo: Token-Authentifizierung von `development` nach `main` und Deploy, sonst laufen `/api`-Aufrufe der App ins Leere.
- Abo-Produkte und Preise in App Store Connect; Datenschutzangaben und Screenshots.
- Test auf einem echten Gerät mit Development Build (Apple-/Google-Login brauchen ihn).

## Bekannte Lücken

- Kontolöschung in der Web-API verlangt ein Passwort. Nutzer mit Apple- oder Google-Login haben keines: dafür braucht es eine andere
  Bestätigung (Phase 9, benötigt eine kleine Änderung im Web-Backend).
- Loadouts: Teilen per Link fehlt noch. Die Web-App legt dafür einen Schnappschuss in `loadout_shares` an (Format in
  `app/api/loadouts/[id]/share/route.ts`); das soll die App über die Web-API tun statt das Format nachzubauen. Das Titelbild
  der Packliste wird angezeigt, aber nicht in der App erzeugt (KI-Bild und Foto-Upload brauchen die Web-API).
  VIP-Packlisten und Referenzeinträge (Teile ohne Inventar-Verknüpfung) werden angezeigt und gewichtet, aber nicht neu angelegt.
- Registrierung per Apple/Google umgeht das Web-Flag `public_signup` (gewollt: Registrierung ist offen).
