# App-Präsentation und Einreichung · 7. Dezember 2026

## Auftrag und Umfang

Markus hat die Laptop-/Handyvorschau B mit „ok passt“ gewählt und anschließend ausdrücklich „stell live“ beauftragt. Der historische Smart-Entwurf vom 17. November gehört nicht zu diesem Auftrag. Die veröffentlichte Website bleibt die Basis; der separate App-Chrome-Zweig und native Quellen sind ausgeschlossen.

- `/inserat` bietet „App vorstellen“ und öffnet `/apps/manage?create=1`. Der genaue Rückweg bleibt bei der Anmeldung erhalten. Normale Verwaltung und Adminprüfung starten weiterhin in ihrer Liste; Speichern/Abbrechen entfernt den Erstellungsparameter.
- Appdetails: kompakter gemeinsamer Kopf, vorhandene horizontal scrollbare Bilderreihe, Anklicken öffnet die bestehende Großansicht mit Vor/Zurück, Wischen, Escape und Fokus-Rückkehr. Vollständige Bilder, bestehende Medienrechte und private Review-URLs bleiben erhalten.
- Beschreibungen: Fett, Überschriften, Aufzählungen und nummerierte Listen mit Vorschau. Überschriften bilden dezente farbige Abschnitte; vorhandener Text wird nicht überschrieben. HTML und Linksyntax bleiben escaped Text. Explizite Listennummern werden erhalten. Grenze weiterhin 6000 Zeichen.
- Der Anbietername verlinkt das ausdrücklich zugeordnete vorhandene Personen-/Firmenprofil. Ohne Zuordnung, Sichtbarkeit oder aktuelle Firmenrechte bleibt der Name Text. Server prüft freigegebene Apprevision, Kontosperre/Löschzustand, aktuelle Firmenrechte/Veröffentlichung und persönliche Privatsphäre einschließlich Blockbeziehungen. Nur die erlaubte Zieladresse gelangt zum Browser; keine private Zuordnung oder neue Browser-Datenbankrechte.
- Eingaben bleiben in der bestehenden privaten kontogebundenen Entwurfssicherung. Ein Validierungsfehler in der Beschreibung öffnet/fokussiert das Eingabefeld auch aus der Vorschau.
- Keine neue Datenbankmigration, Bestandsdatenkorrektur, Medienumhängung, Rechte-/Flagänderung, Nachricht oder native Installation.

## Prüfungen

Belege: `/srv/cinegenius/handoffs/20261207-app-inserat-entry/`.

- 65 Fachfälle zu Katalog/API/Entwurf/Medien/Dialog und Anbieterberechtigungen bestanden. Die neun Anbieterprüfungen enthalten mehrere Gegenfälle (fehlend/privat/entzogen/gesperrt/Fehler/veraltete Revision) und wiederholte Aufrufe nach Sichtbarkeitsentzug.
- 18 zusätzliche Formatfälle bestanden: Unicode, Absätze, escaped HTML, Fett-Umschalten, Mehrzeilenauswahl, Überschriften, Listen und explizite Nummerierung.
- 20 tatsächliche Komponenten-Konfigurationen mit synthetischen Konten/Antworten bestanden: Chromium/WebKit 320/1280 px für Erstellung, Speichern, private Wiederherstellung, Kontowechsel, Browser-Zurück, Galerie, Fokus, Review-Medien und Abmeldung; weitere 16 Sprach-Einstiege bei 393 px. Zusätzlich 17 Sprach-/Darstellungskonfigurationen bei 393 px bestanden: Editorbedienziele, Seitenbreite, formatierte Abschnitte und Bildgroßansicht. Diese Zahlen überschneiden sich nicht mit den 20 vorherigen Konfigurationen.
- Gezieltes ESLint, 22 Designprüfungen und 17 Sprachkataloge mit 12763 Schlüsseln bestanden. Die Inseratdatei behält ihre drei vorbestehenden ESLint-Fehler und drei Warnungen; Vergleich der Ausgangs-/Endmeldungen gebunden.
- Acht vorbestehende Fälle in `inserat-save-recovery.test.mjs` scheitern auch mit unveränderten origin/main-Quellen am alten Testloader. Sie sind ausdrücklich nicht als bestanden gezählt. Frühere lokale TLS/Browser-/Fixture-/Navigationswartefehler sind in den Originalbelegen erhalten; korrigierte Komponentenläufe bestehen.
- Vollständiger lokaler Next-/TypeScript-Bau: Exit 0/174,82 Sekunden, 3380 unveränderte Eingaben. Unabhängige APP-Nachlese: 26 weitere Providerfälle mit tatsächlicher Datenschutzprüfung und acht Browserkonfigurationen in Chromium/WebKit bei 320/393 px, jeweils Website-/App-Erscheinungsbild, bestanden. 30 finale Quellen sowie Prüforiginale gehasht nachgelesen; kein verbleibender konkreter Befund. Die tatsächliche Veröffentlichung ist unten separat belegt.

## Betrieb und Grenzen

PostHog vor der Veröffentlichung lesend abgefragt: im Sieben-Tage-Fenster keine erfassten `$pageview` mit `$pathname` enthält `/apps`. Keine neue Messung; daraus folgt weder erfolgreicher noch fehlgeschlagener Betrieb. Die Nachherprüfung ergibt dieselben Nullwerte; daraus folgt weiterhin kein Nachweis einzelner Bedienabläufe.

Lesender Produktionsdatenbankcheck: zwei Katalogeinträge, beide freigegeben, davon einer mit veröffentlichter Firmenzuordnung; bestehende private Funktionen nur für Servicezugang ausführbar. Keine Konten oder Daten zum Testen verändert. Echte angemeldete Kundeneinreichung, reale Uploads und physische iPhone-/Android-Bedienung bleiben separat. .de-Aliasmetadaten sind kein TLS-/DNS-Erreichbarkeitsnachweis.


## Tatsächliche Veröffentlichung und Liveprüfung

Am 7. Dezember 2026 um 12:02 Uhr MEZ abgeschlossen: Runtime `943283777026509319246e25af1944ebf489f181`, Deployment `dpl_Ba9awnxt4tTDMYabfyGkfBcp19tD`. Sauberes main = origin/main = tatsächlicher Remotehauptstand, Identitäts-/Projektprüfung und unveränderte 3380 Baueingaben vor und nach dem regulären `npm run deploy:production`. Vollständiger gehosteter Next-/TypeScript-Bau bestanden; Veröffentlichungsaufruf Exit 0 nach 145,429 Sekunden. Alle 42 Umgebungsmetadaten bleiben gleich.

14 lesende Live-HTTP-Fälle auf www/apex von cinegenius.co bestanden: neue ausgelieferte Version, Appkatalog und beide Apps, geschützte Inserat-/Verwaltungs-/Prüfeinstiege sowie genauer Anmelderückweg für `create=1`. Sechs anonyme Chromium-/WebKit-Konfigurationen bei 320/393/1280 px bestanden: Originalbilderreihe, zweites Bild öffnen, Bildwechsel, Tastaturfokus, Escape, Rückkehr/Scrollfreigabe, tatsächliches öffentliches CINEside-Firmenprofil samt Zurück und Anmeldeformular. Keine Seitenfehler in den abschließenden Konfigurationen.

Der erste WebKit-Liveversuch scheiterte vor jeder Websiteantwort an fehlender lokaler GIO-TLS-Moduleinbindung. Die vorhandenen TLS-Module wurden ausschließlich für den Testprozess eingebunden; keine Zertifikatsumgehung, neue Abhängigkeit, Produktänderung oder zweite Veröffentlichung. Die drei erfolgreichen ursprünglichen Chromium-Konfigurationen sind erhalten; nur WebKit wurde anschließend ausgeführt. Originale unter `production/initial-webkit-tls/`, getrennte WebKit-Ergebnisse und zusammengeführter Abschlussbeleg.

PostHog nach Veröffentlichung erneut mit derselben rein lesenden vorhandenen Abfrage geprüft: weiterhin keine erfassten App-Seitenaufrufe. Keine neue Messung, Änderung der Einwilligung oder Erfolgsannahme. Vier Alias-READY-Metadaten zeigen die neue Version; öffentliche .de-Erreichbarkeit wurde nicht bestätigt. Echte angemeldete Erstellung/Uploads bleiben durch synthetische lokale Komponentenfälle abgegrenzt, keine Kundendaten zum Testen geändert. Kein neuer nativer Stand oder separater App-Chrome-Port.

Abschlussbeleg mit Originalhashes: `/srv/cinegenius/handoffs/20261207-app-inserat-entry/production/receipt.safe.json`.
