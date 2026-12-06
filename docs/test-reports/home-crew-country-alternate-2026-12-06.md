# Startseiten-Crew: eigenes Land und international im Wechsel · 6. Dezember 2026

## Auftrag und Verhalten

Markus verlangt für die Startseite abwechselnd ein Profil aus dem eigenen Land und ein internationales Profil. Seine Klarstellung „land abhängig nicht nur stadt“ ersetzt die ursprüngliche München-Formulierung: Städte und Regionen beeinflussen die Auswahl nicht. In Deutschland erscheinen bei ausreichender Auswahl Deutschland / Ausland / Deutschland / Ausland. Die zehn vorhandenen Karten, davon vier zunächst am Desktop, bleiben erhalten. `/creators` und seine weltweite Drei-Tage-Mischung sind unverändert.

Zwei Produktdateien ändern die Reihenfolge und die Auswahl tatsächlich geeigneter Profile. Innerhalb beider Gruppen bleibt die vorhandene zeitgebundene Mischung erhalten; kein neuer Timer verändert eine bereits geöffnete Leiste. Fehlende Plätze werden aus der anderen Gruppe ergänzt. Unbekannte oder verborgene Länder zählen nicht als Ausland und füllen erst einen verbleibenden Mangel. Ohne Länderpräferenz bleibt die weltweite Mischung. Registrierungsdatum und Ortsnähe haben keinen Vorrang.

Profilprivatsphäre, Ghost, Zielgruppe und freiwillige Startseitenfreigabe werden vor der Länderwahl und nochmals für die ausgewählten Karten geprüft. Der interne Ländercode wird nicht ausgegeben. Der dünne Index enthält nur die notwendigen Identitäts-/Klassifikationsfelder; ausgeschlossene Profile erzeugen keine vollständigen Kartenabrufe.

## Nachweise

- 46 finale Fachfälle bestanden, einschließlich tatsächlicher Startseitenserialisierung in 17 Sprachen, Länderwechsel, ausgeblendeter Orte, späterer Widerrufe und Fehlerzustände. Fünf neue Erwartungen scheiterten zunächst mit den Ausgangsquellen. Ein vorhandener Streaming-Test benötigte ausschließlich das fehlende HomeApps-Mock; dieser ursprüngliche Testfehler ist separat erhalten.
- 24 finale lokale Chromium-/WebKit-Konfigurationen: Deutschland, Brasilien, Mexiko und Marokko bei 320/393/1280 px. Tatsächliche HomeCrew-/HomeCardRail-Komponenten und Styles, synthetische Daten/Medien/Zielseiten. Vier Desktopkarten, stabile Reihenfolge nach Bildladen und 16 Minuten, Scrollsteuerung, Profil/Zurück und kein Seitenüberlauf geprüft. Erste Testumgebung hatte fehlende UTF-8-Angabe und einen geschlossenen WebKit-Prozess; finale isolierte Browserläufe bestanden. Keine Produktions- oder Geräteabnahme daraus ableiten.
- Unabhängige APP-Nachlese: 147 Vollpool-Orakelfälle und 16 weitere Fälle mit frisch veränderten Rechten/Einstellungen bestanden. Ein gefundener Ladeengpass ist behoben: bei zehn geeigneten Inlandprofilen und 1024 ausgeschlossenen Auslandprofilen jetzt zehn vollständige Karten/ein Abrufblock statt 1034 Karten/33 Blöcken. Synthetisch 150 ms je Anfrage: korrigierte Auswahl 1778 ms, erster Entwurf Abbruch nach 8003 ms. Keine gemessene Livegeschwindigkeit oder unbegrenzte Skalierungsgarantie.
- 22 Designprüfungen und gezieltes ESLint bestanden. Vollständiger finaler Next-/TypeScript-Bau bestanden; gemeinsamer Abschluss siehe unten. Zwei vorherige Bauten scheiterten an der Select-Typinferenz: auch die Union fester Feldlisten wurde vom Datenbankclient falsch interpretiert. Getrennte Select-Aufrufe je Zweig beheben diese ohne abgeschwächte Typprüfung. APP hat ausschließlich diese letzte laufzeitgleiche Verzweigung zusätzlich nachgelesen (app-review-r3); die 46 Fachfälle wurden damit erneut bestanden.

## PostHog, Veröffentlichung und Grenzen

EU-Projekt 346367 vor Änderung gelesen: im 24-Stunden-Fenster 40 beobachtete Startseiten- und 25 Crewverzeichnis-Aufrufe, keine Messung einzelner Startseitenpositionen oder Ländergruppen. Das sind keine Besucherzahlen und kein Nachweis der korrekten Mischung. Keine neue Erfassung, keine Änderung von Zustimmung, SQL, Flags, Rechten, Hintergrund oder nativen Quellen. Die ursprüngliche Vorbereitung enthielt noch keine Nachherdaten; tatsächliche Nachlese siehe Abschluss unten.

Belege: `/srv/cinegenius/handoffs/20261206-home-crew-alternate/`. APP-R2-Receipt SHA256 `dc34689240b5385560ae26b5abace8aab2780317e157cd7f838470333d8855f6`. Echte angemeldete Nutzung und physische Geräteprüfung separat. Der aktuelle Apps-/Native32-Stand bleibt beim unten dokumentierten gemeinsamen Livegang erhalten.

## Finaler gemeinsamer Bau

Vollständiger lokaler Next-/TypeScript-Bau einschließlich 17 Sprachkatalogen bestanden: Exit 0, 133,179 Sekunden, 2941 unveränderte gebundene Eingaben. Gezieltes ESLint und 22 Designprüfungen bestanden. Lokale bestehende Prerender-Fallbackmeldungen ohne Produktionszugangsdaten sind im Log erhalten; der Bau verwendet keine abgeschwächte Typprüfung. Beleg: `/srv/cinegenius/handoffs/20261206-admin-reminder-names/build-exit.json`.

Dieser lokale Bau war die Vorbereitung. Markus hat anschließend beide Änderungen mit „stell live“ ausdrücklich zur Veröffentlichung freigegeben.


## Tatsächliche Veröffentlichung und Nachprüfung

Nach Markus’ direktem „stell live“ gemeinsam veröffentlicht: Runtime `3ec7477a` / Deployment `dpl_2m3RR31eZovtJV65PyBaGYKoLCR8`, beide .co-Einstiege am 6. Dezember um 21:29 Uhr MEZ öffentlich geprüft. Normaler geschützter Next-/TypeScript-Produktionsbau bestanden (Exit 0/129,015 Sekunden); alle 2941 gebundenen Eingaben und 42 Umgebungsmetadaten unverändert.

Zwölf lesende HTTP-Fälle auf www/apex bestanden: Startseiten-Crew, unveränderte Crew-Hauptseite, freigegebene Apps, geschützter Erinnerungs-Einstieg mit erhaltenem Rückweg sowie Vorschau-/Verlauf-API mit 401/403 und private/no-store. Keine personenbezogene Adminantwort für anonyme Aufrufe.

Sechs tatsächliche anonyme Browserkonfigurationen in Chromium/WebKit bei 320/393/1280 px erfüllen die Ablaufprüfungen: zehn eindeutige Crew-Karten, vier Desktopkarten, geladene sichtbare Bilder ohne Umordnung, Leistensteuerung, öffentliches Profil/Zurück, kein Seitenüberlauf und bereites Anmeldeformular am geschützten Admin-Einstieg. Fünf Läufe sind vollständig fehlerfrei. WebKit393 meldet einen Vorlade-Zugriffsfehler für `/ki-transparenz`; diese bereits vorher beobachtete Fehlerklasse bleibt separat offen und wird nicht als fehlerfreier Lauf gezählt. Der erste Testselektor traf zusätzlich das Newsletter-Feld; Originalskript/-fehler archiviert, ausschließlich der Prüfselektor auf die tatsächliche Anmeldefeld-ID eingegrenzt, keine Produktänderung.

PostHog EU346367 erneut lesend geprüft ab tatsächlichem Releaseabschluss 20:28:09 UTC: im kurzen Nachherfenster noch keine erfassten Startseiten-/Crewaufrufe. Kein Erfolgs- oder Fehlerfreiheitsbeweis. Private Adminpfade und einzelne Crewpositionen sind nicht erfasst; Zustimmung und Erfassung unverändert.

Keine Migration, Produktionsdatenkorrektur, Mitarbeiterrechte, Umgebungs-/Flagänderung, Test-Kundenmail oder native Installation. Native32 und sein aktueller Serveranschluss bleiben erhalten. .de-Aliase sind lediglich Provider-READY-Metadaten, keine neue öffentliche DNS/TLS-Abnahme. Echte angemeldete Adminbedienung, individuelle Nameninventur und physische Geräteprüfung bleiben separat.

Originalbelege einschließlich Quellenbindungen, Produktionsbau, Liveprüfungen und Grenzen: `/srv/cinegenius/handoffs/20261206-admin-reminder-names/production/receipt.safe.json`.
