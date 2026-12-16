# Öffentliche Smart-Suche – 16. Dezember 2026

## Auftrag und Vertrag
Markus: „lass den smart bereich für jeder mann öffnen“; ausdrücklich „Auch Besucher ohne Konto“. Dies ersetzt die frühere Pilotliste nur für Smart. Persönliche Genie-Qualität, Tagesausnahmen, Admin- und Workrechte bleiben getrennt.

- `unifiedSearchAccess` erlaubt öffentliche Suche unabhängig von alten Grants. Ergebnisse behalten die vorhandene frische öffentliche Sichtbarkeitsprojektion; Gäste erhalten keine Mitglieder-/Freundesprofile, privaten Standorte oder Kontaktdaten.
- Exakte POSTs `/api/search/unified` und `/api/search/interpret` sind öffentlich. Alle anderen Methoden/Nachbarpfade und `/api/genie`, dessen Schreiben/Audio sowie native Kontodiscovery behalten ihre bisherigen Authentifizierungsgrenzen.
- Interpretation validiert ausschließlich `general` ohne Schreibmodus. Bestehende begrenzte Anfragen, Herkunftsprüfung, Quoten, Provider-Timeouts, Modellqualität und servervalidierte Suchpläne. Ein Authentifizierungsfehler wird nicht zu einem Gastzugang umgedeutet.
- Gast-Interpretation 5/min, 20/UTC-Tag pro bestehendem HMAC-IP-Zähler; gewöhnliche Mitglieder 10/min, 30/UTC-Tag, zusätzlich 20/min pro IP. Ergebnissuche separat 40/min, ohne KI; Gast-IP nur vom vertrauenswürdigen Vercel-Eingang, HMAC-geschützt, sonst gemeinsamer konservativer Zähler. Kein geheimer Schlüssel in Ausgabe oder Browser.
- Einstieg, direkte Pläne, natürliche Suchfrage, Rückfrage und Wunscheditor funktionieren für Gäste. Konto-/URL-/Sprachwechsel und Abbruchschutz erhalten. Keine private Kontosteuerung für anonyme native Darstellung.

## Prüfung
Belege: `/srv/cinegenius/handoffs/20261216-public-smart/`.
API-Fälle verwenden tatsächliche Handler/Validierer und synthetische Auth-/DB-/Provider-Antworten. Keine echte KI-Ausgabe, Kundenspeicherung oder Nachricht für Tests. Browser prüft tatsächliche React-Komponenten und Styles mit synthetischen Auth-/Netzwerk-/Kartendaten. Physische Safari-/App-Abnahme separat.
Erster API-Durchlauf enthielt fünf veraltete Erwartungen auf Pilot-/Mitgliedersperre; fachlich auf öffentlichen Zugang angepasst, Abwehr gegen gefälschte Identität sowie alle Datenschutz-/Pagingfälle erhalten. Ein Gast-Privatsphäretest erwartete `null` statt zulässig ausgelassenem Kartenpunkt; Erwartung präzisiert. Browser-Vorläufe hatten einen fehlenden FormDraftProvider im isolierten Test und eine erwartete 429-Konsole; ausschließlich Harness korrigiert. Ursprüngliche Gegenbelege bleiben erhalten.

Abschließende Teilprüfungen: 88 API-/Proxy-Fälle und 73 angrenzende Fälle bestanden; ursprüngliche getrennte Genie-/Discovery-Dateien im Erstlauf bereits bestanden. Ein zusätzlicher echter Gast-Sichtbarkeitsfall sowie 17 normale Hero-Suchnavigationen bestanden. 18 Browserkonfigurationen (17 Sprachen bei 320px und Deutsch bei 1440px), ein zusätzlicher verzögerter Kontowechselfall, 22 Designfälle, Sprachkatalogprüfung und gezieltes ESLint bestanden. Keine Addition überlappender Vor-/Nachläufe.

Der zusätzliche alte Gesamttest `home-search-destinations.test.mjs` scheitert außerhalb des geänderten Hero an einem bestehenden isolierten Import von `next/navigation` über `use-view-state`; keine dieser Quellen wurde geändert. Die vier tatsächlichen Hero-Ziele einschließlich Such-/Stadtparametern wurden separat in allen 17 Sprachen geprüft. Isolierte Harness-Vorläufe wegen Paketauflösung außerhalb des Repos sind separat erhalten.

Vollständiger unveränderter Next-/TypeScript-Bau Exit 0, 105 Sekunden, 4095 unveränderte Eingaben. Erster Lauf endete während TypeScript durch SIGTERM/143 ohne Produktfehlermeldung; Ursache nicht belegt. Zweiter Lauf mit unabhängigem Prozessmonitor erfolgreich, ohne Änderung an Buildkommando, Heap oder Prüfungen. Lokaler Bau ohne Produktionsgeheimnisse meldete die bekannten fehlenden Supabase-Konfigurationswerte beim Prerendern und schloss erfolgreich ab; echte öffentliche Daten werden nach Veröffentlichung nachgeprüft.

## Veröffentlichung
Am 16. Dezember um 12:45:28 UTC veröffentlicht: Runtime `d51e5b11`, Deployment `dpl_DZbm8pfeyeQpdLYEahZD5wU8HVTz`. Die abgestimmte Reihenfolge Work vor Smart wurde eingehalten; Root bestätigte den Native41-UploadSTART, bevor Smart den Produktionsplatz übernahm. Keine Änderungen an Work, Provider-Konfiguration, Tarif, Heapvorgabe oder Datenbank.
PostHog-Nachlese derzeit ohne `error_tracking:read`/`llm_skill:read`; keine neue Erfassung, täglicher Agent aus.

## Integration nach Work
Auf dem eingefrorenen Work-Kopf `68a56720` als `5b017d06` additiv vorbereitet; nur drei Dokumentüberschneidungen, kein gemeinsamer Runtimeeingriff. Alle Smart-Produkt-/Testdateien bytegleich zum zuerst geprüften `c4470edc`. 208 kombinierte API-/Proxy-/Discovery-/Privatzugangsfälle bestanden. 18 Browserkonfigurationen und ein zusätzlicher verzögerter Kontowechselfall auf dem kombinierten Stand erneut bestanden.

Kombinierter vollständiger Next-/TypeScript-Bau Exit 0, 101,632 Sekunden, 4119 unveränderte Eingaben. Vorlauf endete 137/„Killed“ während TypeScript bei parallel laufenden eigenen Tests; keine abschließend belegte Ursache, Originalbeleg erhalten. Abschließender Bau lief allein, ohne Prüfungs-/Heap-/Tarifänderung. Nicht mit dem vorherigen SIGTERM/143 gleichsetzen.

APP hat die Work→Smart-Reihenfolge ausdrücklich bestätigt: Native41 wird an den eingefrorenen Work-Stand gebunden erstellt. Smart bleibt der separate Folgerelease. Seit der letzten bestätigten Abstimmung ist der lokale Chattransport nicht erreichbar; zwei Sendungen scheiterten vor Zustellung, eine lesende Statusanfrage wurde nach Wartezeit beendet. Keine stillschweigende Änderung der Veröffentlichungsreihenfolge. Hauptstand unverändert, keine Smart-Produktionsveröffentlichung oder Liveabnahme behauptet. Sobald Work-LIVE/Mainslot bestätigt ist, aktuellen Hauptstand additiv abgleichen und regulär veröffentlichen; vorbereitete `live-http.py` und `live-browser.mjs` danach ausführen.

## Tatsächlicher Produktionsabschluss

Regulärer geschützter gehosteter Bau Exit 0/224,596 Sekunden; alle 4.119 Releaseeingaben und 44 Umgebungsmetadaten unverändert. 18 Live-HTTP-Prüfungen und vier tatsächliche anonyme Chromium-Konfigurationen auf beiden .co-Einstiegen bei 320/1440px bestanden. Gast-Einstieg, öffentliche Treffer, deterministische Kataloginterpretation und private Anmeldegrenzen geprüft. Kein privates Kontakt-/Adressfeld in Suchantworten; kein unerwarteter API-Schreibaufruf, keine Seiten-/Konsolenfehler. Nicht als echte bezahlte Modellgenerierung oder physische Geräteabnahme behauptet.

Erster HTTP-Lauf erwartete auf dem Apex 200 statt der tatsächlichen kanonischen 308-Weiterleitung. Nur der Prüfer wurde auf die exakte eigene www-Adresse angepasst, Originalfehler bleibt erhalten. Erste Screenshots lagen vor fertigem Kartenladen; zwei weitere Kartenaufnahmen zeigen die vollständig gerenderten Karten. Deren anfänglicher automatischer Lade-Label-Selektor war unzutreffend; Canvas/Marker wurden tatsächlich abgewartet und die Bilder anschließend visuell geprüft. Vorbereiteter Selektor korrigiert, keine Produktänderung und keine weitere Veröffentlichung.

Runtime-Nachlese bis 12:47:12 UTC ohne Fehlerrecords; begrenztes Zeitfenster. Work68 und dessen Datenvertrag bleiben unverändert; sein Produktionsbeleg bleibt separat historisch gebunden. Firmen-Webseitenanschluss bleibt ein getrennter Folgeauftrag mit eigener Datenbankprüfung. Endbeleg: `/srv/cinegenius/handoffs/20261216-public-smart/receipt.safe.json`.
