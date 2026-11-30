# Kamera-/Sensorkatalog · 30. November 2026

## Auftrag und Umfang

Nach der ShotPlan-Bestandsaufnahme fragte Markus nach Herstellerdaten aus dem Web und beauftragte „dann lass das implementieren“. Umgesetzt ist der enge native Kamera-/Sensorabschnitt, kein pauschaler Bau sämtlicher ShotPlan-Vorschläge. Kameramodell → tatsächlicher Aufnahmemodus → aktive Bildfläche; vorhandene Objektiv-/Brennweitenwahl und ausdrücklich aktivierbare Blickwinkelberechnung. Drei Modelle/25 Modi und eigene Maße. Die normale Website bleibt unverändert.

Die fünf betroffenen bestehenden Swiftdateien und ein neuer Coretest liegen als [gebundener Patch](../mobile/native-patches/camera-sensor-v1/README.md) vor. Frische Basis ist die unabhängig hashgeprüfte Mac-Übergabe von 58 Dateien aus dem aktuellen 464-Eingaben-Kandidaten. Neuer Löschschutz, Continuity, `ScannerModel`, `PlanArchive`, `LocalWorkDeletionFence`, Profilnavigation und übrige Funktionen werden nicht ersetzt. Installiert bleibt nach aktuellem Mac-Beleg **1.0 (15)**; dieser Kamera-/Sensorkandidat ist noch nicht auf dem iPhone.

## Daten und Berechnung

| Modell | Enthaltene Modi | Herstellerbeleg |
| --- | --- | --- |
| ARRI ALEXA 35 | 9 aktive Sensorfenster von 4.6K Open Gate bis S16 | [Technical Data – Sensor Active Image Area](https://www.arri.com/en/cine-systems/cine-cameras/legacy-cine-cameras/alexa-35) |
| ARRI ALEXA Mini LF | 9 LF-/S35-Fenster | [Technical Data – aktive Fläche](https://www.arri.com/en/cine-systems/cine-cameras/alexa-mini-lf) |
| Sony BURANO | 7 ausdrücklich bezeichnete X-OCN-LT-Fenster, FF/FFc/S35/S35c | [Herstellerposter, BURANO v2.0](https://pro.sony/s3/2024/02/22094311/FL85-BURANO-Recording-Poster_A1_V12.pdf) |

Geprüft am 30. November 2026. Verwendet werden veröffentlichte Millimetermaße, nicht Dateicontainer, nominelle Sensorgröße oder aus Ausgabeauflösung geratenes Cropping. Beispiel: Mini LF 4.3K LF 16:9 nutzt 35,64 × 20,05 mm trotz UHD-Ausgabe; BURANO S35c 4K nutzt 17 × 9 mm. Rundung der Herstellertabellen bleibt erhalten. Sony-Modi sind ausdrücklich X-OCN LT, da das Poster für einzelne XAVC-Varianten andere Rundungen nennt. Der zuerst untersuchte ARRI-AFRO-Link lieferte 404 und wird nicht als Katalogquelle verwendet. VENICE 2 wurde wegen noch nicht vollständig belegter modusspezifischer Maße nicht aufgenommen.

Die Katalogrevision `2026-11-30-v1` ist unveränderlich. Modell, Modus, Revision und aktive Breite/Höhe werden als Snapshot im Plan gespeichert. Eine spätere Katalogrevision darf diese Maße nicht ersetzen. Bekannte Einträge werden auf korrekte Zusammengehörigkeit geprüft; begrenzte unbekannte Editionen bleiben gespeicherte Werte ohne Hersteller-Quellenlabel. Benutzertexte sind Daten, keine Anweisungen oder URL-Quelle. Keine Netzabfrage beim Öffnen/Auswählen/Berechnen; der Herstellerlink öffnet erst auf bewusste Wahl.

Für vollständige sphärische Optikdaten berechnen horizontale/vertikale Winkel `2·atan(Bildflächenmaß/(2·Brennweite))`. [Edmund Optics, Gleichung 1 und Grenzen der Näherung](https://www.edmundoptics.com/knowledge-center/application-notes/imaging/understanding-focal-length-and-field-of-view/). Keine Aussage über Bildkreis, Verzeichnung, Fokusatmung/Nahfokus, Fisheye, Anamorphoten oder tatsächlich verwendete Firmware/Lizenzen. Unvollständige/ungültige Angaben verhindern Speichern; es gibt keinen stillen Wechsel zu einem angeblich berechneten Ersatzwinkel. Der manuelle Winkel bleibt separat erhalten und ist bewusst wieder auswählbar.

## Bedienung und Archive

Die vorhandenen durchsuchbaren Auswahlseiten und Formflächen werden wiederverwendet. Nach Modellwechsel ist ein neuer Modus ausdrücklich zu wählen; Objektiv und Brennweite werden dadurch nicht gelöscht. Eigene Maße akzeptieren die vorhandene lokalisierte Zahlenverarbeitung. Ungültige oder halbfertige Eingaben sperren „Fertig“ im selben Eingabeereignis. Der Eltern-Inspector zeigt bei ungültigem Entwurf keinen veralteten Berechnungswert. Bestehende Kontoprüfung, Quellbindung, Abbruch/Verwerfen, Rückgängig und Navigation bleiben bestehen.

Nur der ausdrückliche Berechnungsmodus ändert den gezeichneten Kegel. Gemeinsamer Canvas und vorhandene Ausgabe verwenden `effectiveFieldOfView`. Eine lange Brennweite darf einen berechneten Winkel unter 1° liefern; die Begrenzung des alten manuellen Reglers wird darauf nicht angewandt. Aktive Sensorflächen, auch im manuellen Modus, verlangen das Archivmerkmal `camera-sensor-v1` zusätzlich zu `film-equipment-v1`. Bestehende Archive ohne neue Angaben erhalten ihre bisherige Darstellung und Kodierung.

## Prüfstand

- 73 Coretests bestanden: 59 bestehende und 14 neue Fälle für Katalog, Crop, Rechnung, fehlende Werte, Anamorphoten, Validierung, gespeicherte Editionen, Altdaten, Feature-Gates, History und Objektarten.
- Zusätzlich 10 Verhaltenstests der tatsächlichen extrahierten UI-Entwurfslogik bestanden: Modell-/Moduswechsel, fremder Modus, Kommawerte/unvollständige Eingabe, manuell/berechnet, unbekannte Objektiv-/Sensor-Snapshots, leere Kamera und Kranänderung.
- Zwei zusätzliche Tests verwenden die tatsächliche `ScannerStrings.parseNumber`-Methode über alle 17 Sprachen: Dezimaltrenner/Präzision sowie Ablehnung unvollständiger, gemischter und nachgestellter Texte.
- Vollständiger unsignierter Xcode-/iOS-SDK-Bau des zusammengeführten Kamera-/Profil-/Continuity-Kandidaten am 30. November um 11:54:33 Uhr deutscher Zeit bestanden: Exit 0, BUILD SUCCEEDED, alle 465 Eingaben vor/nach unverändert. Die zwölf vorhandenen Compilerwarnungen sind gegenüber der vorherigen R3-Basis unverändert; keine neue Warnung. Das ist ein Buildnachweis, keine Bedienabnahme.
- 17 gemeinsame Sprachkataloge/11887 Schlüssel bestanden. 16 neue Texte je Sprache; vorhandene native Vollsprachen bleiben neun. Kein Nachweis vollständiger nativer 17-Sprachen-Abdeckung.
- Sechs Patchziele auf isolierte frische Basis angewandt und alle Zielhashes kontrolliert. Neue Sprachwerte nur additiv; separate aktuelle Mac-Änderungen bleiben erhalten.

Die abschließende Wiederholung auf dem eingefrorenen review1 besteht 86 Tests: 73 Core-, zehn Entwurfs-, zwei Sprachzahlentests und eine tatsächliche Alt-/Neuleser-Gegenprobe. Der separat kompilierte aktuelle Baselineleser besteht 60 Tests; sein synthetisches Altarchiv bleibt beim neuen Leser bytegleich, und alle 27 neuen Sensorarchive (25 Katalogmodi, zwei eigene einschließlich manuellem Winkel) werden vom tatsächlichen alten Leser zurückgewiesen. Alle bisherigen Werte in 17 aktuellen Mac-Sprachscopes und neun eingebetteten Vollkatalogen sind erhalten. Der erfolgreiche SDK-Abschluss ist mit sieben kleinen Mac-Belegen auf dem Server nachvollzogen: Quellmanifest `78f90c878756e0786834422e9b738d6124b9a44a05447f96afe565e246855163`, Ergebnis `c9318a0d4905d658e55524a70af06d6db4c8b399cf65757e3fa5ff6dda915bf5`. Alle sechs Kameraziele stimmen mit dem geprüften Patch überein, die 35 additiv geänderten Sprachdateien sind mit dem Buildmanifest verknüpft und die gesonderten Scanner-/Archiv-/Löschschutzdateien entsprechen der frischen Basis. Insgesamt 422 frühere Builddateien erhalten, 42 geändert und ein Test neu; keine entfernt. Die zweite native Profilkorrektur gehört dem Mac-Auftrag und wird hier nicht als zusätzlich physisch geprüft ausgewiesen. Der frühere Catalyst-Katalogharness enthält den neuen Kamera-Inspector nicht: **keine native UI-Abnahme dieses Dialogs** aus dessen früheren Ergebnissen ableiten. Echte iPhone-Tastatur, Zoom-/Zweifingergesten, vollständige Konto-/Locationabläufe und physischer PDF-/PNG-Export sind separat offen. Keine neue Veröffentlichung, Geräteinstallation, Anbieteranfrage oder produktive Datenänderung.

Belege: `/srv/cinegenius/handoffs/20261130-camera-sensor-implementation/`; Basis `/srv/cinegenius/handoffs/20261130-camera-sensor-app-source/`. Die beendete [ShotPlan-Untersuchung](app-shotplan-reference-20261130.md) bleibt als Referenz erhalten; ungelesene ShotPlan-Menüs werden dadurch nicht als geprüft behauptet.


Quelländerungen: Server-App-Branch `codex/app-floor-catalog-20261129`, Implementierung `acd6e50f`, ergänzende echte Sprachzahlenprüfung `8c1974db`. Auf dem Mac gezielt in `work/continuity-delete-20261130/candidate/source` integriert. Kein Vollbaum-Rücksetzen und keine neue Versions-/Installationsvergabe. Server-Abschlussprüfung: `server-sdk-validation.json` unter dem oben genannten Belegverzeichnis.
