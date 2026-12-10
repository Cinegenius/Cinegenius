# Doppelte Stadtpunkte auf der Firmenkarte · 10. Dezember 2026

Vorbereitet, nicht veröffentlicht. Ausgangspunkt `5465ea9490f03c44e7c86c233eb0c8a7d1bae048`. Markus bestätigte nach dem Screenshot von Kraft Rental Hungary Kft die Korrektur: pro Firma und Stadt ein Kartenpunkt.

## Änderung

Die öffentliche Karte verwendet Stadtmittelpunkte. Bisher erzeugten Hauptstandort und Filiale in Budapest zwei verschiedene Markerkennungen und damit einen Cluster mit „2“, obwohl der Firmenzähler korrekt „1“ blieb. `directoryLocationItems` führt nun identische, tatsächlich sichtbare Stadtkoordinaten innerhalb desselben Eintrags zusammen, nachdem Sichtbarkeit und Ortsfilter angewendet wurden. Der Hauptstandort hat bei gleichem Punkt Vorrang. Ausgeblendete oder herausgefilterte Hauptstandorte unterdrücken keine sichtbare Filiale.

Andere Städte behalten eigene Punkte. Verschiedene Firmen am selben Ort bleiben verschiedene Einträge. Die gemeinsame Funktion wird auch für persönliche Crew-Standorte verwendet; dort verhindert sie dieselbe reine Kartendopplung. Profile, Filialbezeichnungen, gespeicherte Orte, Suchfilter, Veröffentlichung und Rechte werden nicht verändert. Es gibt keine Datenmigration und keine Löschung.

## Prüfung

Acht gezielte Gegenfälle: vor der Korrektur drei reproduzierte Fehler, danach alle bestanden. Zusammen mit den bestehenden Mehrstandort-/Firmenprüfungen 51 Fälle bestanden; ESLint und Diffprüfung bestanden. Neun tatsächliche Chromium-Konfigurationen bei 1280, 393 und 320 Pixeln mit originaler DirectoryMap/LocationMap/Leaflet-Clusterlogik: eine Firma/eine Stadt → ein Punkt, zwei Firmen/eine Stadt → Cluster 2, eine Firma/zwei Städte → zwei Punkte.

Prüfdaten sind synthetisch, die externen Kartenkacheln neutral ersetzt. Der erste Browseraufbau hatte eine fehlende lokale Worker-Datei und einen überbreiten ausschließlich im Test vorhandenen Fallselektor; ausschließlich der Prüfaufbau wurde korrigiert, Gegenbelege erhalten. Keine neue Produktoberfläche oder übersetzungsbedürftigen Texte. Nach Markus’ direktem „stell auch live“ vollständiger lokaler Next-/TypeScript-Bau Exit 0/287,928 Sekunden mit 3555 unveränderten Eingaben. Ohne lokale Backend-Zugangsdaten bleiben Datenabrufe während der Seitengenerierung eine Prüfgrenze; der reguläre gehostete Produktionsbau verwendet die vorhandene Produktionskonfiguration. Keine Live-Kundenänderung, echte Anmeldung, native oder Safari-Abnahme. PostHog-Fehlerzugriff bleibt mangels Berechtigung nicht verfügbar; täglicher Prüfagent bleibt aus.

Belege: `/srv/cinegenius/handoffs/20261210-company-map-city-dedup/`. Der echte anonyme Vorherlauf bestätigt für Kraft Rental bei 1280 Pixeln den Cluster 2. Dieses Paket ist von den Organisationsfiltern und der vorbereiteten Projektarbeit getrennt.
