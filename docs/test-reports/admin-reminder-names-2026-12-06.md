# Namen bei Einrichtungserinnerungen · 6. Dezember 2026

## Befund und Korrektur

Markus meldet zahlreiche Zeilen „Mitglied ohne Namen“, auch bei abgeschlossener Einrichtung. Der nachgelesene Code bestätigt den Darstellungsfehler: Empfängervorschau und Versandverlauf verwenden ausschließlich Clerk-Vor-/Nachname. CineGenius-Profilnamen und private Ansprechpartner-/Einrichtungsnamen wurden ignoriert. Der Screenshot beweist nicht, dass alle betroffenen Konten tatsächlich namenlos sind; eine vollständige Live-Mitgliederinventur wurde nicht durchgeführt.

Der bestehende Namensresolver der geschützten Mitgliederübersicht ist ohne Änderung seiner Priorität extrahiert: Profilname, validierter verantwortlicher Ansprechpartner beziehungsweise Kontoname, gespeicherter QuickStart-Name. Die Erinnerungsansichten verwenden denselben Resolver; bisher angezeigte einzelne Clerk-Namensbestandteile bleiben als Rückfall erhalten. Ein tatsächlich fehlender Name bleibt leer und wird von der bestehenden lokalisierten Anzeige kenntlich gemacht. Keine Namensableitung aus E-Mail-Adressen und kein erfundener Personenname aus einem Firmennamen.

Die Vorschau nutzt den ohnehin gelesenen Profilnamen und erzeugt keine zusätzliche Profilabfrage. Der Versandverlauf lädt nur user_id/display_name der bestehenden Konten auf seiner aktuellen Seite in einer gemeinsamen Abfrage. Private Metadaten werden nicht ausgegeben. requireAdmin und private/no-store bleiben erhalten. Fehler beim Nachladen werden als wiederholbarer Fehler behandelt und nicht als fehlende Namen ausgegeben.

Abschlussstatus, Versandberechtigung, Einschreibung, Empfänger, E-Mail-Vorlagen, Versandzeitpunkte und Opt-out-Verträge bleiben unverändert. Keine echte Kundenmail, Änderung eines Kontos, SQL, Rechtevergabe oder neue Erfassung.

## Prüfung und Grenzen

- Fünf neue tatsächliche Server-/API-Fälle prüfen Profilnamen ohne Clerk-Namen, Ansprechpartner, gespeicherten Einrichtungsnamen, Einzelnamen, ehrliche fehlende Namen, Priorität, begrenzte Abfragen, unveränderten Abschlussstatus, private Antworten, Nichtadmin-Sperre und Fehler. Ausschließlich synthetische Konten; keine versandten Nachrichten.
- Vier lokale Browserkonfigurationen mit tatsächlicher Admin-Komponente und tatsächlichen Server-/API-Antworten hinter synthetischem Adminzugang: Chromium/WebKit bei 320/1280 px. Vorschau, Verlauf, Rückkehr, lange internationale Namen, als Text behandelte HTML-Zeichen und kein Seitenüberlauf bestanden. Alle Requests waren GET; keine Speicher-, Einschreibungs- oder Versandaktion.
- Die erste kombinierte Suite hatte 64 bestandene Fälle und einen bereits im unveränderten Ausgangstest reproduzierten Fehler: Der alte Kontolöschtest kennt den inzwischen eingeführten account-erasure-server-Import nicht. Seine Originalquelle und der isolierte Baselinefehler bleiben erhalten; er ist kein Erfolg und kein behobener Produktfehler dieser Änderung. 64 relevante Fälle bestanden auch in der Wiederholung. Die 26 Versand-/Erinnerungsfälle wurden zusätzlich mit ausdrücklichem Ausschluss nur dieses alten Kontolöschtests fehlerfrei ausgeführt. Ein zuerst verwendeter negativer Namensfilter schloss den alten Fall nicht aus; beide Ergebnislogs bleiben unverändert. Der gemeinsame Buildabschluss folgt unten.
- PostHog EU346367 einbezogen: Der vorhandene Pfadkatalog erfasst geschützte Adminseiten bewusst nicht. Die Connector-Schemaabfrage benötigt zusätzlich action:read und wurde abgelehnt. Kein Anlass, private Namen zu erfassen oder fehlende Ereignisse als erfolgreiche Bedienung zu interpretieren. Die Diagnose beruht auf Screenshot, Code und tatsächlichen Quelltests.

Belege: `/srv/cinegenius/handoffs/20261206-admin-reminder-names/`. Die ursprüngliche Vorbereitung enthielt keine Veröffentlichung; tatsächlicher Livegang siehe Abschluss unten. Echte angemeldete Livebedienung und individuelle Bestandsprüfung bleiben separat. Die ebenfalls beauftragte Startseiten-Crew-Mischung wird im eigenen Bericht geführt; der finale Build prüft beide zusammen.

## Unabhängige Nachlese

APP prüfte 144 Vorher-/Nachher-Kombinationen der bestehenden Mitgliederzeile, sechs API-Abläufe mit sechs Namenskonflikten und die unveränderten vollständigen Worker-/PUT-/POST-Funktionskörper. Keine konkreten Befunde, keine Rohmetadaten in Antworten, aktuelle Adminsperre und no-store erhalten. Acht gebundene Eingaben unverändert; keine reale Nachricht oder Produktionsabfrage. Receipt `app-review-r1/receipt.safe.json`, SHA256 `927ebd23a341806de545e31afa5e03abd2493ff66191034c8dbc7f7727af020a`.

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
