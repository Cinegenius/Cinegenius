# Bildkommentar-Rechteprüfung · 8. Dezember 2026

## Umfang und Ausgangsstand

Markus hat die Sicherheitskorrektur und anschließend mit „stell live“ die Veröffentlichung beauftragt. Grundlage ist der aktuelle Hauptstand `d1898ee9e6fc18f28c9fc9806786826e7245b77c`; gegenüber dem bisherigen Produktionsstand `4fe83246` enthält dieser vor der Korrektur nur Dokumentationsänderungen. Der ältere, stark veränderte Serverarbeitsbaum wird nicht veröffentlicht.

Der aktuelle Stand sperrt die frühere öffentliche Profilübernahme bereits und liefert alte Personenseiten ohne personenbezogene Abfrage als nicht gefunden aus. Diese Sperren bleiben bestehen. Ergänzt wird ausschließlich die fehlende bildbezogene Zugriffskontrolle der Profilbildkommentare.

## Verhalten

Vor Lesen und Schreiben prüft der Server die aktuellen Profilrechte, die genaue Zuordnung des Fotos, explizite Privatmarkierungen und bei geschützten Medien zusätzlich die kanonische Referenz und das aktuelle Ursprungsrecht. Ein doppelter Portfolioeintrag hebt eine Privatmarkierung nicht auf. Fehler bei der Berechtigungsprüfung verweigern den Zugriff. Ghost, beidseitige Sperren, Eigentümerrechte und akzeptierte Freundschaften verwenden die vorhandenen Verträge. Kommentare ausgeblendeter Autoren liefern keine Identität aus. Antworten sind privat und dürfen nicht zwischengespeichert werden.

Keine Migration, Umgebungs-/Workeränderung, neue Datenerhebung, Anbieterübertragung oder Änderung der 17 Sprachkataloge. Bestehende lokalisierte Fehlermeldungen werden wiederverwendet. Die Korrektur setzt die vorhandene Zielgruppen-/Medienregel durch; sie führt keinen neuen Einwilligungszweck ein. Keine native Installation oder Geräteabnahme.

## Belege vor Veröffentlichung

- Neue Fälle reproduzieren die fehlende Bildzuordnung/Privatmarkierung auf dem unveränderten aktuellen Hauptstand.
- 25 gezielte Kommentar-/Profil-/Identitätsfälle sowie drei Fälle zu Einwilligung, gesperrter Altübernahme und privaten externen Einträgen bestanden.
- Gezielte TypeScript-Prüfung, ESLint der geänderten Quellen, 22 Designfälle und 17 Sprachkataloge mit 12771 Schlüsseln bestanden. Der reguläre Produktionsablauf wiederholt Design-/Sprachprüfung und führt den vollständigen Next-/TypeScript-Bau aus.
- Unabhängige Quellnachlese fand keinen verbleibenden konkreten Zugriffsbypass oder blockierende Regression.
- Ein breiterer Bestandslauf scheitert zusätzlich an zwei unveränderten Testloader-Lücken (`project-series-server` und `account-erasure-server`). Kein vollständiger grüner Repository-Testlauf behauptet.

## Grenzen und Veröffentlichungsstatus

Veröffentlicht am 8. Dezember 2026 gegen 10:13 Uhr MEZ: Runtime `540f76fbc74b05cf397280f25bc31379368945d9`, Deployment `dpl_FGKKNiduVQ1UuV6AkVFNkCRhX3mG`, Anbieterzustand `READY`. Der normale geschützte Produktionsablauf endete mit Exit 0; vollständiger Next-/TypeScript-Bau bestanden. Anbieter-Metadaten binden beide .co-Adressen an genau dieses Deployment. Zwölf öffentliche HTTP-Fälle bestanden: kanonische Weiterleitung von .co auf www.co, Startseiten und Verzeichnisse 200, abgemeldete Kommentar-/Altübernahmezugriffe 401 mit privaten Antworten, alte Personeneinstiege zur Anmeldung umgeleitet. Die in Quelltests bestätigte innere 404-Sperre wird ohne echte Sitzung nicht als Live-Routentest ausgegeben. Mocktests und Quellreview ersetzen keine angemeldete Prüfung mit zwei echten Konten oder eine Prüfung der bereits vorhandenen produktiven Datenbankfunktion `readable_media_asset`.

PostHog ist in dieser Sitzung nicht lesbar; keine erfolgreiche Analyse vor/nach Veröffentlichung behauptet. Keine neue private Messung oder Automation. Öffentliche HTTP-Prüfungen belegen nur die dabei tatsächlich beobachteten öffentlichen/abgemeldeten Antworten, keine allgemeine Sicherheitsgarantie.

## Nachlese und offene Grenzen

Der erste HTTP-Prüflauf erwartete fälschlich direkte Handlerantworten statt der vorhandenen vorgelagerten Anmeldesperre und behandelte die 308-Weiterleitung nicht explizit. Der Prüfer wurde gegen den unveränderten Proxyvertrag korrigiert; danach bestanden zwölf Fälle. Keine Produktänderung oder zweite Veröffentlichung daraus.

Eine begrenzte Fehlerprotokollabfrage lieferte zwei gleichzeitige `profile_art_read_descriptor`-Fehler aus dem unveränderten Bilddienst. Ein anschließender HEAD-Abruf des betroffenen öffentlichen Bildes lieferte 200 und image/webp. Ursache nicht belegt; kein pauschal fehlerfreier Betrieb behauptet. Die ältere 24-Stunden-Protokollabfrage war durch die Aufbewahrung gesperrt, im verfügbaren 30-Minuten-Fenster des Vorgängerdeployments gab es keinen passenden Eintrag. Das ist kein Nachweis für eine schon vorher aufgetretene Meldung.

Der abschließende Dokumentationscommit ergänzt nur diesen Veröffentlichungsbeleg; der oben genannte Runtime-Commit bleibt der tatsächlich veröffentlichte Code.
