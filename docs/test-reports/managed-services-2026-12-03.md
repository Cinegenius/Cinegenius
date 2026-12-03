# Länderarbeitsplätze und betreute Angebote · 3. Dezember 2026

Status: unveröffentlichter Kandidat auf `codex/managed-services-20261203`, Basis `f290d68e`. Kein Produktionsschema, keine echten Teamrechte, Anbieterakten, Angebotszuordnungen oder Kundennachrichten verändert. Keine neue KI-Verarbeitung und keine native Installation.

## Bestätigter Auftrag

CineGenius tritt auf Wunsch eines Anbieters als erster Ansprechpartner für Locations beziehungsweise Marktplatzangebote auf. Bestehende Support-Inserate sollen ihre IDs, Adressen, Bilder und Gespräche behalten. Private Anbieterakten ergänzen Kontakte, interne Notizen und den Betreuungsauftrag. Länder können einzeln eröffnet und Mitarbeitenden zugeteilt werden. Hauptadmins haben alle Länder und Rechte; Mitarbeitende ausschließlich ihre zugewiesenen Bereiche.

Markus ergänzt ausdrücklich Firmen-, Profil- und Inseratsprüfungen je zugewiesenem Recht. Dies verleiht keine allgemeinen Adminrechte. Die bisherigen globalen Adminwege bleiben erhalten.

## Bedienung

- Einstieg unter „Mein Bereich“ und im Adminmenü; Arbeitsbereich `/services` ohne öffentlichen Footer.
- Hauptadmins eröffnen Location Service und Marktservice je Land. Zugang erhalten vorhandene, verifizierte und nicht gesperrte Konten über ihre E-Mail-Adresse. Ein Entzug ist auch über die gespeicherte Konto-ID möglich.
- Getrennte Länderrechte für Firmen, Profilverifizierungen, Locations und Marktplatz: Ansehen/Prüfen oder zusätzlich Freigabeentscheidungen. Länderaufgaben lesen den aktuellen kanonischen Länderstand. Unbekannte Länder erscheinen nur bei Hauptadmins.
- Firmenentwürfe sind ausdrücklich als Entwurf gekennzeichnet. Die Profilwarteschlange enthält tatsächliche Verifizierungsanträge; die Inseratswarteschlange tatsächliche offene Moderationszustände. Keine automatische Veröffentlichung.
- Private Anbieterakten mit mehreren Ansprechpartnern, Funktion, E-Mail, Telefon, Sprache, Notizen und Betreuungsauftrag. Erst ein dokumentierter Auftrag erlaubt die Angebotszuordnung.
- Hauptadmins suchen ein bestehendes Inserat und bestätigen seine Zuordnung bewusst. Eigentümer, Medien, Adressen und Veröffentlichung werden dadurch nicht geändert. Eine Umzuordnung prüft die zuvor gelesene Zuordnung und erweitert niemals den Zugriff auf ältere Gespräche.
- Öffentlich steht der zuständige CineGenius-Service als Kontakt. Neue Anfragen gelangen in den zugehörigen Serviceeingang. Ältere, bereits bestehende Gespräche werden nicht umgehängt.
- Anfragen haben Status, interne Notiz und eine übernehmende Person. Antworten laufen im bestehenden Kundenchat unter dem offiziellen Serviceabsender. Kunden sehen keine internen Anbieterakten, Mitarbeitendenprofile oder internen Gespräche.
- Interne Textchats je Service/Land, international und ausschließlich für Hauptadmins. Mitarbeitendenkarten mit Name, Funktion, Sprachen, Ländern und freiwilligem vorhandenem Profilfoto. Bestehende Profil- und Medienprivatsphäre bleibt auch bei dieser Fotoanzeige wirksam.
- Betreuung kann bewusst beendet werden. Neue Anfragen verwenden dann wieder den ursprünglichen Anbieterweg; alte Servicegespräche und Anbieterakten bleiben erhalten. Löscht ein berechtigter Hauptadmin später das Inserat über den bestehenden Adminweg, bleiben die Serviceanfrage und ihr gespeicherter Titel erhalten.

## Umfangsgrenzen

Die betreute Zuordnung umfasst Locations, Requisiten/Equipment und Fahrzeuge. Länder-Moderationsrechte umfassen darüber hinaus die bereits vorhandenen Service- und Tierinserate. Die Servicebearbeitung selbst ändert zunächst Titel und Beschreibung; sie ersetzt keinen vollständigen Preis-/Bilder-/Inseratseditor. Neue Inserate werden weiterhin über die bestehenden Angebotswege angelegt und anschließend bewusst zugeordnet.

Interne Chats unterstützen Text, keine neue Dateiabgabe oder Push-/E-Mail-Automation. Vorhandene Kundenanhänge sind mit erneuter Länderberechtigung lesbar. Teamkommunikation und Aufgaben können aktualisiert und seitenweise geladen werden; kein Echtzeit- oder Ungelesen-Zähler wird behauptet. Der periodische Abgleich betrifft die Zugangsübersicht. Die eigene Teamkarte entsteht erst durch bewusstes Ausfüllen.

## Zugriffs- und Datenvertrag

Die neuen Tabellen sind ausschließlich serverseitig nutzbar; RLS ist aktiv und `PUBLIC`, `anon` sowie `authenticated` besitzen weder Tabellen- noch Funktionsrechte. `p_actor` und `p_admin` stammen aus der aktuellen Serversitzung, niemals aus einer Kundeneingabe. Servicezugehörigkeit, Länderrecht und Entscheidungsrecht werden innerhalb der jeweiligen Datenbanktransaktion erneut geprüft. Gleichzeitiger Rechteentzug wird über Zeilensperren geordnet. Eine Entscheidung kontrolliert zusätzlich den aktuellen Länder- und Datenstand.

Private Listen und Medienantworten sind nicht cachebar. Unberechtigte direkte Links erhalten keine Anbieterakten oder Belege. Öffentliche Serviceinformationen enthalten ausschließlich Serviceart, Land und den technischen Kontaktweg. Unerwartete Fehler der Zuordnungsabfrage fallen nicht auf einen möglicherweise privaten Originalkontakt zurück. Ein tatsächlich noch fehlendes Schema behält vor der Aktivierung das bestehende Verhalten bei.

Die bestehende private Formularablage wird mit aktuellen Serviceberechtigungen und Versionsprüfung wiederverwendet. Kontowechsel verwerfen sichtbare private Ansichten und verhindern eine Antwort im falschen Konto. Entwürfe werden nur beim bewussten Abschluss entfernt. Wiederholte Anfragen und Nachrichten verwenden eindeutige Sendeversuche; ein gleicher Schlüssel mit verändertem Inhalt wird abgewiesen. Auditdaten enthalten Ereignisse und IDs, keine Kontaktinhalte oder internen Notiztexte.

## Migration und Veröffentlichung

In dieser Reihenfolge, erst nach gesonderter Freigabe und aktuellen Produktionsgegenprüfungen:

1. `20261203102753_managed_services.sql`: additive private Service-, Anbieter-, Chat-, Anfrage- und Auditstruktur.
2. `20261203104300_country_review_teams.sql`: Länder-Prüfrechte und die durch bestehende Moderationsfunktionen abgesicherten Entscheidungen.
3. `20261203110717_managed_service_direct_replay.sql`: neuer direkter Anfrage-/Buchungsweg wird atomar auf die aktuelle Betreuung geprüft. Eigene, bereits gespeicherte Nachrichten werden zuvor anhand ihres ursprünglichen Inhalts und Sendeschlüssels bestätigt. Die bestehenden Nachrichtenfunktionen einschließlich späterer Teamprüfungen bleiben bis auf je einen ausdrücklich geprüften Aufruf unverändert. Unerwartete Funktionsdefinitionen stoppen die Migration vollständig.
4. Geprüfter Websitekandidat über den vorgeschriebenen Veröffentlichungsweg.

Die drei Migrationen wurden mit der vorhandenen CLI benannt. Sie enthalten keine automatische Übernahme vorhandener Supportangebote und keine pauschale Einräumung von Mitarbeitendenrechten. Vor Veröffentlichung bestehende Angebots-/Profil-/Firmen-/Nachrichteninhalte, Funktionsrechte und relevante Tabellenrechte binden und danach unabhängig abgleichen. Keine historische Migrationsliste erfinden oder pauschal auffüllen.

Anschließend kann ein Hauptadmin einen Servicebereich eröffnen, private Anbieterdaten ergänzen und konkrete bestehende Angebote zuordnen. Länder und Rechte werden durch explizite Auswahl aktiviert. Alle bisherigen öffentlichen Anbieterwege bleiben für nicht zugeordnete Angebote erhalten.

## Prüfung und Grenzen

Bisher abgeschlossen:

- 80 gezielte Servicefälle: echte lokale SQL-Transaktionen, Rollen-/Länder-/Mediengrenzen, aktuelle Entscheidungsrechte, Umzuordnung, Löschung, Kontowechsel und private Entwürfe.
- Sieben weitere Fälle mit den tatsächlichen bestehenden Nachrichtenfunktionen: exakte Text-/Dateiwiederholung nach Servicezuordnung, veränderte/fremde Anfragen, neue Direktanfragen und Buchungen, Fortsetzung alter Gespräche und unveränderte Funktionsdefinitionen außerhalb der zwei geprüften Ergänzungen. Zusätzlich ein HTTP-Gegenfall zur verlorenen Sendebestätigung.
- 255 angrenzende Admin-, Moderations-, Kontakt-, Nachrichten- und API-Fälle bestanden; 14 weitere Fälle der gemeinsamen Entwurfsablage bestanden. Nach der letzten Routingkorrektur wurden 47 betroffene Anfrage-/Authentifizierungsfälle erneut erfolgreich geprüft. Diese Suiten sind teilweise überlappend und werden nicht zu einer künstlichen Gesamtzahl addiert.
- 54 Komponenten-Browserkonfigurationen mit Chromium/WebKit: Hauptadmin, Servicemitarbeitender und reines Prüfteam bei 393/1280px, alle 17 Sprachen, Entscheidung/Leserecht, Anbieterfehler mit Wiederholung, Entwurfswiederherstellung, Rechteentzug, Kontowechsel, globale Hauptadmin-Ereignisse und Serviceanfrage. Keine horizontale Überbreite oder unerwartete Konsolenfehler.
- 22 gemeinsame Designfälle bestanden. Neuer Servicecode lintfrei; 27 geänderte Bestandsdateien behalten dieselben 24 bereits vorhandenen Lintbefunde, keine zusätzlichen Befunde. Alle 17 Sprachkataloge mit 12.265 Schlüsseln bestanden. Der vollständige konfigurierte Next-/TypeScript-Bau ist mit Exit 0 bestanden: 257,523 Sekunden, 1.802 gebundene Baueingaben unverändert.

Die unabhängige APP-Prüfung fand zwei bestätigte Fälle: Der alte Anfragebereich las nach Transfer einen neuen privaten Angebotstitel, und eine bereits gespeicherte Direktanfrage wurde nach Servicezuordnung nicht mehr bestätigt. Beide Gegenfälle wurden aufgenommen und korrigiert. Anfragen zeigen ausschließlich ihren ursprünglichen Titelsnapshot. Hauptadmins können den gesamten Bearbeitungsverlauf einschließlich globaler Rechte- und Prüfentscheidungen sehen; Mitarbeitende ausschließlich Ereignisse ihres Servicebereichs. Die neue dritte Migration ordnet neue direkte Anfragen atomar dem aktuellen Betreuungsweg zu und erhält bestehende Sendebestätigungen. Die unabhängige Schlussnachprüfung am Patch `4c4231c8d8a6e6fcca05a7889ac513a87fd4471c1bf08fb7c57f489ca43ff9bf` bestätigt beide Korrekturen: 61 Fälle bestanden, einschließlich unveränderter eigener Gegenfälle, getrenntem MX-/DE-/globalem Audit und 19 bestehenden Teamfällen nach Anwendung des neuen Guards. 72 Kandidatdateien und 1.128 Prüfeingaben unverändert. Keine weiteren blockierenden Befunde in dieser begrenzten Prüfung. Bericht: `/srv/cinegenius/handoffs/20261203-managed-services-app-review/final-review/review.md`.

Ein erster Vollbauaufruf endete vor Abschluss mit Exit 143; der eigene verwaiste TypeScript-Prozess wurde vor den Schlussänderungen beendet. Dieser Versuch gilt nicht als bestanden. Ein weiterer Versuch scheiterte wegen vollem Entwicklungsdatenträger (`ENOSPC`). Ausschließlich regenerierbare eigene Build-Caches wurden gelöscht; APP hat getrennt seine eigenen inaktiven Caches bereinigt. Quellen, historische Archive, Belege und native Artefakte blieben erhalten. Der erneute separat protokollierte Schlussbau ist vollständig bestanden, einschließlich TypeScript und Seitenerzeugung; seine 1.802 Eingaben blieben unverändert. Die Reihenfolge gleichzeitiger Sperren wurde an die bestehenden Nachrichten-/Verifizierungsfunktionen angeglichen; ein echter Mehrverbindungs-Stresstest wird nicht behauptet.

Gebundene Originale und spätere Abschlussbelege liegen unter `/srv/cinegenius/handoffs/20261203-managed-services/`. Der tatsächliche Veröffentlichungsstatus bleibt unabhängig von erfolgreichen lokalen Prüfungen unveröffentlicht.

Lokale Datenbankprüfungen verwenden PGlite mit den echten einschlägigen historischen Migrationen und den neuen Migrationen. Browserprüfungen rendern die tatsächlichen Komponenten, die gemeinsame Gestaltung und die bestehende Entwurfsablage gegen isolierte API-/Kontofälle. Das ist kein echter Kundenzugang und keine native Geräteprüfung. Echte Clerk-Anmeldung, produktive Speicherung, zwei physische Geräte, eine produktive Kundenanfrage und tatsächliche Mailzustellung sind nicht durchgeführt oder behauptet.
