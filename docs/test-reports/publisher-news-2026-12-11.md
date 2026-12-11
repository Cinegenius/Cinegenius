# Schulen, Firmen-News und CineGenius-News · 11. Dezember 2026

Status: veröffentlicht und auf beiden .co-Einstiegen anonym nachgeprüft. Runtime `d0c0ca655b021b6d3a1ac87f88e53e9394cb3258`; Deployment `dpl_EdiqEHWw7TEdzCBeRy3E9A5gB4Zm`.

## Auftrag und Ergebnis

Markus möchte beim Einstieg verständlich erklären, dass eine Schule ein gemeinsames Profil mit Einstiegen unter Schulen und Organisationen bekommt. Firmen sollen ihre Neuigkeiten mit ihrem Firmenprofil verbinden können; Hauptadmins sollen im bestehenden Adminbereich unter CineGenius schreiben können. Die anschließende Veröffentlichung ist durch „stell das dann auch live wenn fertgig“ ausdrücklich beauftragt.

- Gemeinsame Schulhilfe bei Registrierung, im Einrichtungsassistenten und in der Schulverwaltung: ein Profil, zwei Verzeichniseinstiege nach Freigabe, Kurse, moderierte Beiträge und freiwillige Website-Verbindung. Ein gewöhnlicher Website-Link aktiviert keinen Import. Keine neue Kontoart, kein verpflichtendes Zusatzprofil.
- Firmenverwaltung bietet „News verfassen“. Aktuelle Firmen-Bearbeitungsrechte und Herausgeberrechte werden getrennt geprüft. Bestehende bestätigte Verknüpfungen führen direkt zum fest gewählten News-Herausgeber. Fehlende Verknüpfungen werden über die bestehenden ausdrücklichen Anfrage-/Bestätigungsschritte eingerichtet; ein neuer Herausgeber kann auch bei vorhandenen anderen Herausgebern ausdrücklich angelegt werden.
- Freigegebene, nicht abgelaufene News erscheinen beim bestätigten veröffentlichten Firmenprofil (bis zu sechs neueste) und erhalten einen Rückweg vom Beitrag zur Firma. Bestehende öffentliche Newswege bleiben erhalten.
- `/admin/news` liegt im bestehenden Adminrahmen. Der feste bestehende CineGenius-Herausgeber ist serverseitig gebunden. Hauptadminstatus und aktuelle Passwortentsperrung werden bei jedem Zugriff geprüft. Entwurf, Einreichung und bestehende Beitragsprüfung bleiben getrennt. Öffentlicher Herausgeber und tatsächlicher interner Autor/Bearbeiter sind unterschiedliche Angaben.
- Privatentwürfe sind an Konto, Herausgeber und Beitrag gebunden; bestehende Schlüssel bleiben gültig. Konflikte und Kontowechsel überschreiben keine fremden/neuen Entwürfe.
- Neue Bilder eigener Beiträge sind möglich. Bei einem fremden bestehenden Beitrag darf ein Hauptadmin Text und bereits zugeordnete Bilder bearbeiten. Neue Uploads benötigen weiterhin Originalautor- oder vorhandene Organisationsrechte; die Oberfläche erklärt diese Grenze, die Datenbank bleibt maßgeblich.

## Prüfungen und Gegenbelege

138 gemeinsame Fachtests bestanden: Admin-News, Firmenrechte/öffentliche Auswahl, Privatentwürfe einschließlich tatsächlicher SQL-Speicherung, Organisations-API/-Verknüpfung und Adminnavigation. 32 Admin-News-Fälle verwenden tatsächliche lokale PGlite-Trigger mit nachgebildeter Authentifizierung/Transport, keine echte Kundenanmeldung. Ein vorheriger Fixturefehler (Workshop-Standard statt ausdrücklich angelegter News) wurde ausschließlich im Test berichtigt; erster fehlgeschlagener Lauf ist erhalten.

Unabhängige Durchsicht fand einen fehlenden Neuanlageweg bei mehreren Firmen. Der Link ist jetzt zusätzlich zum vorhandenen Herausgeberselektor sichtbar; 25 abschließende Firmenfälle einschließlich tatsächlicher Komponenten-Renderprobe bestanden. Diese Fälle überlappen mit dem gemeinsamen Lauf und werden nicht addiert.

17 Kataloge mit 13.770 Schlüsseln und 22 bestehende Designfälle bestanden. Gezielt geprüfte neue Dateien ohne Lintfehler. Bestehende Befunde in Firmenverwaltung, Firmenanlage und Zugriffsverwaltung wurden gegen den Basisstand verglichen und sind unverändert; keine pauschale Lintfreiheit behauptet.

47 abschließende Chromium-Prüfgruppen (einschließlich 34 Sprach-/Breitenkonfigurationen) sowie zwei zusätzliche Firmenlayouts bei 320/1280 Pixeln bestanden. Tatsächliche Chromium-Komponentenprüfungen verwenden die Produktkomponenten, CSS, den echten Entwurfshook und gültige Entwurfsschlüssel mit synthetischen Konto-/API-Antworten. 17 Sprachkataloge bei 320/1280 Pixeln, feste Herausgeber, Speichern/Einreichen, Konfliktwiederaufnahme, Konto- und Mediengrenzen. Dies ist keine echte angemeldete Produktions-/Geräteabnahme.

Eine lesende Abfrage gegen das verifizierte aktuelle Produktionsschema bestätigte Firmenlookup HTTP 200/eine Zeile und verschachtelte öffentliche News-Abfrage HTTP 200/keine Zeile. Das belegt die Abfrage-/Fremdschlüsselauflösung, keine tatsächlich vorhandene verknüpfte News. Positive, abgelehnte und abgelaufene Fälle wurden mit kontrollierten Daten geprüft.

Der erste vollständige lokale Bau kompilierte erfolgreich, wurde aber während der Typprüfung mit Monitor-Exit 143 unterbrochen; kein erfolgreicher Bauabschluss daraus abgeleitet. Der eigene verwaiste Prüfer wurde eng anhand seines Befehls und Checkoutpfads beendet. Ursache nicht belegt; kein lesbarer Kernelbeleg. Zweiter vollständiger Next-/TypeScript-Bau Exit 0/213,995 Sekunden; alle 3699 Produkteingaben unverändert. Keine Produktionsprüfung oder Einstellung dafür abgeschaltet.

Der fest gebundene Herausgeber „CineGenius Redaktion“ wurde zusätzlich lesend im verifizierten Produktionsprojekt als vorhanden/freigegeben bestätigt.

## Grenzen und Betrieb

Keine Datenmigration, Kundeneinträge, automatisch angelegte Organisationen/Links, neuen Mitgliedschaften, echte Nachricht oder Kundenmail. Keine Tarif-, Umgebungs-, KI- oder Cronänderung. Der getrennte Entwurf wählbarer Website-Abgleichintervalle ist nicht Teil dieses Pakets. Native Oberfläche/Installation, echte angemeldete Live-Bedienung und Safari-/Geräteabnahme bleiben separat. PostHog-Leserecht `error_tracking:read` fehlt weiterhin; täglicher Prüfagent bleibt aus.

Belege: `/srv/cinegenius/handoffs/20261211-publisher-news/`. Veröffentlichung nur aus sauberem `main` gleich `origin/main` über den vorhandenen geschützten `npm run deploy:production`, anschließend beide .co-Einstiege lesend prüfen. .de bleibt ohne eigenen Bediennachweis nur Provider-Metadatum.

## Erster Produktionsversuch

Der erste reguläre Vercel-Bau `dpl_Bra2A2HAEtzscDFRwV3JiEAYpFNU` kompilierte erfolgreich, meldete aber ab 11:53:48 UTC keinen weiteren Fortschritt in der Typprüfung. Nach über sieben Minuten wurde genau dieser eigene, erneut als BUILDING bestätigte Bau kontrolliert beendet; CANCELED um 12:01:00 UTC separat nachgelesen. Der ursprüngliche CLI-Aufruf endete anschließend mit Exit 1/539,186 Sekunden. Alle 3699 Eingaben und die vorherigen Produktionsdomains blieben erhalten. Ursache nicht belegt, insbesondere kein behaupteter Cachedefekt oder OOM. Derselbe Commit wird ausschließlich über die vorhandene geschützte Option `npm run deploy:production -- --fresh` erneut vollständig gebaut; keine parallelen Builds, Prüfungsumgehung oder Tarif-/Projekteinstellungsänderung.

## Abschließender Livegang

Nach bestätigtem Ende des ersten Versuchs derselbe unveränderte Commit aus sauberem main gleich origin/main über den vorhandenen geschützten `npm run deploy:production -- --fresh` veröffentlicht. Vollständiger gehosteter Next-/TypeScript-Bau Exit 0/230,347 Sekunden; 3699 Produkteingaben und 44 Umgebungsmetadaten unverändert. READY für alle bestehenden Alias-Metadaten bestätigt; beide .co-Einstiege tatsächlich geprüft. Keine parallelen Produktionsbauten oder neue Datenmigration.

26 lesende Live-HTTP-Fälle bestanden, einschließlich öffentlicher Schul-/Firmen-/Newsseiten, Schulhilfe im Registrierungs-HTML, Anmeldeweiterleitung der privaten Einstiege und 401/no-store für private APIs. Vier tatsächliche anonyme Chromium-Konfigurationen (393/1280 Pixel, www/bare .co) bestanden: Schulhilfe auf-/zuklappen, lesbare Registrierung, geschützte Firmen-/Adminnews, Firmenprofil und echtes Zurück, öffentliche News. Keine Seiten-/Konsolenfehler oder API-Schreibaufrufe. Handy-Screenshot zusätzlich visuell geprüft. Kein reales Konto erstellt, kein echter Newsbeitrag eingereicht.

Vercel-Runtimefehler im engen Fenster 12:05:08–12:06:18 UTC: keine Treffer, keine ausgelassenen Intervalle oder Folgeseiten. Kein dauerhafter Erfolgsbeweis. PostHog erneut ohne `error_tracking:read`; kein ausbleibendes Fehlerereignis daraus behauptet. Native Installation, angemeldete Live-Bearbeitung und Safari-/Gerätebedienung bleiben eigenständige Prüfgrenzen.

Endbeleg: `/srv/cinegenius/handoffs/20261211-publisher-news/production/receipt.safe.json`
SHA256: `ff664b9a13ec397e7c246289063d7a98bbe2bb857cd6b220cd36fa5b22c52e8e`
