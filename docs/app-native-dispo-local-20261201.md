# Native lokale Dispo · 1. Dezember 2026 · Quellen-/SDK-Zwischenstand

Gesichert ist der unveränderte Mac-Zwischenstand `SOURCE_AND_FULL_UNSIGNED_SDK_PASSED_UI_PENDING`. Die lokale Dispo-Vorbereitung und bewusste Übernahme in Heute sind implementiert und durch Mac-Quell-, Funktions- und SDK-Belege gestützt. Eine tatsächliche Bedienungs- oder iPhone-Abnahme ist damit nicht belegt. Installiert bleibt das frühere signierte **1.0(18)**, TestFlight bleibt17. Der neue unsignierte Kandidat trägt weiterhin Versionsmetadaten18, ist aber ein anderes, nicht installiertes Artefakt.

## Umfang und Grenzen

- Lokaler, begrenzter DE-/EN-Regelparser für lesbare Text-PDFs, TXT und CSV. Keine OCR für Bild-PDFs und keine Behauptung beliebiger Layoutunterstützung. Unklare Angaben bleiben zur manuellen Prüfung offen.
- Separate, quellgebundene Prüfung von Person, Datum, Zeitzone, Zeit-/Orts-/Kontakt-/Notizzeilen. Person ausdrücklich auswählen oder manuell benennen. Vorschläge werden nicht automatisch als Heute-Auswahl übernommen; erst die bewusste Bestätigung speichert Prüfung und Auswahl gemeinsam mit Versionskontrolle.
- Drehfertig/Drehbereit ist nicht Arbeitsbeginn. Personenbezogene Angaben bleiben von allgemeinen Angaben getrennt. Manuelle Änderungen erzeugen keine erfundenen Quellenbelege; der kanonische Analysen-Fingerprint und die ursprünglichen Quelldateien bleiben erhalten.
- Frühere KI-Ergebnisse bleiben in der Historie lesbar. Herkunftsmetadaten liegen außerhalb des Analysen-Fingerprints. Der persönliche Client arbeitet lokal und abbrechbar; alte generische Call-Sheet-Einstiege werden vor dem Anbietertransport geschlossen. Andere ausdrücklich gewählte Genie-Werkzeuge bleiben separat.
- Lokale Herkunft oder manuelle Prüfung verwendet die Version2 des bestehenden Dispo-Speicherumschlags. Alte Version1-Schreiber müssen diese Daten zurückweisen, statt Prüfungen zu verlieren. Rein alte Version1-Daten bleiben lesbar und werden beim Lesen nicht umgeschrieben. Die bestehende Löschschutzprüfung berücksichtigt dieselbe Umschlagsform; keine Löschung wurde ausgeführt.

Das ist kein vollständiger Sprachparser für17 Sprachen. Die33 neuen Bedienungstexte liegen in17 Message-Scopes und den bestehenden neun plus neun gebündelten nativen Katalogen. Die übrigen acht nativen Sprachbereiche bleiben unvollständig. Native17-Sprachen-Bedienung, echte Dokumentimporte und Nutzerabläufe sind nicht abgenommen. Der KI-freie Smart-Server-/App-Client ist ein getrennter unveröffentlichter Webkandidat.

## Unveränderte Originale und Quellenbindung

Das [Paketmanifest](native-source/20261201-dispo-local/manifest.safe.json) bindet elf Nutzdateien; mit dem Manifest sind es **zwölf Originaldateien**. Der zusätzliche unabhängige Mac-Paketprüfbericht ist als dreizehnte Originaldatei separat erhalten. Der [eigene Serverbeleg](native-source/20261201-dispo-local/server-package-readback.safe.json) ist eine neue vierzehnte Datei und ersetzt keinen Originalnachweis.

| Bindung | SHA256 |
| --- | --- |
| Paketmanifest | `26eb1585779d60a7f96d6403f83e288f3824f56dfd20608fd2d96b3846988419` |
| Unabhängiger Mac-Paketprüfbericht | `adc59f33648a923338c5a15f22ba02392f546b6d29c93f9bf8c2377eda49b0aa` |
| Exakte Shotmaker-SDKr4-Basis481 | `07c999ba5cbf1259d819f25f2a0cd07d4b04cbf77fef9a706df4ad69a0f6b801` |
| Dispo-SDKr2-Ziel481 | `82e6beb385f58c13af69fe4d3c98de2b29b5914db0cfe8cd13973cc6e1f983ed` |
| Unsignierter SDKr2-Ergebnisbeleg | `e201413d3bf3a4d267dee9408e4ce067025ef51948d9d54d181c3007183d012e` |

Die Basisdatei ist bytegleich zum bereits archivierten [Shotmaker-r4-Manifest](native-source/20261201-shotmaker-simple/final-review/r4-final-source481.safe.json). Beide Listen enthalten481 Pfade:46 geändert, davon11 Swift und35 JSON;435 unverändert, keine neuen oder entfernten Pfade. Der Patch enthält46 Ziele und89 Hunks. Die69 vom Mac ausdrücklich bezeichneten Floor-/Core-/Shotmaker-/Continuity-/Transfer-/Versions-/Projektdateien haben in beiden Manifesten dieselben Hashes. Versions- und Signierungseinstellungen sind unverändert.

**Auf dem Server selbst geprüft:** Hash und Länge aller Paketdateien, Bytegleichheit aller13 archivierten Originale, vollständige Basis-/Zielpfadmenge, Änderungs- und Hunklisten,69 unveränderte Referenzbindungen, Übersetzungsdelta mit33 Schlüsseln in17 Scopes sowie die35 zugehörigen Katalogbindungen. SDK-/Core-/Store-Ergebnisbelege, Quellprüfbericht und unabhängige Paketprüfung verweisen auf dieselben Dateien. Alle2101 Produktbaueingaben des getrennten gemeinsamen Serverkandidaten bleiben hashgleich.

Die neue Dokumentation besteht die Git-Whitespaceprüfung. Im unverändert archivierten Originalpatch meldet derselbe Lauf zehn reine Leerraum-Kontextzeilen; diese bleiben absichtlich bytegleich zum übergebenen Patch. Der Kontrolllauf unter Ausschluss genau dieses Originalartefakts ist fehlerfrei. Keine Prüfkonfiguration oder Produktdatei wurde dafür geändert.

**Vom unabhängigen Mac-Prüfer belegt, hier nicht wiederholt:** vollständige Rekonstruktion der481 Zielquellen im Speicher aus der exakten eingefrorenen Basis, Bytevergleich mit den tatsächlichen SDKr2-Quellen und Erhalt der alten Analysen-/Validatorbytes. Der Server besitzt keine passende vollständige native Produktbasis; keine Patchanwendung, Quellrekonstruktion oder Swift-Ausführung wurde hier behauptet oder durchgeführt.

## Tests und offene Bedienprüfung

Der Mac-Buildowner belegt **27 Corefälle** für Parser, Prüfung und alte Leser sowie **14 separate Fälle** mit tatsächlichem Store/Projection/Flock/CAS/Fence und altem Store. Frühere21-/25-Coreläufe werden nicht addiert. Eine vorherige Store-Prüfhülle scheiterte beim Bauen an einer Modulnamensmehrdeutigkeit; drei qualifizierte Fixture-Verweise ermöglichten den späteren Lauf, ohne Produktkorrektur aus diesem Fehler. Die Ergebnisdateien binden synthetische Prüfeingaben und Loghashes. Originale Testlogs und vollständige Fixtures sind nicht Bestandteil dieses Pakets; auf dem Server wurden die Tests nicht erneut ausgeführt.

Der vollständige unsignierte SDKr2-Bau für `generic/platform=iOS` mit dem TestFlight-Schema lief am1. Dezember von **12:25:40 bis12:29:59 Uhr Europe/Berlin** erfolgreich;481 Baueingaben blieben unverändert. Dies ist kein signiertes Distributionsarchiv, Upload oder Gerätebuildnachweis auf dem iPhone. Der Mac-Lokalisierungsbeleg bestätigt74.643 alte Texte und3.499 Platzhaltervorkommen sowie ursprüngliche Rohbytes; der Server prüft dessen Manifest- und Deltabindung, nicht erneut alle historischen Katalogbytes.

Der ursprüngliche Status `UI_PENDING` bleibt unverändert. UIr2 scheiterte an fehlenden gemeinsamen Helfern. Der Mac-Owner meldete anschließend einen bestandenen UIr3-Prüfhüllenbau mit313 Eingaben und282 Quellbindungen, ergänzt um drei exakte Helferausschnitte, und den Beginn einer begrenzten Catalyst-Bedienprüfung. **Diese spätere Meldung ist kein Bestandteil des hier archivierten Pakets und keine Bedienungsabnahme.** Ein tatsächlicher GUI-Abschluss benötigt einen gesonderten additiven Beleg; alte Statusdateien dürfen dafür nicht umetikettiert werden.

Offen bleiben tatsächliche manuelle Bearbeitung, kontrollierte Heute-Übernahme, Zurück-/Wiederaufnahme-/Tastaturabläufe und Darstellung langer Texte sowie echte iPhone-, Konto- und Dokumentabläufe. Synthetische Speicherprüfungen belegen keinen Erhalt realer Gerätedaten. Die vorhandene Installation18 und ihr separater Startnachweis werden nicht als Prüfung dieser neuen Dispo-Fassung verwendet.

## Übergabe und Veröffentlichungsgrenze

Dieser Commit enthält ausschließlich Archiv und Dokumentation auf `codex/app-server-integration-20261130`. Native Quellen, laufende Website, App-Webruntime, Sprachproduktdateien, Datenbank und Flags wurden nicht verändert. Keine Signierung, Installation, Veröffentlichung, Anbieteranfrage oder neue kostenpflichtige Prüfung. Der Mac bleibt alleiniger Owner der nativen Quellen und Gerätearbeit; ein späterer Einbau muss exakt an SDKr4 anknüpfen und alle481 Zielhashes prüfen. Neuere Sprachtexte anderer Arbeiten dürfen nicht durch alte Gesamtkataloge ersetzt werden.

Externe unveränderte Originale: `/srv/cinegenius/handoffs/20261201-dispo-local/mac-source/` und daneben `mac-source-independent-review.safe.json`. Eigene Verifikation: `server-readback.py` und `server-package-readback.safe.json` im selben Übergabeordner. Der [vorherige Shotmaker-Abschluss](app-shotmaker-simple-20261201.md) und die [tatsächliche Native18-Installation](app-native18-local-preparation-20261201.md) bleiben eigenständige Nachweise.
