# Shots: 24 Stunden öffentlich, danach eigenes privates Archiv

Stand 30. November 2026. **Quellkandidat, nicht veröffentlicht oder aktiviert.**
Basis `db5dd4d9cc76223c900ee89c2d7646bce83a9bc3` enthält die getrennten,
ebenfalls unveröffentlichten App-Projektoptimierungen. Die Shots-Änderungen gehören
zum Branch `codex/shots-readiness-20261130`; keine native Quelle geändert.

## Menschlicher Vertrag und produktiver Befund

Markus hat ausdrücklich „Ja, 24 Stunden sichtbar und privat behalten“ bestätigt.
Der geschützte Handoff `20261130-shots-readonly-diagnosis/human-retention-contract.safe.json`
bindet diese Entscheidung. Der ältere 30-Stunden-Code war weder eine neue menschliche
Entscheidung noch ein Löschauftrag. Eigene veröffentlichte Fotos und Videos bleiben
bis zur ausdrücklichen Löschung oder Kontolöschung im privaten Archiv.

Die nur lesende Katalogprüfung im Projekt `wfxnoysluvnwarwuyfhn` fand kein Shots-Schema,
keine Shots-RPC, keinen Bucket und null zugehörige Storageobjekte. Die benötigten
Homies-/Ghost-Spalten sind vorhanden. Das historische Migrationsregister fehlt;
es wurde nicht nachgefüllt. Beleg: `/srv/cinegenius/handoffs/20261130-shots-readiness/catalog.safe.json`.
Keine Produktivmedien gelesen, keine Daten, Schalter oder Scheduler geändert.

## Konkreter Kandidat

- Der Dienstvertrag v2 liefert Foto/Video mit eigener Archivansicht. Öffentliche
  Feeds und fremde Medien laufen nach 24 Stunden ab. Konto-, Homies-, Ghost- und
  Blockregeln gelten bei jedem Abruf; beide Medienprüfungen umschließen Storage-I/O.
- Archivseiten enthalten 24 Elemente und erreichen alle 200 erlaubten gespeicherten
  Einträge. Öffentliche Listen bleiben auf 120 geladenen Einträgen begrenzt.
  100 MiB Gesamtbestand und sechs aktive / 12 MiB sind harte Kontogrenzen.
- Import kurzer H.264-MP4s mit lokal erzeugtem Poster und kontogeprüfter Range-Wiedergabe.
  60 Sekunden, maximal 1600 Pixel, Video plus Poster höchstens 3 MiB. Kein MOV/HEVC-
  Transcoding oder bezahlter Anbieter. Box-Metadaten werden entfernt, Sample-Offsets
  bleiben erhalten. Parser und lokale Decodierung sind kein vollständiger Inhaltsfilter.
- Ein minimaler konten-/sitzungsgebundener Tab-Beleg ermöglicht Statusprüfung nach
  verlorener Bestätigung. Er enthält keine Tokens oder Medien. Keine automatische
  Neuveröffentlichung. Serverabbruch reserviert die Request-ID auch vor verspätetem
  Prepare; eine schon erfolgreiche Veröffentlichung wird beim Abbrechen erhalten.
- Explizite Löschungen und aufgegebene Uploads nutzen begrenzte, wiederholbare Jobs.
  Keine Löschung allein wegen abgelaufener Öffentlichkeit. Geschlossene Requests und
  drei spätere Abwesenheitsprüfungen behandeln verspätete Storage-Antworten.
  Fehler/fehlender aktueller Worker-Nachweis sperren neue Uploads; reiner Workerfehler
  sperrt bereits erlaubte Lesezugriffe nicht.
- Melden/Blockieren benötigen aktuelle Leserechte und geben keine Autor-ID preis.
  Ein erneutes Blockieren nach Entblocken setzt tatsächlich wieder die Blockierung.
  Aktuelle Admins erreichen ausschließlich konkret gemeldete Inhalte. Aus-/Einblenden
  verlangt Begründung, Audit und unveränderte Revision; das Privatarchiv bleibt erhalten.
  Sitzungsentzug entfernt auch die bereits gerenderte Admin-Medienansicht.
- `eraseShotsForAccount` sichert die Löschaufträge vor dem Identitätsverlust. Der
  bestehende Account-DELETE-Weg stoppt bei unklarem Shots-ACK; der signierte Clerk-
  `user.deleted`-Zweig ist wiederholbar. Das ist ein separater Shots-Hook, kein Ersatz
  für den noch unveröffentlichten zentralen Account-Erasure-Verbund. Bisherige globale
  Accountlöschungsgrenzen werden nicht als behoben behauptet.
- Die vorhandene Admin-Meldungsliste verlinkt zum geschützten Shots-Prüfziel.
  Bericht abschließen blendet Inhalt nicht automatisch aus; der Prüfungstext erklärt
  die getrennte Aktion. Alle neuen Texte in 17 Katalogen.

## Prüfung und Beleggrenzen

Der Handoff `/srv/cinegenius/handoffs/20261130-shots-readiness/` enthält die genauen
Logs, Browserprogramme, Ergebnisse und eine spätere gebundene Quellmanifestdatei.

- 123 gezielte Node-Fälle bestanden: echte SQL-Ausführung in PGlite, echte Routen mit
  geschlossenen Auth-/Storage-Fixtures, Worker, Clientvertrag, Recovery und Moderation.
  Die enthaltenen unveränderten v1-Datenbankfälle sind historische Basisprüfung;
  14 neue v2-SQL-/API-Fälle prüfen die neue Retention und Rollen einschließlich 200er-
  Paginierung, Blockieren nach Entblocken und Erasure-Aktionsspuren.
- Drei Videofälle nutzen einen lokal erzeugten echten H.264-Clip: Metadatenentfernung,
  unveränderte Samples/Offsets, ungültige Container/Codec/Größe, Upload, gebundenes
  Poster, Range-Antworten und private Wiedergabe nach öffentlichem Ablauf.
  Die Quelldatei ist eine einsekündige grüne Fläche ohne Personen/Audio;
  Erzeugung und Herkunft stehen bei der Fixture.
- 100 Clerk-/E-Mail-Fälle bestanden, einschließlich signiertem `user.deleted`,
  Fehlerantwort bei fehlendem Cleanup-ACK und unveränderten E-Mail-Sprachen.
  Keine echten E-Mails oder Kontolöschungen. Der nachfolgende reine Meldungsfix im
  Account-DELETE wurde separat erneut geprüft.
- 34 Admin-Komponentenfälle: Chromium/WebKit × 17 Sprachen bei 320 Pixeln,
  begründete Moderation, genau ein Schreibaufruf, kein Überlauf und sofortige
  Entfernung alter Medien bei nicht mehr verifizierter Sitzung.
- 68 Shots-Komponentenfälle: Chromium/WebKit × 17 Sprachen × 320/393 Pixel,
  eigene abgelaufene Videos im Archiv, tatsächliche MP4-Wiedergabe, Melden/Blockieren,
  kein horizontaler Überlauf und mindestens 44 Pixel hohe Hauptbedienziele.
  Zusätzlich deutscher 393-Pixel-Fall je Browser: echter lokaler Posterimport,
  konten-/sitzungsgebundene Recovery und Statusbestätigung ohne zweiten Publish-POST.
  Keine Browser-JavaScriptfehler oder externen Netzaufrufe in der finalen Matrix.
- 22 Shared-Design-Prüfungen, gezieltes ESLint und der vollständige reguläre
  `npm run build` nach dem Adapterfix bestanden: 17 Kataloge/11889 Schlüssel,
  Next/Webpack, vollständiges TypeScript und Routengenerierung, Exit 0.

Der erste vollständige Next-Typcheck fand einen echten Adapterfehler: Die direkte
GET-Zuweisung hätte Nexts zweiten Kontextparameter als Archiv-Schalter verwendet.
Ein expliziter Einargument-Wrapper trennt das jetzt. Ein zusätzlicher ausführbarer
Adaptertest ruft beide tatsächlichen Routen mit Next-Kontext auf und prüft diese
Grenze. Der endgültige erfolgreiche Bau enthält diese Korrektur; der frühere
fehlgeschlagene Bau ist kein Erfolgsbeleg.

Die Browser verwenden echte React-Komponenten, Client-/Bild-/Videofunktionen und
Styles mit kontrolliertem Clerk/API. MediaImage und Dialoggrenzen sind isoliert;
es sind keine echten Nutzerkonten oder vollständige native App-Sitzungen. Das
Browser-Plugin war nicht verfügbar; verwendet wurde die vorhandene Playwright-
Installation. WebKit benötigte zusätzlich den vorhandenen Systempfad für GStreamer-
Kernelemente und eine Harness-Freigabe ausschließlich lokaler gleich-originiger
Blob-URLs. Der erste Testharness blockierte diese irrtümlich als fremde Netzaufrufe.
Keine Produktprüfung wurde dafür abgeschaltet. Lokale Wiedergabeprüfung ersetzt
keine iPhone-/Android-Abnahme; Schrift-/Dialoghülle sind isolierte Testgrenzen und
keine allgemeine native Designabnahme.

APP Entwicklung prüfte nur lesend und meldete drei Probleme: Wiederblockieren nach
Entblocken, verbleibende Akteurszeilen und die alte 120er-Grenze im privaten Archiv.
Alle drei wurden korrigiert und erneut ausführbar geprüft. Der unabhängige Quellabgleich
steht in `candidate-review-r1/postfix-readonly.safe.json` im Diagnose-Handoff,
SHA256 `db471779dd248ed97a5675e4300cabb00d8517c4ef556056104a6389cab818b2`.
Das ist keine unabhängige Gesamtausführung oder Veröffentlichungsfreigabe.

## Noch offen vor Freischaltung

Der [Aktivierungs- und Betriebsvertrag](../shots-activation-20261130.md) beschreibt
Migrationen vor abhängigen Routen, private Rechte, Worker/Health, Clerk-Subscription,
Rollback ohne Retentionsverlust und die getrennte Konto-Erasure-Integration.
Echte angemeldete Zwei-Konten-/Geräteabläufe, betrieblich besetzte Moderation,
Inhaltsfilter und Store-Abnahme sind offen. Keine neue native Installation,
Gmail-/Teamdatei-/Push-Aktivierung oder bezahlte Verarbeitung aus diesem Kandidaten.
