# Postfach nach Sitzungswechsel · 9. Dezember 2026

Status: **veröffentlicht** als `fe1579c8`, Deployment `dpl_85aooGwWPPai56WbnGu4bKNb3fav`; lokale und anonyme Live-Prüfung abgeschlossen.

## Anlass und Befund

Sven von FFF Filmcatering meldet unter Chrome auf dem MacBook, dass ungelesene Unterhaltungen beim Anklicken nicht öffnen. Markus beauftragt, die Nachrichten insgesamt funktionsfähig zu machen. Gezielte lesende Kontoprüfung: Konto vorhanden, bestätigte E-Mail, nicht gesperrt, zwei aktive Supportgespräche mit gültiger Mitgliedschaft; eines ungelesen. Keine Nachrichteninhalte gelesen oder Lesebestätigungen ausgelöst. Private Identifikatoren liegen ausschließlich im eingeschränkten Operatorbeleg.

Im abgefragten zweistündigen Vercel-Requestfenster sieben erfolgreiche Listenzugriffe, kein Detailabruf. Die fünf Mac-Chrome-Anfragen in diesem Fenster lassen sich nicht sicher dem meldenden Mitglied zuordnen. Das ist ein Hinweis, kein Beweis seines konkreten Browserzustands.

Tatsächliche lokale Next-Produktionsfixture mit importiertem `AuthSessionBoundary`, `FormDraftProvider`, `MessagesContent`, `AppChrome` und echten History-/SearchParams-Hooks: direkte und clientseitige Einstiege funktionieren. Nach Sitzungswechsel ändert der Klick die URL, ruft aber keinen Gesprächsverlauf ab und öffnet keinen Chat. Der Fehler ist damit unabhängig von echten Kundennachrichten reproduziert.

## Korrektur

Der Entwurfsschutz stellte beim Unmount ungeprüft seine vorherigen Historymethoden wieder her und entfernte dadurch eine später von Next installierte Routerintegration. Nach dem kontogebundenen Neuaufbau blieben URLänderungen für `useSearchParams` unsichtbar.

Die Bereinigung stellt nur noch ihre eigenen aktuell installierten Methoden zurück. Ein weiterhin vom Router referenzierter alter Wrapper wird inaktiv und reicht Aufrufe unverändert durch. Der neue Guard übernimmt die vorhandene echte Historyposition. Keine künstlichen Verlaufseinträge; Kontoisolation, Entwurfsschutz, Mitgliedschaftsprüfung, Lesestatus, APIs und Versandverträge bleiben erhalten.

Änderungsumfang: eine Produktdatei `contexts/FormDraftContext.tsx`, sieben neue Lebenszyklus-Regressionsfälle. Keine Datenmigration, Dienstkonfiguration, Rechteänderung oder native Änderung. Keine Kundenmail und keine echten Testnachrichten.

## Belege

`/srv/cinegenius/handoffs/20261209-message-opening/` enthält lesende, datensparsame Kontozusammenfassung, private Requestbelege, Vorher-/Nachher-Fixtures, Regressionstests und Bauprotokolle. Alte Tests gegen den unveränderten Ausgangscode: vier der sieben neuen Fälle schlagen fehl; mit der Korrektur alle sieben bestanden. Die tatsächliche Next-Fixture bestätigt anschließend direkte, clientseitige und Sitzungwechsel-Einstiege.

Der erste breite Testaufruf fehlte der vorhandene Projekt-Testloader; sieben Dateien scheiterten vor Ausführung an Erweiterungs-/Aliasauflösung. Folgeaufruf verwendet unverändert `scripts/register-test-aliases.mjs`. Frühere Fixture-/Harnessfehler (Server noch nicht gestartet, Textselektor traf Eingabewert vor Sendeabschluss, mobile ausgeblendete Liste aus Rollenabfrage ausgeschlossen) bleiben getrennt erhalten; keine Produktänderung daraus.

## Grenzen

Browserfixture mit synthetischen Konto-/APIantworten; kein Nachweis echter Clerk-Anmeldung, tatsächlicher externer Zustellung oder Bedienung auf Svens MacBook. Geschützte APIs, SQL-Lesestatus, Gruppenbeitrittsgrenzen, Anhänge, Idempotenz und bestehende native Nachrichtenzugänge werden ergänzend in ihren bisherigen Fachtests geprüft. Browserdarstellung ist keine physische Geräte-/native Abnahme.

PostHog bleibt wegen fehlendem `action:read` unzugänglich; keine neue Erfassung und täglicher Websiteagent weiterhin aus. Die neue Website-Navigation ist unabhängig davon bereits als `70742da8` veröffentlicht.

## Abschließende Fach- und Browserprüfung

- `tests-final.log`: **295 Fälle in 26 Dateien bestanden**, einschließlich sieben neuer Lebenszyklusfälle. Bestehende API-/PGlitefälle prüfen Supportantworten, aktuelle Mitgliedschaft, Gruppenbeitrittsgrenzen, private Dateien, fehlende Berechtigung, idempotenten Versand, Mikrosekunden-/UUID-Paginierung und kontogebundene Entwürfe. Die API-/Datenbankfälle verwenden lokale Fixtures, keine Kundendaten.
- `negative-control/tests.log`: unveränderte Produktquelle lässt vier der sieben neuen Fälle scheitern (drei unabhängige Grundfälle bestehen).
- `browser/results.json`: **34 tatsächliche Chromium-Konfigurationen**, alle 17 Sprachen bei 1440 und 393 Pixeln. Gebaute Next-Fixture mit echten URL-/History-Hooks und kontrollierten API-/Clerk-Antworten. Öffnen nach wiederholtem Sitzungswechsel, direkte/Support-/Gruppenunterhaltung, Antworten, Datei anhängen, fehlgeschlagener Verlauf mit Wiederholung, fehlgeschlagener Versand mit erhaltener Idempotenz, Lesestatus, Browser-Zurück/Vorwärts, gescheiterte Entwurfssicherung/„Bleiben“ und Entfernen alter Inhalte bei Kontowechsel bestanden. Keine Seitenfehler; absichtlich injizierte APIfehler sind Teil dieser Fälle.
- 22 bestehende Designfälle und gezieltes ESLint bestanden. Kein Text-/Gestaltungswechsel; bestehende Lokalisierungen bleiben erhalten.

Die Fixture enthält den tatsächlichen Nachrichtenbereich, aber kontrollierte Anmeldesignale/APIantworten; die externe Konto-Kopfleiste und Mailzustellung sind damit nicht als echte Anmeldung geprüft. Frühe Screenshots hatten ein fehlendes Fixture-Supporticon; Originaldatei zur Fixture ergänzt, keine Produktbildkorrektur nötig.

Die zusätzliche tatsächliche Chromium-Konfiguration bei 320×560px besteht denselben gesamten Ablauf (`browser-small/results.json`); Screenshots zeigen erreichbare Rück-, Anhang- und Sendeaktionen, vollständiges Eingabefeld und das erhaltene Supportlogo. Damit 35 abschließende Browserkonfigurationen, keine neue Darstellung implementiert.

Der erste vollständige lokale Bau fand drei TypeScriptfehler am impliziten `this` der neu benannten Historymethoden. Ausschließlich `this: History` ergänzt; vor/nach erzeugtes JavaScript bytegleich (`type-correction.safe.json`). Alle 295 Fachfälle und 35 Browserkonfigurationen bleiben damit an denselben Laufzeitcode gebunden; sieben Lebenszyklusfälle und ESLint zusätzlich am finalen Quelltext geprüft. Erster Bau unter `build-first/` erhalten; abschließender vollständiger Bau separat.

Abschließender vollständiger lokaler Next-/TypeScript-Bau **Exit 0**, 126.705 Sekunden, 3436 unveränderte Eingaben (`build-result.json`). Lokale statische Datengewinnung meldet fehlende Supabase-Konfiguration; daraus wird keine Inhalts-/Live-Abnahme abgeleitet. 17 Kataloge mit 12.900 Schlüsseln bestanden.

## Postfach nach Sitzungswechsel · 9. Dezember 2026 · veröffentlicht

Nach Markus’ ausdrücklichem „Ja, jetzt live stellen“ veröffentlicht: Runtime `fe1579c8` / Deployment `dpl_85aooGwWPPai56WbnGu4bKNb3fav`, Abschluss 11:49:13 UTC. Nachgestellter Fehler: nach Sitzungswechsel änderte der Chatklick nur die URL, ohne den Gesprächsverlauf zu laden. Der Entwurfsschutz erhält jetzt die bestehende Routerintegration und reicht Aufrufe aus ausgebauten Guards unverändert durch. Kontoisolation, tatsächliches Zurück, Entwürfe und die neue Gruppennavigation bleiben erhalten.

295 Fachfälle, 35 tatsächliche Chromium-Konfigurationen über 17 Sprachen, 22 Designfälle und ESLint bestanden. Abschließender vollständiger lokaler Next-/TypeScript-Bau Exit 0/126,705 Sekunden; regulärer gehosteter Produktionsbau Exit 0/120,929 Sekunden. Alle 3436 Eingaben und 42 Umgebungsmetadaten unverändert. 18 Live-HTTP-Fälle, ausgelieferter korrigierter Historyguard und vier anonyme Chromium-Konfigurationen bei 393/1280px auf beiden .co-Einstiegen ohne Seiten-/Konsolenfehler bestanden. Erste Typ-, Testloader-/Fixture- und zu breite Live-E-Mail-Selektorfehler separat erhalten; kein zweiter Deploy.

Keine Migration, Kundenmail, echte Testnachricht, Rechte-/Kundendatenänderung oder native Installation. Svens Konto lesend als vorhanden/nicht gesperrt mit zwei Supportgesprächen bestätigt, keine Nachrichtentexte gelesen. Echte angemeldete Live-Bedienung/Svens MacBook, WebKit und physische Geräte separat; .de nur Provider-READY-Metadatum. PostHog weiterhin ohne `action:read`, keine neue Erfassung, täglicher Agent aus. [Prüfbericht](message-opening-2026-12-09.md). Beleg: `/srv/cinegenius/handoffs/20261209-message-opening/production/receipt.safe.json`.

Frische Produktionsbelege: `production/deploy-exit.safe.json`, `after.safe.json`, `http.safe.json`, `assets.safe.json` und `live-browser.safe.json`. Der erste Live-Harness fand sowohl Anmelde- als auch Newsletter-E-Mail-Feld; ausschließlich den Selektor auf `#sign-in-email` begrenzt. Alle vier Abläufe danach bestanden; Produkt und Deployment unverändert. Die tatsächliche angemeldete Kommunikation ist in den lokalen Komponenten-/API-/SQL-Fixtures geprüft, nicht als echte Kundenkommunikation ausgeführt.
