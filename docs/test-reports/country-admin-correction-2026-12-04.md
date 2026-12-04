# Korrektur der Länderadministration · 4. Dezember 2026

Status: lokaler Kandidat auf `d2b810808ec9c676f6020f6c362fb590a692be49`, noch nicht veröffentlicht. Auftrag: falsche Supportkonten, Namen und Zähler korrigieren sowie den gesamten neuen Adminbereich prüfen. Native26 und der aktuelle aktivierte Team-/Kontolöschstand bleiben erhalten.

## Produktionsbefund, nur lesend

Am 4. Dezember wurden 241 normale Supportgespräche mit 109 verschiedenen Mitgliedern gelesen. Bei 239 Gesprächen stammt die letzte Nachricht von CineGenius; bei zwei Gesprächen vom Mitglied. Es gibt keine leeren Gespräche. Die bisherige Katalogfunktion kennzeichnete jedes Gespräch als offene Adminprüfung und verwendete den Themenplatzhalter als Namen. Das ist weder ein Konten- noch ein Registrierungsfehler.

Weitere gelesene Zustände: 82 Firmen ohne private Firmenentwürfe; 118 Inserate (64 freigegeben, 48 durch den Eigentümer veröffentlicht, fünf Entwürfe, ein Alteintrag zur Prüfung); 163 Projektentwürfe (150 abgeschlossen/freigegeben, 13 privat); keine offenen Verifizierungsanträge oder Meldungen. Die 314 Profile und ihre 164 noch nicht verifizierten Personen sind nicht pauschal 164 offene Aufgaben: bereits abgeschlossene Sichtprüfungen werden weiterhin revisionsgebunden berücksichtigt. Sichtprüfung und Verifizierung bleiben unterschiedliche Entscheidungen.

## Korrekturen und geprüfte Bereiche

| Bereich | Verhalten und Prüfgrenze |
| --- | --- |
| Profile und Einrichtung | Vorhandene Sichtprüfung, Verifizierung und unvollständige Kontoeinrichtung bleiben getrennt. Keine zusätzlichen Profile veröffentlicht. |
| Verifizierungen | Nur tatsächlich eingereichte Anträge zählen; bestehende getrennte Leserechte und Entscheidungsrechte bleiben erhalten. |
| Firmen | Ein privater Firmenentwurf ist keine eingereichte Freigabe. Er bleibt unter „Alle“ mit dem Status „Entwurf“ erreichbar. |
| Locations, Marktplatz, Jobs | Echte Moderationszustände einschließlich Eigentümerveröffentlichung und Alteintragsprüfung bleiben erhalten. Nicht offene Einträge heißen nicht mehr pauschal „Geprüft“. |
| Projekte | Eingereichte Entwürfe bleiben prüfpflichtig; veröffentlichte Projekte und abgeschlossene Entwürfe werden nicht erneut als Einreichung gezählt. Länderübergreifende Seriengrenzen bleiben wirksam. |
| News und Organisationen | Externe Informations-/Anmeldelinks sowie der Name der zugehörigen Organisation erscheinen in der Detailprüfung. Quellenrechte und Freigabebedingungen bleiben erhalten. |
| Community | Ein veröffentlichter Beitrag wird als veröffentlicht angezeigt. Erst eine tatsächliche Sichtprüfung erzeugt den entsprechenden Prüfstatus. |
| Meldungen | Der exakt betroffene Eintrag wird mit begrenzten inhaltlichen Feldern angezeigt, etwa der gemeldete Bewertungstext. Die Meldung bestimmt Quelle und Land; keine frei wählbare Ziel-ID und keine privaten Kontaktdaten. Änderungen des gemeldeten Inhalts invalidieren die Entscheidungsrevision. Hauptadmins erhalten zusätzlich den bestehenden direkten Prüfeinstieg für unterstützte Ziele. Gelöschte oder nicht unterstützte Quellen werden ausdrücklich kenntlich gemacht. |
| Support | Profilname oder registrierter Kontoname; bei fehlendem Namen primäre Konto-E-Mail, schließlich ehrlicher Platzhalter. Themenzeile, letzte Nachricht, Absender und Zeitpunkt. Gezählt werden Gespräche, nicht Konten. Nur eine letzte Mitgliedernachricht erzeugt Antwortbedarf; ein expliziter Abschluss gilt nur für die aktuelle Revision. Neue Mitgliedernachrichten öffnen den Fall erneut. |
| Übersicht und Teamrechte | Offene Aufgaben, Verifizierungen, Antwortbedarf und Länder mit Einträgen sind klar bezeichnet. Ungeklärte Länder bleiben bei Hauptadmins. Kein Land und kein Mitarbeiterrecht wird automatisch vergeben. |

Suche, Filter und Seitennummer bleiben bei der Rückkehr aus Details erhalten. Initial-, Listen-, Detail-, Nachrichten- und Rechte-Ladefehler bieten Wiederholen. Explizites Aktualisieren lädt auch geöffnete Details neu; die bestehende Abfrage schützt ungespeicherte Angaben. Nach einer Supportantwort bleiben noch nicht gespeicherte interne Notizen stehen. Schmale Schaltflächen wurden auf mindestens 44 CSS px gebracht. Die ganze private Länderoberfläche erhält dieselbe Analytik-/Aufzeichnungsmaskierung wie der vorhandene Servicebereich.

## Daten- und Rechtevertrag

Die unangewandte Migration `20261204102257_country_admin_queue_correction.sql` ersetzt genau die Katalogfunktion und ergänzt vier interne reine Lesefunktionen. Es gibt keine neue Tabelle, keinen Trigger, keine Datenkorrektur, keine Änderung an bestehenden Tabellenrechten und keine automatische Veröffentlichung oder Nachricht. Die neuen Funktionen sind nur für `service_role` ausführbar, mit festem Suchpfad und `SECURITY INVOKER`. Anonyme und normale Datenbankrollen bleiben ausgeschlossen.

Die Namenssuche lädt ausschließlich zuvor durch aktuelle Länder-/Supportrechte begrenzte Empfänger. Alle Identitätsabfragen sind gebündelt und begrenzt; nach dem Identitätsabruf werden Rechte und aktuelle Gesprächsrevision nochmals überprüft. Kontometadaten, private Clerk-Felder und fremde Profilverknüpfungen erscheinen nicht im Antwortobjekt. Es werden keine neuen personenbezogenen Kopien gespeichert; der bestehende Kontolöschvertrag braucht daher keine zusätzlichen Datenbereiche.

Die Textvorschau einer Meldung ersetzt keine vollständige Bildprüfung. Für zusätzliche Verwaltungsmaßnahmen gelten weiterhin die jeweiligen getrennten Quellenrechte. Ein Länderteam erhält durch eine Meldung keinen allgemeinen Zugriff auf das komplette fremde Konto. Eine unbekannte Zuordnung wird nicht aus Name, Sprache, IP oder Vermutung abgeleitet.

## Nachweise

- 180 gezielte Fach-/API-/SQL-Fälle erfolgreich: aktuelle Berechtigungen, Ländergrenzen, Leser/Entscheider, Supportstatus, neue Nachrichten, Abschlussrevisionen, Namenssuche, Seitennavigation, Projektmoderation, Verifizierung, bestehende betreute Services und Löschbindung. Die zwölf Namens-/Serverdetailfälle nach der Organisationstitelergänzung erneut bestanden, nicht zusätzlich als neue Fälle summiert.
- 44 tatsächliche Komponenten-Browserkonfigurationen mit originalen Komponenten, Formschutz und aktuellem CSS: Chromium/WebKit, 320/393/1280 CSS px, alle 17 Sprachkataloge; alle elf Bereiche, Hauptadmin/Länderleitung/Leser, Suche/Filter/zweite Seite und Zurück, Ladefehler/Wiederholen, aktualisierte Details, unveränderte Eingaben nach Fehlern sowie Rechteentzug. Daten und Entscheidungen ausschließlich synthetisch abgefangen.
- Alle 17 Sprachkataloge und Designregeln geprüft, gezieltes ESLint ohne Befund. Vollständiger regulärer Next-/TypeScript-Bau erfolgreich; alle 2237 erfassten Baueingaben unverändert. Ohne produktive Datenbankkonfiguration nutzt der lokale statische Bau die bekannten Fallbacks. Mit ausschließlich der vorhandenen lokalen Clerk-Konfiguration zusätzlich fünf anonyme HTTP-Gegenproben am gebauten Server bestanden: geschützter Einstieg zur Anmeldung, Verwaltungsaktionen und private Medien abgewiesen. Keine echten Kundensitzungen verwendet.
- Unabhängige APP-Gegenprüfung reproduzierte fünf ursprüngliche Fehler und zusätzlich den zunächst übersehenen Detail-Aktualisieren-Fall. Der endgültige Nachfolger ist ohne verbleibenden konkreten Befund im begrenzten Prüfumfang nachgelesen; vier Aktualisieren- und vier Rückkehrkonfigurationen sowie zwölf reine Namens-/Detailfälle bestanden. Überlappende Läufe werden nicht summiert. Alle 30 geprüften Produkt-/Testdateien sind hashgleich gebunden. Beide Kandidatengenerationen bleiben nachvollziehbar erhalten.

Der erste volle Bau scheiterte an einer veralteten lokalen Abhängigkeitsschicht ohne das bereits auf main hinzugefügte `@vercel/blob`, nicht an einer Rücknahme des aktuellen Appstands. Eine eigene additive Schicht ergänzt ausschließlich die 25 neuen, anhand des aktuellen Locks und SHA512 geprüften Pakete; geteilte Abhängigkeiten, Paketdateien und Lock bleiben unverändert. Keine Installation zusätzlicher Dienste oder kostenpflichtiger Ressourcen. Der erste unkonfigurierte lokale HTTP-Versuch lieferte erwartbar Konfigurationsfehler; nach begrenzter Übernahme nur der bestehenden Clerk-Einstellungen waren alle fünf anonymen Zugriffstests erfolgreich. Der private Testserver wurde beendet und nur regenerierbarer eigener Buildcache entfernt.

Belege: `/srv/cinegenius/handoffs/20261204-admin-overview-correction/`; unabhängige Prüfung unter `/srv/cinegenius/handoffs/20261204-country-admin-independent-review/`. Produktivdaten wurden nur gelesen. Keine Migration, Kundenmail, Freigabe, Länderzuweisung, Rechtevergabe oder native Installation zu Testzwecken. Echter angemeldeter Mitarbeiterdurchlauf, gehosteter Release und physische Gerätebedienung bleiben getrennte Prüfgrenzen.

Abschlussbeleg: `/srv/cinegenius/handoffs/20261204-admin-overview-correction/receipt.safe.json`. Unabhängiger Abschluss: `final-r2/receipt.safe.json`, SHA256 `068c50ce0a7bd8decb70e241a452408e41966b252e1a9972a49fd40496e30641`. Neue Veröffentlichung und Migration stehen noch aus.
