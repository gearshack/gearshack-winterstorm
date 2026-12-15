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
| 4 | Trips (Web: „Trip Reports“): Liste, Detail mit Auswertung „genutzt / nicht genutzt“, Anlegen und Bearbeiten, Tour aus einer Packliste planen; Feature-Schalter des Webs | fertig (Bereich erscheint erst, wenn der Schalter `trip_reports` an ist, siehe „Bekannte Lücken“) |
| 5 | Community: Pinnwand, Wiki, Shakedowns | Pinnwand fertig (Liste mit Suche und Schlagwörtern, Beitrag mit Antworten, Schreiben und Ändern, Melden, Blockieren); Wiki und Shakedowns zurückgestellt (in Produktion fast ohne Inhalt: kein veröffentlichter Wiki-Artikel, 2 Shakedowns), kommen zuletzt |
| 6 | Nachrichten, Freunde, Folgen, Benachrichtigungen, Push | 6a Nachrichten fertig (Unterhaltungsliste mit Archiv und Stummschalten, Chat mit Senden/Wiederholen, neue Unterhaltung per Suche, Löschen, Melden und Blockieren, Echtzeit, Zähler am Community-Tab). 6b fertig: Benachrichtigungen (Einstellungen), Privatsphäre (wer schreiben darf, Auffindbarkeit), Freunde (Anfragen annehmen/ablehnen/zurückziehen, Freundesliste, Anfrage aus dem Chat). Offen: Folgen (in Produktion 0 Einträge, kein öffentliches Profil in der App) und Push (braucht APNs-Zugang von Jyn) |
| 7 | VIP-Loadouts und Angebote | offen |
| 8 | Abo per In-App-Kauf (StoreKit), Abgleich mit dem Konto im Web | offen, braucht Produkte in App Store Connect |
| 9 | Einstellungen, Profil, Konto löschen (Apple 5.1.1 v), Datenexport | Einstellungen fertig (Profil bearbeiten, Einheiten und Währung, Blockierte verwalten, Rechtliches, Support, Konto löschen und wiederherstellen); Datenexport und Abo-Zeile folgen (Abo mit Phase 8) |
| 10 | Fehler-Tracking (Sentry), Datenschutz-Manifest, Barrierefreiheit-Durchgang, App-Store-Material | offen |

## Was nur Jyn erledigen kann

- Apple-Developer-Konto, App in App Store Connect anlegen (Bundle-ID `app.gearshack.app`), EAS-Konto verknüpfen.
- Release im Web-Repo: Token-Authentifizierung von `development` nach `main` und Deploy, sonst laufen `/api`-Aufrufe der App ins Leere.
- Abo-Produkte und Preise in App Store Connect; Datenschutzangaben und Screenshots.
- Feature-Schalter im Admin-Bereich des Webs einschalten, wo ein Bereich in der App erscheinen soll (siehe unten).
- Test auf einem echten Gerät mit Development Build (Apple-/Google-Login brauchen ihn).

## Feature-Schalter

Das Web steuert Bereiche über die Tabelle `feature_flags` (Admin-Bereich). Die App wertet dieselben Schalter mit derselben
Rangfolge aus (`src/features/flags`: persönliche Überschreibung, globaler Schalter, übergeordneter Schalter, Gruppe) und zeigt einen
Bereich nur, wenn er für den Nutzer an ist. Stand der Produktionsdatenbank am 2026-12-15:

| Schalter | Stand |
| -------- | ----- |
| `trip_reports` | aus für alle: der Touren-Tab der App bleibt verborgen, bis er eingeschaltet wird (gilt dann auch im Web) |
| `community` (Pinnwand, Shakedowns, Wiki, Social) | an, aber nur für Admins: der Community-Tab der App bleibt für alle anderen verborgen (Kinder `community_bulletin`, `community_wiki`, `community_shakedowns` hängen daran) |
| `messaging` | aus: Nachrichten erscheinen im Community-Tab (Tab und Echtzeit laufen, sobald `community` oder `messaging` an ist; die Bildschirme der Pinnwand hängen an `community_bulletin`, die der Nachrichten an `messaging`) |
| `vip_area` | aus, vorgesehen für VIP und Admins |

Neue Phasen prüfen ihren Schalter, bevor sie einen Bereich zeigen.

## Bekannte Lücken

- Konto löschen: Die Web-API verlangt ein Passwort, das Nutzer mit Apple-, Google- oder Magic-Link-Anmeldung nicht haben. Die App
  braucht die API nicht: Die Datenbank erlaubt das Vormerken der Löschung (`account_status` auf `deleted`, `deleted_at` gesetzt) und das
  Zurücknehmen innerhalb von 30 Tagen ausdrücklich als Selbstbedienung (Trigger `trg_protect_profiles_status`); das Passwort ist nur
  eine Hürde der Web-Oberfläche. Die App bestätigt durch Eintippen von DELETE, meldet ab und zeigt beim nächsten Anmelden eine
  Seite zum Wiederherstellen. Die endgültige Löschung nach 30 Tagen macht der Server (Supabase Edge Function, nicht in diesen
  Repos). **Offen für den Server:** Apple verlangt, beim endgültigen Löschen das Token von „Mit Apple anmelden“ zu widerrufen; das
  geht nur serverseitig mit dem Apple-Schlüssel und gehört in diese Funktion.
- Einstellungen: Profilfoto, Ort und Links pflegt man vorerst im Web (Foto-Upload braucht die Web-API, siehe Bearer-Auth). Datenexport
  (DSGVO) gibt es nur im Web. Benachrichtigungen (Liste) und Privatsphäre gibt es seit Phase 6b; Push-Einstellungen folgen mit Push, die Abo-Zeile mit Phase 8.
  Die Sprache folgt dem System (Pro-App-Sprache in den iOS-Einstellungen); die Rechtstexte öffnen im Browserfenster der App
  (`/legal/privacy`, `/legal/agb`, `/legal/impressum` der Web-App, im Container nicht prüfbar).
- Loadouts: Teilen per Link fehlt noch. Die Web-App legt dafür einen Schnappschuss in `loadout_shares` an (Format in
  `app/api/loadouts/[id]/share/route.ts`); das soll die App über die Web-API tun statt das Format nachzubauen. Das Titelbild
  der Packliste wird angezeigt, aber nicht in der App erzeugt (KI-Bild und Foto-Upload brauchen die Web-API).
  VIP-Packlisten und Referenzeinträge (Teile ohne Inventar-Verknüpfung) werden angezeigt und gewichtet, aber nicht neu angelegt.
- Trips: Nicht umgesetzt sind der optionale Aufruf `/api/trips/app-signal/context` (KI-Gedächtnis), Notizen je Ausrüstungseintrag
  und die Jahreszeiten einer Tour. Die Packliste lässt sich nach dem Anlegen nicht mehr wechseln (wie im Web, der Schnappschuss gilt).
  Abweichungen vom Web, bewusst: Der Schnappschuss multipliziert das Gewicht mit der Stückzahl der Packliste (das Web speichert das
  Einzelgewicht), und das Umschalten von „genutzt“ führt die Nutzungszähler der Ausrüstung mit (das Web ändert sie nur beim Anlegen und Löschen).
  Beides ist im Code kommentiert und über Tests abgesichert.
- Community/Pinnwand: Beiträge aus der App werden nicht in die Community-Wissensbasis (RAG) des Webs aufgenommen (das Web stößt das
  beim Anlegen über seine API an). Benachrichtigungen bei Antworten fehlen, weil Clients keine `notifications` anlegen dürfen (kommt mit
  Phase 6 über den Server). Die Meldegründe der App sind die der Datenbank (`spam`, `harassment`, `inappropriate_content`, `other`;
  die Web-Validierung nennt zusätzlich `off_topic`, das die Datenbank ablehnt). Blockieren schreibt in `user_blocks` (dieselbe Liste wie
  im Web-Nachrichtenbereich) und blendet Beiträge und Antworten in der App aus; aufheben lässt sich die Sperre in den Einstellungen
  („Blockierte Nutzer“). Nicht umgesetzt: Banner, Ankündigungen und Freunde-Leiste der Community-Startseite, Verknüpfungen
  eines Beitrags mit Packliste, Shakedown oder Marktplatz-Artikel (werden als Hinweis gezeigt, aber nicht angelegt).
- Nachrichten: Die App sendet nur Text (bis 2000 Zeichen, Grenze der App). Bilder, Sprache, Ort, Ausrüstung und Tour-Einladungen aus dem
  Web werden angezeigt (Bild mit Vorschau, der Rest als Karte mit Hinweis), aber nicht gesendet. Nicht umgesetzt: Reaktionen, „schreibt
  gerade“, Online-Status, Lesebestätigungen, Suche im Verlauf, Gruppen anlegen und verwalten, Freundschaftsanfragen (Phase 6b). Die
  Datenbank prüft beim Einfügen weder Sperre noch Privatsphäre; die App ruft deshalb vor dem Senden und vor dem Anlegen einer
  Unterhaltung `can_message_user` auf (Server-Regel bleibt Sache des Webs). **Für den Server:** `search_users_with_block_status` prüft
  anders als die übrigen Funktionen nicht, ob die übergebene Nutzer-ID zum Anrufer gehört (`caller_identity_guard`). Push-
  Benachrichtigungen brauchen APNs-Zugang (Apple-Konto) und eine Gerätetabelle; das Web nutzt Firebase, die App braucht einen eigenen Weg
  (Expo Notifications mit APNs-Schlüssel), den Jyn einrichten muss.
- Benachrichtigungen und Freunde (6b): Die Liste der Benachrichtigungen liegt in den Einstellungen (nicht an einen Schalter gebunden, wie die Glocke im Web). Neue Zeilen kommen nicht per Echtzeit (die Tabelle ist nicht in der Realtime-Veröffentlichung): die App lädt beim Zurückkehren und alle zwei Minuten den Zähler nach. Antippen führt bei Freundschaften und Nachrichten in die App, bei Kommentaren zu geteilten Packlisten ins Browserfenster (`/shakedown/<Kennung>`, Kennung steht im Web in `reference_type`); KI-Vorschläge (`gear_enrichment`) und Angebote sind vorerst nur im Web nutzbar. **Für den Server:** Das Web hat zwei Freundschaftstabellen. `respond_to_friend_request` legt nur `friendships` an, `can_message_user` prüft bei „nur Freunde“ aber `user_friends`: Wer „Freunde“ wählt, wird von angenommenen Freunden womöglich nicht erreicht. Außerdem fehlt in Produktion die Funktion `unfriend_user`, die das Web aufruft (die App löscht die Zeile in `friendships` direkt, was die Richtlinie erlaubt). Nicht umgesetzt: Folgen, Nachricht zur Anfrage (die Funktion kann sie, die App schickt keine), Aktivitäten der Freunde, Online-Status, Lesebestätigungen.
- Registrierung per Apple/Google umgeht das Web-Flag `public_signup` (gewollt: Registrierung ist offen).
