# Doppelte Stadtpunkte auf der Firmenkarte · 10. Dezember 2026

Veröffentlicht als `e5c99c93` / `dpl_GMzCCnA3c3TEXVmnX4meufw3s3oa` nach Markus’ direktem „stell auch live“. Ausgangspunkt `5465ea9490f03c44e7c86c233eb0c8a7d1bae048`. Markus bestätigte nach dem Screenshot von Kraft Rental Hungary Kft die Korrektur: pro Firma und Stadt ein Kartenpunkt.

## Änderung

Die öffentliche Karte verwendet Stadtmittelpunkte. Bisher erzeugten Hauptstandort und Filiale in Budapest zwei verschiedene Markerkennungen und damit einen Cluster mit „2“, obwohl der Firmenzähler korrekt „1“ blieb. `directoryLocationItems` führt nun identische, tatsächlich sichtbare Stadtkoordinaten innerhalb desselben Eintrags zusammen, nachdem Sichtbarkeit und Ortsfilter angewendet wurden. Der Hauptstandort hat bei gleichem Punkt Vorrang. Ausgeblendete oder herausgefilterte Hauptstandorte unterdrücken keine sichtbare Filiale.

Andere Städte behalten eigene Punkte. Verschiedene Firmen am selben Ort bleiben verschiedene Einträge. Die gemeinsame Funktion wird auch für persönliche Crew-Standorte verwendet; dort verhindert sie dieselbe reine Kartendopplung. Profile, Filialbezeichnungen, gespeicherte Orte, Suchfilter, Veröffentlichung und Rechte werden nicht verändert. Es gibt keine Datenmigration und keine Löschung.

## Prüfung

Acht gezielte Gegenfälle: vor der Korrektur drei reproduzierte Fehler, danach alle bestanden. Zusammen mit den bestehenden Mehrstandort-/Firmenprüfungen 51 Fälle bestanden; ESLint und Diffprüfung bestanden. Neun tatsächliche Chromium-Konfigurationen bei 1280, 393 und 320 Pixeln mit originaler DirectoryMap/LocationMap/Leaflet-Clusterlogik: eine Firma/eine Stadt → ein Punkt, zwei Firmen/eine Stadt → Cluster 2, eine Firma/zwei Städte → zwei Punkte.

Prüfdaten sind synthetisch, die externen Kartenkacheln neutral ersetzt. Der erste Browseraufbau hatte eine fehlende lokale Worker-Datei und einen überbreiten ausschließlich im Test vorhandenen Fallselektor; ausschließlich der Prüfaufbau wurde korrigiert, Gegenbelege erhalten. Keine neue Produktoberfläche oder übersetzungsbedürftigen Texte. Nach Markus’ direktem „stell auch live“ vollständiger lokaler Next-/TypeScript-Bau Exit 0/287,928 Sekunden mit 3555 unveränderten Eingaben. Ohne lokale Backend-Zugangsdaten bleiben Datenabrufe während der Seitengenerierung eine Prüfgrenze; der reguläre gehostete Produktionsbau verwendet die vorhandene Produktionskonfiguration. Keine Live-Kundenänderung, echte Anmeldung, native oder Safari-Abnahme. PostHog-Fehlerzugriff bleibt mangels Berechtigung nicht verfügbar; täglicher Prüfagent bleibt aus.

Belege: `/srv/cinegenius/handoffs/20261210-company-map-city-dedup/`. Der echte anonyme Vorherlauf bestätigt für Kraft Rental bei 1280 Pixeln den Cluster 2. Dieses Paket ist von den Organisationsfiltern und der vorbereiteten Projektarbeit getrennt.

## Liveabschluss

Nach Markus’ direktem „stell auch live“ als Runtime `e5c99c93` / Deployment `dpl_GMzCCnA3c3TEXVmnX4meufw3s3oa` am 10. Dezember um 12:35:41 UTC veröffentlicht. Hauptstandort und Filiale am selben öffentlichen Stadtmittelpunkt ergeben einen Kartenpunkt je Firma. Andere Firmen und Städte sowie bestehende Orts-/Datenschutzfilter bleiben erhalten; dieselbe gemeinsame Crew-Funktion profitiert. Keine gespeicherten Profil-/Filialdaten geändert.

51 Fachfälle, neun lokale Chromium-Konfigurationen, vollständiger lokaler Next-/TypeScript-Bau Exit 0/287,928 Sekunden und regulärer gehosteter Bau Exit 0/137,691 Sekunden bestanden. 3555 Baueingaben und 44 Umgebungsmetadaten unverändert. Echter Vorherlauf reproduzierte Kraft Rentals Cluster 2; vier anonyme Live-Konfigurationen bei 393/1280 Pixeln auf beiden .co-Einstiegen zeigen nun genau einen Punkt, ohne Seiten-/Konsolenfehler oder API-Schreibaufrufe. 16 lesende HTTP-Fälle bestanden; die erste Testannahme zur geschützten Serienauswahl wurde im Test auf den vorhandenen 401 korrigiert. Separate Work-RPC meldete im kurzen Runtimefenster PT404; kein pauschal fehlerfreier Betrieb behauptet. Keine Migration, Kundenmail oder native Installation. PostHog-Fehlerleserecht fehlt, täglicher Agent bleibt aus. Beleg: `/srv/cinegenius/handoffs/20261210-company-map-city-dedup/production/receipt.safe.json`.
