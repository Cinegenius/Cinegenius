# Mehrfachauswahl für Länder-Prüfrechte

Status: nach direkter Freigabe veröffentlicht als `b4d59b3b` / `dpl_CHd258StehMke6R9rv2HY5Sd9Hwp` am 06.12.2026 um 11:53 Uhr MEZ. Basis: aktuelles `origin/main` `dc639c2976e7f94f60841dcce0566ab976abe225`, einschließlich Native31 und der veröffentlichten Kategorieübersichten.

## Bedienung

`/services/admin` → einzelnes Land wählen → „Prüfrechte für dieses Land“. Bestehende bestätigte Konto-E-Mail eingeben, einen oder mehrere Bereiche anhaken oder „Alle Bereiche auswählen“ verwenden. „Auswahl aufheben“ entfernt die Auswahl, ohne gespeicherte Rechte zu ändern. Die Zugriffsstufe „Ansehen und prüfen“ bzw. „Prüfen und Entscheidungen freigeben“ gilt für alle ausgewählten Bereiche. Erst „Zugriff erteilen“ speichert.

Alle zwölf bisherigen Rechte sind enthalten: Profile/Einrichtung, Verifizierungen, Firmen, Locations, Marktplatz, Jobs, Projekte, News/Organisationen, Community, Meldungen, Support und Apps/Tools. Keine automatisch aktivierte Gesamtauswahl und keine Hauptadminrechte. Bestehende Rechte außerhalb der Auswahl bleiben erhalten. Die getrennten Service-Teammitgliedschaften für betreute Angebote sind kein Länder-Prüfrecht und werden nicht geändert.

## Speicherung und Fehler

Die vorhandene `/api/managed-services/country`-Route und `service_review_grant` bleiben unverändert. Jeder gewählte Bereich wird nacheinander durch die vorhandene Hauptadmin-, Konto-, E-Mail-, Länder- und Bereichsprüfung gespeichert. Dies ist keine atomare Mehrfachtransaktion: Beim ersten Fehler stoppt die Verarbeitung. Nur bestätigte Bereiche werden aus der Auswahl entfernt; Rest und Eingaben bleiben für einen bewussten erneuten Versuch erhalten. Bei verloren gegangener Antwort kann der zuletzt angefragte Grant bereits gespeichert sein; erneutes Absenden verwendet den vorhandenen Upsert. Keine automatischen Schreibwiederholungen oder kompensierenden Entzüge.

Das Formular verhindert doppelte gleichzeitige Vergabe und schützt ungespeicherte Auswahl beim Verlassen. Nach Konto-/Landwechsel werden keine weiteren Bereiche aus einem alten Vorgang angefragt; ein bereits laufender Serveraufruf kann noch abschließen. Einzelne Rechte können weiterhin separat entzogen werden. Ein Entzug bestätigt oder verwirft keine andere offene Formularauswahl. Ein unabhängiger Fehler beim erneuten Laden wird getrennt von erfolgreich gespeicherten Rechten angezeigt.

## Prüfung

- 76 vorhandene API-/Zugriffsprüfungen bestanden, einschließlich ungeprüfter/gesperrter Konten, Hauptadminbegrenzung, Kontobindung, Schreibwiederholungsverbot und privater Fehlertexte.
- 26 lokale Browserkonfigurationen mit tatsächlichem `CountryAdminWorkspace`, `CountryMembers`, `FormDraftProvider` und Original-CSS; synthetische HTTP-Antworten. Chromium/WebKit bei 320, 393 und 1280 Pixeln, alle 17 Sprachen bei 320 Pixeln in Chromium, zusätzlich Länderteam-/Leseransichten ohne Rechteverwaltung in beiden Engines.
- Geprüft: keine Vergabe beim Öffnen, Einzel-/Mehrfach-/Gesamtauswahl, leere Auswahl, Prüf- und Entscheidungsrechte, Teilfehler mit verbleibender Auswahl, Wiederholen ohne bestätigte Grants, unabhängige Lese-/Übersichtsfehler, einzelner Entzug mit weiterhin geschützter Formularauswahl, Doppelsubmit und Kontowechsel während einer Anfrage. Keine horizontalen Überläufe, 44px-Auswahlflächen und keine relevanten Konsolenfehler.
- Alle 17 Sprachkataloge, 22 Designprüfungen und ESLint für die geänderte Komponente bestanden.
- Unabhängige APP-Nachlese: ein konkreter falscher Erfolgstext beim reinen Lese-Retry reproduziert und in allen 17 Sprachen korrigiert. Der Gegenfall ohne Grant und ohne Erfolgsstatus ist in den sechs abschließenden tiefen Browserkonfigurationen enthalten und bestanden. Enge zweite Nachlese ohne weitere konkrete Befunde.
- Vollständiger Next-/TypeScript-Folgebau bestanden: Exit 0, 112,663 Sekunden, alle 2304 gebundenen Dateiwerte unverändert. Lokaler Bau ohne Produktionszugangsdaten; vorhandene Startseiten-/Projektdaten-Fallbackmeldungen bleiben getrennt von der erfolgreichen Kompilierung und Typprüfung.

Der erste vollständige Bau bestand, lief jedoch während der reinen Textkorrektur und wird nicht als abschließender unveränderter Bau gezählt. Der nächste Versuch scheiterte an ENOSPC im temporären Webpackcache; sein abschließender Exitbeleg blieb wegen des vollen Datenträgers leer und wird nicht als Erfolg gewertet. Ausschließlich der eigene generierte Cache wurde vorübergehend in RAM verlagert, unvollständige Packdateien entfernt und der vollständige Bau mit den unveränderten endgültigen Quellen erfolgreich wiederholt. Die begrenzten temporären Cachedateien sind anschließend entfernt; Produktquellen, andere Arbeitsstände und produktive Daten wurden dabei nicht verändert.

Browserplugin nicht verfügbar; vorhandenes Playwright verwendet. Belege außerhalb des Repositories: `/srv/cinegenius/handoffs/20261206-country-rights-multiselect/`, einschließlich Browserbildern und tatsächlichen Prozessabschlüssen. Keine echten Konten verwendet oder Rechte vergeben. Kein produktiver Mitarbeiterdurchlauf, keine physische Geräteprüfung und keine neue native Installation. Keine Migration, Produktionskonfiguration oder Veröffentlichung. Aktuelle Website und Native31 bleiben beim veröffentlichten Stand.


## Veröffentlichung und Grenzen

Nach Markus’ direktem „ja“ veröffentlicht: Runtime `b4d59b3b` / Deployment `dpl_CHd258StehMke6R9rv2HY5Sd9Hwp`, beide .co-Einstiege am 06.12.2026 um 11:53 Uhr MEZ öffentlich geprüft; Apex leitet regulär auf www weiter. Normaler geschützter Produktionsbau einschließlich vollständiger Next-/TypeScript-Prüfung bestanden (Veröffentlichungsaufruf Exit 0, 130.986 Sekunden). 2304 gebundene Dateiwerte und alle 42 Umgebungsmetadaten unverändert. 18 lesende Live-HTTP-Fälle und vier anonyme Chromium-/WebKit-Konfigurationen bei 320/1280px bestätigen öffentliche Seiten, Anmeldung mit Rückweg und geschützte API-Einstiege. Die eigentliche Mehrfachvergabe wurde zuvor mit tatsächlichen Komponenten und synthetischen Antworten geprüft; keine echten Mitarbeiterrechte zum Testen vergeben. Keine Migration, Flag-/Nativeänderung oder neue Installation. .de bleibt nur Provider-READY-Metadatum. Beleg: `/srv/cinegenius/handoffs/20261206-country-rights-multiselect/production/receipt.safe.json`.

Der erste Live-HTTP-Prüfhelfer erwartete auch beim Apex-Aufruf dieselbe Herkunft. Die tatsächlich vorhandene 308-Weiterleitung von `cinegenius.co/services/admin` zu `www.cinegenius.co/services/admin` und anschließend 307 zur eigenen Anmeldung wurde direkt gelesen. Ausschließlich diese kanonische Weiterleitung im Prüfhelfer zugelassen; kein Produktcode geändert und kein zweiter Release ausgelöst. Der abschließende vollständige 18-Fälle-Lauf und die vier Browserkonfigurationen sind erfolgreich. Der vorherige lokale Vorbereitungsbeleg bleibt getrennt erhalten.
