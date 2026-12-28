# Externe Jobvorschläge im Web

## Job-Redaktion · 28. Dezember 2026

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
