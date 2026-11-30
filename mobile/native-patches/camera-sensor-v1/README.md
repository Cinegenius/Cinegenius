# Kamera und aktive Sensorfläche · 30. November 2026

Native Umsetzung nach Markus’ Auftrag „dann lass das implementieren“, anschließend auf seinen ausdrücklichen Installationsauftrag in **1.0 (16)** installiert. Ausschließlich Kameramodell, Aufnahmemodus, aktive Sensorfläche und bewusste Blickwinkelberechnung im vorhandenen Planeditor. Keine neue Shotliste, Kamerasteuerung oder Webveröffentlichung.

- Drei Kameras, 25 belegte Modi: ARRI ALEXA 35 (9), ALEXA Mini LF (9), Sony BURANO (7 X-OCN-LT-Modi). Eigene Maße und optionale Modell-/Modusbezeichnung ergänzen andere Kameras.
- Kamera und Objektiv behalten getrennte Katalogkennungen. Gespeicherte Maße bleiben beim späteren Katalogwechsel erhalten. Quellenlink nur für exakt passende bekannte Einträge; eigene/anders versionierte Werte sind entsprechend beschriftet.
- „Blickwinkel berechnen“ ist eine ausdrückliche Auswahl. Für sphärische Festbrennweiten/Zooms gilt `2·atan(aktive Breite/(2·Brennweite))`; zusätzlich vertikaler Winkel. Näherung ohne Bildkreis-, Verzeichnungs-, Nahfokus- oder Hardwareprüfung. Anamorphoten bleiben manuell.
- Der bisherige manuelle Winkel bleibt gespeichert. Zeichnung und bestehender PDF-/PNG-Renderer verwenden denselben berechneten horizontalen Winkel. Größen/Rotation/Quellen-/Kontorechte und übriger Katalog bleiben erhalten.
- Neue Archive tragen `camera-sensor-v1`. Geschlossene Dekodierung verhindert stilles Ignorieren neuer Angaben durch ältere Leser. Keine automatische Migration vorhandener Dateien.

86 Core-/Entwurfs-/Sprachzahlen-/Kompatibilitätsprüfungen und der vollständige unsignierte iOS-SDK-Bau auf dem aktuellen kombinierten Mac-Stand sind bestanden. 465 Eingaben vor/nach unverändert; alle sechs Kameraziele entsprechen dem Patch. Der signierte Native16-Gerätebau ändert anschließend nur zwei Versionsdateien. Alle 269 gesicherten Dateien und 16 Grundrisse sind vor Erststart unverändert erhalten. Native Inspector- und iPhone-Bedienung sind noch nicht abgenommen. Details und Installationsbelege unten.

## Gebundene Übernahme

`manifest.json` bindet fünf vorhandene Swiftdateien und einen neuen Coretest an die frische Mac-Quellübergabe mit 464 Eingaben (Continuity SDK R3; Gerät separat Native15). Die Basishashes aller Ziele müssen passen. Den Patch zuerst auf eine isolierte Kopie des **neuesten** Mac-Kandidaten anwenden und seine Zielhashes prüfen. Bei Abweichung inhaltlich zusammenführen und neu prüfen. Keine vollständigen historischen Quellbäume, `ScannerModel`, `PlanArchive`, `LocalWorkDeletionFence`, Continuity- oder Profilnavigation ersetzen. Kein Xcode-Projektdatei-Delta nötig; neue Typen stehen in der bestehenden `FilmPlanEquipment.swift`.

`translations.delta.json` enthält 16 neue Texte pro 17 Sprachen. Ausschließlich additiv in die aktuellen `NativeRoomScanner`-Scopes und vorhandenen eingebetteten Ressourcen übernehmen. Neun vollständige native Kataloge sind weiterhin von den 17 gemeinsamen Scopes zu unterscheiden. Neuere Continuity-/Profiltexte erhalten. Das Paket installiert und veröffentlicht nichts.

`verify-draft.py SOURCE_ROOT NEW_OUTPUT_DIRECTORY` kopiert nur das Core-Paket in ein neues Prüfverzeichnis, extrahiert die **tatsächliche** `FilmPlanEquipmentFormDraft`-Deklaration aus der UI und führt die Verhaltenstests aus. Swift muss eingerichtet sein. Dies ist keine SwiftUI- oder Geräteprüfung.

[Herstellerquellen, Prüfstand und Grenzen](../../../docs/app-camera-sensor-20261130.md).
