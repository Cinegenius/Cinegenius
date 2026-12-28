# Externe Jobvorschläge im Web

## Startseite und Jobübersicht · 28. Dezember 2026

Die Startseite liest unabhängig von den Mitgliederangeboten die ersten fünf freigegebenen Hinweise in der Reihenfolge von Frist und Kennung. Der Titel öffnet `/jobs/external?job=…`. Beim Öffnen prüft die Datenbank die öffentliche Sichtbarkeit erneut. Ausgeblendete oder abgelaufene Einträge liefern keine Stellendaten. Die vollständige Liste unter `/jobs/external` und der vom Agenten geprüfte Seitenaufbau bleiben erhalten.

Unter `/jobs` fließen die öffentlichen Hinweise in die gemeinsame Suche, Trefferzahl und Blätterfunktion ein. Die Suche umfasst Arbeitgeber, Titel und Ort. Bestätigte Angaben wie Land und bezahlte Tätigkeit werden berücksichtigt. Für die Gewerkeauswahl gleicht die Website schwedische Hinweise aus Platsbanken mit der redaktionell geprüften Liste ab. Quelle und Anzeigenkennung müssen das vorgesehene Format haben. Titel, Arbeitgeber und Stadt müssen genau einem Eintrag entsprechen. Bei fehlender oder mehrdeutiger Zuordnung bleibt die Anzeige in der allgemeinen Liste. Die Website liest dafür keine internen Vorschlagsdaten. Ohne passende öffentliche Daten bleibt die Beschäftigungsart leer. Aus der Frist werden weder Drehbeginn noch Veröffentlichungszeit abgeleitet. Bei gleicher Sortierung ohne Veröffentlichungszeit bleiben die externen Hinweise in Fristreihenfolge. Es gibt keine interne Bewerbung auf externe Stellen. Ein Ausfall der externen Abfrage lässt die Mitgliederangebote verfügbar.

170 Prüfungen zu externen Stellen, Jobdaten, Navigation und Ortssuche sowie sechs gezielte Startseitentests bestanden. Bei der breiteren Prüfung blieben drei ältere Annahmen zu News-Link, Suchziel und Anzahl der Direkteinstiege offen. Am Ausgangsstand `1f998c6b` mit derselben Ergänzung der fehlenden Spotlight-Testkomponente reproduziert. Die Startseitenvorschau wurde in 33 Kombinationen aus Sprache und Breite mit Testdaten geprüft. In der ersten deutschen 320-Pixel-Probe brach die Überschrift innerhalb eines Wortes um. Die Korrektur lässt dort zwei vollständige Zeilen zu. Die Liveprüfung umfasst Auswahl, Rückweg, vollständige Liste, Zuordnung beider externen Links und das Eingrenzen auf Helsingborg mit anschließendem Zurücksetzen. Keine Bewerbung abgeschickt und kein physisches Mobilgerät geprüft. Der Bau meldete zeitweise fehlende Startseitenempfehlungen. Bei der öffentlichen Nachprüfung lieferten beide Adressen jeweils zehn unterschiedliche Locationlinks.

## Automatische Veröffentlichung im Auftrag von Markus · 28. Dezember 2026

Der neue Dienst arbeitet unabhängig von News, Clerk-Agentenkonten und der manuellen Vorschlagsliste. Für diese Liste bleibt die Prüfung durch eine zweite Person erhalten. Der im Entwurf beschriebene reine Einreichungsdienst wird nicht parallel gestartet.

Der erste Adapter sucht bei [Arbetsförmedlingen](https://data.arbetsformedlingen.se/dataset/job-ads/) in JobSearch. Er prüft den CC0-Hinweis für diesen Datendienst bei jedem Lauf. Die Freigabe betrifft einen kurzen Linkhinweis aus geprüften Fakten. Sie umfasst keine Texte oder Bilder der Bewerbungsportale. Das Register in `lib/job-desk-source.ts` verbindet Organisationsnummer, Name, Ort, Beruf, Suchbegriff und erlaubten Bewerbungsweg. Erfasst sind Kulturhuset Stadsteatern, Göteborgs kommun, Stockholms universitet, Helsingborg Arena och Scen und Region Jönköpings län. Keine Weiterleitungen, keine Übernahme von Kontaktdaten und kein Abruf bei Crew United. Die Länderübersicht bezieht sich auf die öffentlichen CineGenius-Verzeichnisse. Ein Land ohne geprüfte Quelle bleibt als Lücke im Tagesbericht sichtbar. Neue Zuordnungen benötigen eine eigene Quellenprüfung.

Der Timer `cinegenius-job-agent.timer` startet den Serverdienst täglich um 08:00 Uhr in Europe/Berlin und holt verpasste Läufe nach. Der Dienst nutzt die lokale Benutzersitzung mit dauerhaftem Systemdienst, eine Dateisperre und einen eigenen Signaturschlüssel. Die Recherche erhält weder Datenbankzugang noch Adminrechte. `node scripts/job-agent/run.mjs` läuft nur lesend. Der Dienst verwendet `--publish` und protokolliert in einem privaten Verzeichnis ausschließlich Zeit, Kennungen, Länder, Zähler und Ergebnis. Die Abfrage laufender Stellen schließt bereits veröffentlichte Einträge auch nach dem Verschwinden aus Suchergebnissen ein.

Die Website akzeptiert unter `POST /api/job-desk` eine kurz gültige Signatur für den festgelegten Auftrag. Die Recherche liefert nur Stellenkennung und Prüfsumme. Die Website holt die Angaben erneut und vergleicht sie. Nur bei Übereinstimmung mit dem Quellenregister gilt die automatische Freigabe. Die Migration `20261228164000_job_desk_publisher.sql` protokolliert Einreichung und Regelentscheidung getrennt in einer Transaktion. Zulässig sind nur neue Datensätze. Frühere Vorschläge, Ablehnungen und Widerrufe bleiben unangetastet. Wird die Anzeige entfernt oder ändern sich die geprüften Angaben, wird der bisherige automatische Hinweis ausgeblendet. Ein Netzfehler führt zum erneuten Versuch. Spätestens nach 36 Stunden ohne bestätigte Prüfung, am Ende des schwedischen Fristtags oder bei Ablauf der Quellenfreigabe verschwindet der Hinweis. Der Dienst kontrolliert anschließend beide Links zusammen auf der öffentlichen Seite.

Für den Betrieb müssen die öffentliche Anzeige, `JOB_DESK_PUBLISH=se-jobsearch-v1`, eine gültige UTC-Frist `JOB_DESK_SE_UNTIL` sowie `JOB_DESK_SIGNING_KEY` in der Produktionsumgebung gesetzt sein. Der Schlüssel bleibt außerhalb des Projekts. Zum Anhalten Timer und Dienst stoppen. Für einzelne Korrekturen im Adminbereich ausblenden oder widerrufen. Bei Entzug der Quelle alle betroffenen Hinweise dort sofort sperren, die Freigabe entfernen und die Website über den geschützten Ablauf aktualisieren. Die vorhandenen Daten und das Protokoll bleiben erhalten. Eine Änderung von `EXTERNAL_JOB_NOTICES_ENABLED` betrifft auch manuell freigegebene Stellen.

### Abnahme am 28. Dezember 2026

Beide .co-Einstiege lieferten den geprüften Webstand `d275e456`. Der aktivierte Serverdienst hat beim ersten Start um 17:46 Uhr Berliner Zeit sechs Treffer gefunden und fünf nach unabhängiger Prüfung automatisch veröffentlicht. Auf der Website waren alle fünf Stellen mit beiden Zieladressen sichtbar. Die Datenbank bestätigte fünf Einreichungen und fünf Regelentscheidungen. Unsignierte Anfragen wurden abgewiesen. Die redaktionellen Zugänge bleiben geschützt. Der erste zeitgesteuerte Start ist für den 29. Dezember um 08:00 Uhr vorgemerkt. Die jetzige Quellenfreigabe gilt bis zum 29. Dezember 2027 um 00:00 Uhr Berliner Zeit. Vorher die Quelle erneut prüfen und die Laufzeit bei bestätigter Grundlage verlängern.

Die isolierte Prüfung umfasste auch Wiederholung, Widerruf, Friständerung, Quellenverlust und Sperre. Die erste lokale Typprüfung erreichte die Speichergrenze, eine weitere fand in der älteren Arbeitskopie fehlende Abhängigkeiten. Mit den zum Webstand passenden Abhängigkeiten und generierten Routentypen bestanden die vollständige Typprüfung und der gehostete Produktionsbau. Der Bau meldete vorübergehend fehlende Startseitenempfehlungen. Anschließend lieferten beide Startseiten jeweils zehn unterschiedliche Locationlinks. Die Gastprüfung in Chromium bei 390 und 1440 Pixeln umfasste die fünf Karten, beide Links pro Karte, den Rückweg und den geschützten Adminbereich. Keine Bewerbung abgeschickt. Interner Nachweis unter `/srv/cinegenius/handoffs/20261228-job-agent-publish/receipt.safe.json`.

## Bisheriger Stand der manuellen Job-Redaktion · 28. Dezember 2026

Für die öffentliche Rubrik unter /jobs/external gilt EXTERNAL_JOB_NOTICES_ENABLED=1. Die zweite Person im Adminbereich entscheidet über die Anzeige jedes einzelnen Hinweises. Der technische Zugang für die automatische Einreichung bleibt deaktiviert. Die Migration 20261228111500_job_desk_context.sql ergänzt drei optionale interne Felder. Für Agenteneinreichungen sind trade als bestehende Gewerk-ID, language als Sprachcode und review_note als kurze Prüfnotiz erforderlich. Dazu kommen ein Beleg für link oder granted und eine höchstens 24 Stunden alte Prüfung. Die öffentliche Spaltenliste bleibt unverändert. Der [Entwurf](job-desk-draft.md) dokumentiert noch offene Voraussetzungen des Dienstes und geplante Filter.

## Historischer Erstbetrieb am 28. Dezember 2026
 Der [Adminbereich](https://www.cinegenius.co/admin/job-proposals) und die Datenbank sind live. Die öffentliche Ausgabe und der Zugang für ein eigenes Agentenkonto bleiben aus. Bei der Veröffentlichung wurden keine echten Vorschläge eingereicht.

Webstand `5746a89d` mit Deployment `dpl_2Azffj6qRCwzJGt7mHkijbduizP8`. Nach einem Abbruch am Arbeitsspeicherlimit bestand der vollständige Neubau ohne Cache. Beide .co-Einstiege, 39 geänderte Dateien, die Gastweiterleitung mit Rückweg, die gesperrten Schnittstellen sowie die Jobsuche bei 390 und 1440 Pixeln wurden geprüft. Die Datenbankprobe mit Testdaten wurde zurückgerollt. Nach der Migration bestanden sechs REST-Zugriffsprüfungen. Löschschutz und Wiederherstellungsvorgaben wurden geprüft. Keine echte Adminentscheidung als Test. Beleg unter `/srv/cinegenius/handoffs/20261228-job-proposals-live/receipt.safe.json`.

## Redaktion

Unter „Inserate“ führt „Jobvorschläge“ zu `/admin/job-proposals`. Redaktion und Agent reichen jeweils nur zur Prüfung ein. Ein anderes berechtigtes Administratorkonto prüft Originalquelle, Arbeitgeber, Vergütung, Bewerbungsziel, Frist und Veröffentlichungsrecht. Die Entscheidung erfordert eine Begründung, die Freigabe zusätzlich eine ausdrückliche Bestätigung. Fehlt die Erlaubnis, ist bei der Freigabe ein interner Nachweis erforderlich. Nur eine Belegreferenz eintragen, keine Mailinhalte oder persönlichen Kontaktdaten.

Zulässig für die Prüfung sind offizielle Arbeitgeber, Produktionsfirmen, Studios, Akademien, Verbände, deren beauftragte Bewerbungsportale und freigegebene Feeds. Crew United bleibt ausgeschlossen. Eine Teilen-Funktion oder eine versandte Anfrage belegt keine Zustimmung. Auch „Nur Kurzhinweis mit Link“ muss die Redaktion prüfen und begründen. Bei Unsicherheit auf „Freigabe erforderlich“ belassen. Die technische Prüfung kann weder die Rechtslage noch den Empfänger oder Weiterleitungen eines Links bestätigen.

Die Übersicht „Alle“ enthält auch abgeschlossene Fälle. Ablehnung, Ausblenden und Widerruf werden protokolliert. Bei Änderungen einen alten Vorschlag erst abschließen und bei Bedarf neu einreichen. Nach dem letzten Fristtag in UTC verschwindet der Eintrag aus der öffentlichen Abfrage. Die Protokollierung erfolgt mit dem Ablaufdienst oder bei der nächsten erfolgreichen Einreichung. Keine bestehenden Mitgliederinserate oder internen Bewerbungen werden geändert.

## Einreichung

`POST /api/job-proposals` benötigt eine angemeldete Sitzung eines ausdrücklich zugelassenen Agentenkontos, einen erlaubten Website-Ursprung und JSON. Administratoren verwenden die separate Route `/api/admin/job-proposals` mit zusätzlicher Passwortprüfung. Ein Agentenkonto erhält dort auch bei doppelter Rollenzuordnung keinen Zugriff. Niemals einen Datenbankschlüssel an den Agenten geben.

| Eingabe | Bedeutung |
| --- | --- |
| title, employer, city, country | Eigene kurze Rollenbezeichnung, Arbeitgeber, Arbeitsort und Ländercode mit zwei Buchstaben |
| source_url, source_key | HTTPS-Originalquelle und, falls vorhanden, stabile Stellen-ID |
| apply_url | HTTPS-Link zur tatsächlichen Bewerbung beim Arbeitgeber oder seinem beauftragten Portal |
| pay | paid, unpaid oder unknown |
| permission, evidence | required, link oder granted. Bei granted ist eine Belegreferenz erforderlich |
| last_checked_at, deadline | Tatsächliche Prüfung als UTC-Zeit mit Z und bestätigte Frist als JJJJ-MM-TT. Bei ungeklärter Frist weiter recherchieren |

Keine weiteren Felder einreichen. Der Server setzt Urheber, Herkunft und Status. Eine erfolgreiche Einreichung liefert 201 und pending. Ungültige Eingaben ergeben 400. Die aktive Originaladresse, eine Stellen-ID derselben Quelldomain oder dieselbe Kombination aus Arbeitgeber, Rolle, Ort, Land und Frist ergeben bei Wiederholung 409. Die Redaktion entscheidet mit der aktuellen Revision. Parallel geänderte Vorschläge neu laden.

## Betrieb und noch nicht aktivierte Funktionen

1. Die Migration `20261228102500_external_job_proposals.sql` wurde angewendet. Auf diesem System ist pg_cron nicht installiert. Abgelaufene Stellen fallen sofort aus der öffentlichen Abfrage. Das Ablaufprotokoll wird bei der nächsten erfolgreichen Einreichung ergänzt. Ein zeitgesteuerter Aufruf von `expire_job_proposals()` ist nicht eingerichtet.
2. Für den Agenten nur ein dediziertes Konto ohne Adminrechte in der serverseitigen Liste `JOB_PROPOSAL_AGENT_USER_IDS` hinterlegen. Ohne Eintrag ist die Agenteneinreichung gesperrt. Die Redaktion kann manuell einreichen.
3. Die öffentliche Seite `/jobs/external` und der Verweis unter Jobs bleiben ohne `EXTERNAL_JOB_NOTICES_ENABLED=1` ausgeschaltet. Vor der Freischaltung alle bereits genehmigten Einträge nachprüfen. Bei aktivierter Anzeige macht eine manuelle Freigabe den Eintrag direkt sichtbar. Nur kurze Angaben, Originalquelle und externer Bewerbungslink werden ausgegeben.

## Prüfstand

167 Tests für Jobdaten, Rechte, Bewerbungen, Moderation und isolierte Datenbankabläufe, 22 Designprüfungen und 24 Sprachkataloge bestanden. TypeScript und die statische Prüfung der neuen Produktdateien bestanden. Beide Ansichten in Chromium mit Beispieldaten bei 320 Pixeln in allen 24 Sprachen sowie auf Deutsch, Englisch und Arabisch bei 390 und 1440 Pixeln geprüft. Eingabe, Pflichtbeleg und Entscheidung auf Deutsch mit simulierten Antworten geprüft.

Die Sitzung, HTTP-Antworten und Daten des Browsers waren simuliert. Datenbanktests liefen separat in PGlite. Die zusätzlichen Liveprüfungen sind oben dokumentiert. Kein physischer Gerätetest oder nativer Release. Die Prüfung betrifft keine konkrete Erlaubnis eines Arbeitgebers.
