# Registrierung und Profileinrichtung am 21. Dezember 2026

## Ausgangspunkt

Die Auswertung im bestehenden EU-Projekt zeigte am 21. Dezember ab 00 Uhr UTC bis rund 15.43 Uhr UTC neun Fehlerereignisse bei den Firmendetails mit drei anonymen Browserkennungen. Fünf Ereignisse stammten aus der E-Mail-Bestätigung mit einer Kennung und eines aus der Bereichswahl. Alle trugen dieselbe allgemeine Fehlerkategorie. Die Daten belegen weder die Ursache eines einzelnen Abbruchs noch die Anzahl dauerhaft blockierter Personen. Die Auswertung umfasst ausschließlich Sitzungen mit Zustimmung. Frühere Fehler lassen sich keinem konkreten Feld nachträglich zuordnen.

## Bedienung

- „Später vervollständigen“ wartet auf die bestätigte Speicherung des privaten Entwurfs und führt dann zur Startseite. Beim erneuten Einstieg über das Dashboard bleibt der gespeicherte Schritt erhalten. Fehlen Voraussetzungen eines früheren Schritts, öffnet sich dieser zuerst. Wird der Entwurf nicht geladen, ist automatisches Speichern gesperrt.
- Bei Firmendetails und Angeboten erscheinen die erforderlichen Korrekturen gemeinsam. Das erste betroffene Feld erhält den Fokus. Bei einem Ortsfeld ohne Land ist die Länderauswahl zuerst an der Reihe. Die Kartenfreigabe bleibt sichtbar. Der optionale Name des Firmenstandorts lässt sich aufklappen.
- Bei genau einem Einstieg über Crew, Talent oder Firma führt „Direkt zur Übersicht“ an der freiwilligen Vorstellung vorbei. Die Abschlussübersicht enthält die gespeicherten öffentlichen Links. Pflichtangaben, bereits eingegebene freiwillige Daten und die ausdrückliche Abschlussaktion werden weiterhin geprüft. Bei Angeboten bleibt „Später“ für das Angebot erhalten.
- Im eingebauten Instagram-Browser gibt es eine Anleitung für Safari oder Chrome. „Kopieren“ überträgt nur die Adresse der Anmeldung oder Registrierung. Rücksprungziele, Parameter und Fragmente werden weggelassen. Bei gesperrter Zwischenablage lässt sich der Link markieren. Die normale Anmeldung, die E-Mail-Bestätigung, die Zustimmung und zusätzliche Sicherheitsabfragen bleiben bestehen.
- Unter Administration → Mitglieder & Anbieter filtert die Zahl der offenen Einrichtungen die vorhandene Liste. Sie zeigt den zuletzt gespeicherten Schritt, sofern bekannt. „Anmeldung und Registrierung prüfen“ fragt ausdrücklich die letzten 24 Stunden bei Clerk ab. Das Ergebnis zählt angefangene Registrierungen mit offenem Bestätigungscode und fehlgeschlagene Anmelde- und Registrierungsversuche nach Fehlergruppe. Die Kategorien umfassen nur die dort gemeldeten Ereignisse. Unvollständige Daten führen zu einer Fehlermeldung. Es erfolgt keine Zuordnung zu privaten Formulareingaben.
- Die freiwillige Analyse beschränkt sich bei einem Feldfehler auf die erste zugeordnete Feldkategorie im jeweiligen Schritt. Der Versandfilter verwirft unbekannte Felder, zusätzliche Ortsnummern und Eingabewerte. Es gibt keine Übertragung der eingegebenen Adressen, Passwörter, Codes, URLs oder Fehlertexte. Bei Ablehnung bleiben die Einrichtungsereignisse ausgeschaltet.

## Grenzen der Prüfung

Angemeldete Vorgänge, Kontowechsel, Wiederaufnahme und Verwaltungsaktionen wurden mit synthetischen Konten geprüft. Die Instagram-Kennung und Zugriffe auf die Zwischenablage waren simuliert. Die Überprüfung des Anbieters lieferte ausschließlich aggregierte Zahlen. Keine echten Registrierungen, Kontoänderungen, Löschungen oder Nachrichten für die Prüfung. Keine Datenbankmigration, keine Änderung der Anmeldeanbieter und kein neues App-Paket. Der separat dokumentierte Startfehler in TestFlight 43 ist damit nicht geklärt.

## Nachweise

- Lokale Fachprüfung mit 1.678 bestandenen Fällen aus 49 Dateien, 22 gemeinsame Designfälle, 29 Dateien ohne ESLint-Befund. Alle 19 Kataloge mit je 14.266 Schlüsseln geprüft.
- Bei der ersten Prüfung wurden ein veralteter Übersetzungsausschluss und ein unübersetzter Fehlertext gefunden. Beides wurde korrigiert. Zwei ältere Testumgebungen wurden an die heutigen Profilabhängigkeiten und die bestätigte Annahme von Löschaufträgen angepasst. Der gesonderte Löschtest prüft die Bereinigung und Wiederholung durch den Hintergrunddienst.
- Ein lokaler Bau endete während der Typprüfung ohne konkrete Fehlermeldung. Die separate Typprüfung und ein neuer vollständiger Bau mit frischem Prüfzwischenspeicher und mehr Arbeitsspeicher bestanden mit identischen 4.278 Eingabedateien. Keine abgeschalteten Prüfungen. Elf anonyme lokale Browserfälle in Chromium und Firefox.
- Isolierte Browserprüfungen mit den aktuellen Komponenten in allen 19 Sprachen. Je 19 Fälle zu Eingabe und Wiederaufnahme, Firmenkorrektur nach Ablehnung und Adminanzeige einschließlich Ausfall und Wiederholung. 44 Fälle für die Instagram-Anleitung einschließlich manueller Kopiermöglichkeit. Die Prüfgruppen überschneiden sich.
- Regulärer geschützter Produktionsbau für `d700c9934a3c999d9bc19594e43789dee7a7852c` über `dpl_ETLmg3zDtpF1KZZv4cbagxTAB2vp`. Die 4278 geprüften Dateien und 44 Umgebungsmetadaten blieben unverändert. Vier Domainzuordnungen geprüft. Direkte Seitenaufrufe auf den beiden .co-Einstiegen.
- 20 öffentliche HTTP-Fälle mit Zugriffsschutz für Profil-, Admin- und Einrichtungsdaten. Sechs Browserfälle für Dashboard, Administration und Profileinrichtung mit Rücksprung zur Anmeldung. Vier weitere Browserfälle mit zwei simulierten Instagram-Einstiegen sowie lokalen Registrierungsfehlern. Es wurde keine echte Registrierung ausgelöst.

Beim Bau war wie bei der Vorversion eine Warnung zu den Startseitenempfehlungen aufgetreten. Bei der öffentlichen Nachprüfung beider .co-Einstiege waren die Abschnitte für Marktplatz, Firmen, Locations, Jobs und Projekte sowie Links zu Firmen und Locations vorhanden.

Die PostHog-Nachprüfung für das Fenster von 15.56.37 bis etwa 15.57.21 Uhr UTC am 21. Dezember zeigte noch keine neuen Einrichtungsereignisse. Die neue Feldkategorie war im Projekt noch nicht beobachtet worden. Ihre Verarbeitung und Filterung sind mit Testdaten geprüft. Eine Aussage zur Abbruchquote ist damit noch nicht möglich. Es wurden keine künstlichen Ereignisse erzeugt.


Prüfbelege auf dem Server unter `/srv/cinegenius/handoffs/20261221-setup-ease/`, Freigabebeleg unter `production/receipt.safe.json`.
