# Native 1.0(18): lokal vorbereitet, Installation ausdrücklich verschoben

Stand: **1. Dezember 2026, Europe/Berlin**. Der Mac-Owner hat den vollständigen signierten Entwicklungsbau für das bekannte iPhone abgeschlossen. Markus hat die weitere Gerätearbeit ausdrücklich auf seine nächste Rückmeldung verschoben. Zuletzt am Gerät beobachtet bleibt **1.0(17)**; während der Verschiebung wurde der Gerätestand nicht erneut abgefragt. Kein neuer TestFlight-Upload, App-Store-Release oder Serverlivegang.

## Gebundener Vorbereitungsstand

Der signierte Archivbau lief vom30.11.2026,23:54:12 Uhr bis01.12.2026,00:12:51 Uhr Europe/Berlin und endete erfolgreich. Alle480 Eingaben blieben während des Baus unverändert. Gegenüber dem bereits geprüften [r8-Kandidaten](app-native-shotmaker-r8-20261130.md) sind478 Hashes identisch; ausschließlich `mobile/ios/TestFlight.xcconfig` und `mobile/ios/testflight-metadata.json` tragen die neue Versionsangabe. Das ist kein neuer Funktionsumfang gegenüber r8 und kein TestFlight-Veröffentlichungsnachweis.

Der getrennte lokale Mac-Prüfbeleg bestätigt Signaturprüfung einschließlich verschachtelter Komponenten, App-Version18, exakt drei Entwicklungsberechtigungen, Bindung an das bereits bekannte Geräteprofil und dessen Gültigkeit bis24.11.2027. Alle91 App-Dateien, neun gebündelten nativen Sprachkataloge und drei gemeinsamen Skripte wurden dort geprüft. Die neun Kataloge bedeuten keine Vollständigkeitsbehauptung für alle17 Websprachen. Bestehende Grenzen bei Zwecktexten und echter Gerätebedienung aus dem r8-Bericht bleiben offen.

- Quellmanifest SHA-256: `41ccdb4b61d46c486d074eb56eed087978b416c5de6f79a34ce2b2296e47b8dd`.
- App-Binärhash: `0380c396459b2e29d82dbc9099914abbb01204af823d8acbc768cc89b41c024c`.
- Bereitschaftsbeleg SHA-256: `6560128b37177bcb05d17198f01576b08e850d0bc8d08c4e7aa7dfff09c95b2d`.
- Übergabemanifest SHA-256: `0243bdf9c61349557a1ae039eacbc994ed6bdb4c715609a38444b5c6685064fa`.

Die zehn unveränderten Metadatendateien sind unter [native-source/20261201-native18-local-preparation](native-source/20261201-native18-local-preparation/README.md) gesichert. Archiv, App-Binärdatei, rohe Profilbytes, Signierschlüssel und Nutzersicherungen wurden nicht übertragen. Serverseitig wurden sämtliche Übergabehashes, Verweise,480 Quellhashes gegenüber r8 und der Verschiebungsstatus abgeglichen; Signatur und tatsächliche Mac-Quelldateien wurden hier nicht erneut geprüft. [Server-Lesebeleg](native-source/20261201-native18-local-preparation/server-readback.safe.json).

## Verschiebung und bewusste Fortsetzung

Die direkte menschliche Vorgabe lautet „ich stecke das handy ab“, „bereite alles vpr“ und „das machen wir dann morgen“. Der erhaltene [Verschiebungsmarker](native-source/20261201-native18-local-preparation/deferred-by-user.safe.json) sperrt beide Geräteskripte bis zu einer neuen menschlichen Fortsetzung. Tageswechsel oder Geräteverfügbarkeit sind keine Fortsetzung. Es gibt keinen Timer und keine automatische Installation.

Bis dahin keine Geräteabfragen, neue Sicherung, Installation oder App-Starts. Mac bleibt alleiniger Installationsowner. Nach neuer menschlicher Rückmeldung zunächst die lokalen Archiv-/Quell-/Signaturbindungen und dann das bekannte Gerät frisch prüfen. Offene Entwürfe speichern und entsperrten Home-Bildschirm aktuell bestätigen lassen; frühere Bestätigungen nicht umdatieren. Den ursprünglichen Verschiebungsbeleg erhalten.

Die bestehende Routine sichert anschließend alle sieben vorgesehenen Ordner frisch und prüft ein Sicherungsalter von höchstens90Sekunden vor dem Update ohne Deinstallation. Vor dem ersten Start müssen Namen und Hashes aller sieben Ordner sowie vorhandener Planarchive übereinstimmen. Bei Abweichung stoppen. Startantwort/PID und tatsächliche sichtbare Bedienung getrennt dokumentieren. Der genaue Ablauf steht im unveränderten Mac-README; dieser Bericht startet ihn nicht.

## Unveränderte Server- und Prüfgrenzen

Die2101 Eingaben des gemeinsamen Serverkandidaten `66fa78cdd04ef9664f29359012326fa77ca74c23` sind unverändert. Keine Produktquelle bearbeitet, kein neuer Build/Test auf dem Server, keine Migration oder Aktivierung. Neue Shots-/Teamdatei- und Projektfunktionen bleiben gesondert unveröffentlicht und unterliegen dem [Freischaltungsplan](app-server-integration-20261130.md). Ein lokales iPhone-Update würde sie nicht automatisch aktivieren.

Dieser Checkpoint belegt Vorbereitung, keine Installation oder physische Abnahme. Kamera, Tastatur, Gesten, Lebenszyklus, die beiden offenen Dialogwechsel und echte Teamübertragungen bleiben nach tatsächlicher Bereitstellung separat zu prüfen.
