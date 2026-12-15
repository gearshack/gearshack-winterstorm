@AGENTS.md

## Projektregeln

- Sprache im Code: Bezeichner englisch, Kommentare und Dokumentation deutsch.
- Nutzertexte nie im Code. Jeder neue Text kommt in alle fünf Dateien `src/i18n/locales/*.json`
  (en ist die Referenz, der Test `locales.test.ts` prüft Schlüssel und Platzhalter).
- Keine Geheimnisse committen. `EXPO_PUBLIC_*` ist öffentlich, nie den Service-Role-Key verwenden.
- Abo in der App nur per In-App-Kauf, keine Links zum Bezahlen im Web.
- Vor dem Abschluss: `npm run lint && npm run typecheck && npm test`.
- Hinweis: `npx expo install` braucht Zugriff auf api.expo.dev. Ist der gesperrt, Versionen aus
  `node_modules/expo/bundledNativeModules.json` ablesen und mit `npm install` setzen.
