# Floor Scanner · freigegebener Katalog, 29. November 2026

Markus hat die Vorschau mit „mach es so“ zur Umsetzung freigegeben und anschließend Straßenlaternen sowie einen umfangreicheren Katalog beauftragt. Dieser gezielte native Patch ergänzt 30 Objektarten zu den bisherigen 102. Er ersetzt keinen vollständigen Mac-Quellstand.

Installiert ist inzwischen **1.0 (14)**; alle 13 Floor-Patchziele sind unverändert. Gegenüber Native13 wurden nur eine Kamera-Footer-Zeile und zwei Versionsdateien geändert. Frische Sicherung und Vergleich vor Erststart: 243 Dateien in sieben Ordnern bytegleich, 0 Unterschiede, 15/15 Grundrissarchive erhalten. Nach geschlossenem Device Hub bestätigt Markus Kamerabild und zwei gespeicherte Fotos; vollständige Floor-/Kamera-/Tastaturprüfung bleibt offen. Der neue direkte Kameraeinstieg ist ein separater, noch nicht auf dem iPhone nachgewiesener Nachfolger. [Installationsbelege und Grenzen](../../../docs/app-floor-catalog-20261129.md).

## Inhalt

- Direkter Einstieg Scannen/Zeichnen/Hochladen; die drei vorgeschalteten Innen-/Außen-Knöpfe entfallen. Spätere Raumarten einschließlich Garten bleiben erhalten.
- Acht Kategorien mit eindeutigen Untergruppen und globaler lokalisierter Suche über alle 132 Objekte. Kategoriezuordnung ist Darstellung, kein neuer gespeicherter Sichtbarkeits- oder Rechtevertrag.
- Runde/ovale/hohe/kleine Tische, Sessel, Bank, Hocker und Regal. Runde Möbel behalten beim Ziehen und bei Maßänderung ihren Durchmesser.
- Farbige Kabel, Kabelbrücken und manuell gesetzte Erdungspunkte. Bestehende Kabel ohne Farbangabe erscheinen orange, ohne allein durch Öffnen umgeschrieben zu werden. Farbe bezeichnet keine elektrische Eigenschaft.
- Straßenlaternen (einfach/doppelt), Wandlampen, Ampeln, Schilder, Poller, Absperrungen, Leitkegel, Parkbänke, Mülleimer, Fahrradständer, Bushaltestellen, Parkscheinautomaten, Kanaldeckel, Hydranten, Außenwasserhähne, Stromsäulen, Brunnen, Sonnenschirme und Pflanzkübel.
- Gemeinsame Vektoren für Baukasten, Plan und vorhandene PDF-/PNG-Ausgabe; 32 Katalogmotive und 17 Fahrzeugmotive, je zwei Varianten. Fahrzeuge unterscheiden sich nach Aufbau, Farbe und Beschriftung außerhalb der Grafik.

## Herkunft und sichere Übernahme

`manifest.json` bindet jede der 13 geänderten/neuen Swift-Dateien an Basis- und Zielhash. Basis ist der unabhängig geprüfte Auszug aus der installierten Native12-Fassung mit 455 Eingaben. Die vollständige Quellfassung mit laufenden Continuity-Änderungen besitzt der Mac-Auftrag. **Nicht die eingefrorenen Dateien über dessen neuesten Stand kopieren.** Den Patch zunächst auf eine isolierte Kopie des neuesten Stands anwenden; abweichende Dateien inhaltlich zusammenführen und anschließend neu prüfen. Der Patch wurde gegen seine belegte Basis angewandt und alle 13 Zielhashes erneut bestätigt.

`translations.delta.json` enthält ausschließlich 79 neue Schlüssel je 17 gemeinsamen Sprachen. Auf dem Mac additiv in die aktuellen `NativeRoomScanner`-Scopes übernehmen. Bestehende Texte einschließlich der 73 Native12-Continuity-Schlüssel und späterer Erweiterungen erhalten. Die Native12-`messages`-/`www`-Snapshotkopien sind laut Mac-Beleg veraltet und dürfen keinen Generatorlauf speisen. Die neun tatsächlich eingebetteten vollständigen UI-Sprachen bleiben separat von den 17 gemeinsamen Sprachkatalogen ausgewiesen. Es wird keine vollständige native Oberfläche in 17 Sprachen behauptet.

Neue Arten verlangen `floor-catalog-v2`, ausdrücklich gespeicherte Kabelfarben zusätzlich `cable-color-v1`. Geschlossene Dekodierung, bisherige Schema-/Quellen-/Kontoprüfungen, Originaldateien und Archiv-I/O bleiben erhalten. Keine automatische Migration, Freigabe oder Auswahl geeigneter Erdungspunkte.

## Nachweise und Grenzen

- Vollständiges aktuelles Core-Paket auf unabhängiger Swift6.2.3/Linux-Toolchain: **59 Tests bestanden**, darunter 48 bestehende und 11 neue Verhaltenstests. Die drei bestehenden Tests mit Gesamtkatalog-Zähler erwarten nun 132; ihre übrigen Aussagen bleiben erhalten.
- Die unveränderte Native12-Basis besteht separat ihre 48 Tests. Mit beiden tatsächlich kompilierten Lesern geprüft: neuer Leser erhält die Bytes eines von Native12 erzeugten Altarchivs; der echte Native12-Leser weist alle 36 synthetischen Archive mit den 30 neuen Arten/sechs Kabelfarben zurück.
- Gemeinsame Sprachprüfung: **17 Kataloge, 11871 Schlüssel**, keine neuen unübersetzten Quelltexte. Alle bisherigen 2266 Werte pro neun nativen Basissprachen unverändert, plus 79 neue Werte.
- Alle 98 kompilierten Vektorvarianten nach ihrem geschlossenen Datenvertrag geprüft und als synthetische Vergleichstafel betrachtet. Kein Ersatz für die native Darstellung.
- Sechs geänderte UI-Quelldateien vom Swift-Parser akzeptiert; dieser frühe Nachweis prüft ausschließlich die Syntax.
- Der anschließende **vollständige unsignierte SDK-Bau** auf dem neuesten Continuity-Stand ist am29.November2026 um21:01:11UTC mit Exit0 bestanden. Alle461Eingaben blieben im Lauf unverändert. Der Mac-Beleg nennt review3 und Quellcommit `e6eca77d71492142e93736aa3c9b4cbf1ccc04fb`; die ursprüngliche Continuity-Fassung bleibt erhalten.
- Die anschließende enge native Mac-Catalyst-Prüfung bestätigt Katalogöffnung, Kategorien, globale Straßenlaternen-Suche aus Möbeln, Suche leeren, Zurück und Scrollen im kurzen Bereich sowie ausgewählte Motive in Hell/Dunkel. Originaldeklarationen/Renderer laufen dabei mit synthetischem Zustand und Auswahlrückmeldung; das prüft keine echte Editorplatzierung, Archivspeicherung, iPhone-Tastatur oder Zweifinger-Gesten.
- Der kombinierte Mac-Arbeitsstand vor der Versionsvergabe ist über `work/continuity-organisation-20261129/current-combined.safe.json` gesichert. Alle 13 Patchzielhashes stimmen, bestehende 115 Continuity-Sprachwerte und 13 Continuity-Quellen sind erhalten. Der spätere signierte Native13-Build und seine Installation sind gesondert belegt; daraus folgt keine vollständige physische Editorabnahme oder Webveröffentlichung.

Vollständige lokale Belege: `/srv/cinegenius/handoffs/20261129-floor-scanner-implementation/`, eingefrorener Kandidat `review3/` mit `review3-manifest.json`. Die normale Website wurde nicht umgebaut.
