# Version18 für den nächsten iPhone-Test vorbereitet

Die lokale Fassung1.0(18) ist vollständig gebaut und signiert. Die480 Eingaben sind unverändert; gegenüber dem bestandenen r8-Stand unterscheiden sich ausschließlich die beiden Versionsdateien,478 Dateien sind gleich. Signatur, genaue Entwicklungsrechte, bestehendes Geräteprofil und neun gebündelte Sprachkataloge sind geprüft.

Markus hat die Übertragung ausdrücklich auf morgen verschoben und das Abstecken angekündigt. Deshalb wurden keine neue Sicherung, Installation und kein Erststart ausgeführt. `deferred-by-user.safe.json` sperrt beide Geräteskripte vor ihren Geräteschritten. Es ist keine automatische Termininstallation eingerichtet. Auf dem iPhone wurde zuletzt1.0(17) gelesen; das wird während der Verschiebung nicht erneut abgefragt.

Archiv und App bleiben lokal:

- `/Users/markusmueller/Library/Developer/CineGeniusDeviceHub/20261130-shotmaker-18/signed-archive-18/CineGenius-18.xcarchive`
- App darin: `Products/Applications/App.app`
- Archivbeleg: `archive18.safe.json`
- Vollständiger Quellstand: `source-manifest.safe.json`
- Gebundene App-Dateien und Binärhash: `bundle-pin.safe.json`

## Bewusste Fortsetzung bei Markus' Rückkehr

1. Neue direkte Rückmeldung abwarten, dass der iPhone-Test jetzt fortgesetzt werden soll. Nicht allein wegen Tageswechsel oder Geräteverfügbarkeit starten.
2. Vorhandene Archiv-/Quell-/Signatur-/Profilbindungen erneut lokal prüfen. Unveränderten Stand18 verwenden, keine andere laufende Arbeit darüberkopieren.
3. Erst dann bekannte Geräteidentität, installierte Version und Erreichbarkeit frisch lesen; die bewährte Routine erlaubt die vorhandene gekoppelte Kabel- oder lokale Netzwerkverbindung.
4. Offene Entwürfe speichern lassen und iPhone entsperrt auf Home belassen. Neue menschliche Bestätigung zum exakt vorbereiteten Archiv in `human-ready.safe.json` festhalten. `human-ready.template.json` ist keine Bestätigung.
5. Den Verschiebungsmarker erst nach dieser neuen menschlichen Fortsetzung nachvollziehbar aus dem aktiven Weg nehmen; den ursprünglichen Nachweis erhalten. Keine alten Antworten umdatieren.
6. Als einziger Installationsowner `install18.py --execute <SHA256 von archive18.safe.json>` ausführen. Die Routine stoppt ausschließlich den eigenen alten App-Prozess, sichert alle sieben vorgesehenen Ordner frisch, prüft die exportierten Bytes und ein Sicherungsalter von höchstens90Sekunden vor dem In-place-Update. Keine Deinstallation, kein Reset.
7. Alle sieben Ordner und sämtliche vorhandenen Planarchive vor dem ersten Start vollständig nach Namen und Hash vergleichen. Bei Abweichung stoppen und erhaltene Belege untersuchen; keine blinde Wiederholung oder Rücksicherung.
8. Erst nach dem erfolgreichen finalen Installationsbeleg `launch18.py --execute <SHA256 von iphone-install-18.safe.json>` ausführen. Standardstart ohne Zusatzargumente, ohne DeviceHub, ohne Kamera-/Planbedienung. Tatsächliche Apple-Startantwort/PID wird getrennt von einer sichtbaren UI-Abnahme dokumentiert. Anschließend bedient Markus das iPhone selbst.

Der Shotmaker ist nativ über **Work → Tools → Shotmaker → Projekt** sowie direkt im jeweiligen Projekt erreichbar. Continuity erlaubt Beschriftung nach einer Aufnahme und später aus dem Ordner. Die neuen Serverfunktionen für Shots/Teamdateien und die Projektoptimierung wurden separat gebaut, sind aber noch nicht produktiv aktiviert; ein lokales iPhone-Update aktiviert sie nicht. Eine neue TestFlight-Verteilung ist aus diesem lokalen Testauftrag ebenfalls nicht ausgeführt.
