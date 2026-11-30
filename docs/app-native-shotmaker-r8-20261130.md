# Nativer Shotmaker r8: gebundenes Quellpaket

Stand:30. November2026, Europe/Berlin. **Nur Quellsicherung und Statusdokumentation.** Die tatsächlich installierte/TestFlight-Fassung bleibt nach Meldung des Mac-Owners1.0(17). Kein neuer signierter Build, Upload oder Gerätezugriff aus dieser Übergabe.

## Gesicherte Quellen

Das unverändert gespeicherte [Paket](native-source/20261130-shotmaker-r8/README.md) bindet die eingefrorene Native17-Basis mit465 Dateien an den eingefrorenen unsigned SDKr8-Kandidaten mit480 Dateien.54 geändert,15 neu,0 entfernt,411 unverändert. Patchgröße657667Bytes, SHA-256 `bf41de8472209931062c0f99c3d8850b6ea8defb782d95a76c512a694c1de3cb`. Alle69 Änderungen sind Textquellen/-ressourcen. Enthalten sind Shotmaker-Dokumente, Kamera-/Pfad-/Gruppierung, Exporte/Übertragungshistorie, zugehörige Planeinstiege/Duplizieren, v2-Transferbelege, Texte und die enge Kamera-Konturkorrektur. Maßgeblich ist die69-Dateien-Liste im Paketmanifest.

Es wurden ausschließlich die zwölf übergebenen Paketdateien samt früheren Pending-Belegen übernommen. Keine vollständige native Quellkopie, App-Binaries, Fotos, Gerätearchive oder Buildlogs. Die beiden vollständigen Dateimaps enthalten Pfade/Hashes; sie ersetzen nicht die tatsächlichen Basisdateien.

## Getrennte Nachweise

- **Serverseitig jetzt geprüft:** sämtliche zwölf Artefakthashes, vollständige Basis-/Zielmaps und69 Patchpfade konsistent; sichere relative Pfade und keine erkannten Schlüssel in der begrenzten Musterprüfung. Alle15 neuen Dateien unabhängig im Speicher aus dem Patch rekonstruiert und gegen Zielgröße/Hash geprüft. Prüfskript syntaktisch geprüft, nicht im Schreibmodus ausgeführt.
- **Vom Mac-Owner geliefert:** tatsächliche465-Dateien-Basis vollständig gelesen, daraus sämtliche480 Zielhashes im Speicher rekonstruiert,0 Quellschreibzugriffe. Das ist der Mac-Beleg `verification.safe.json`, kein hier neu ausgeführter vollständiger Rekonstruktionslauf.
- **Vom Mac-Owner geliefert:** unsigned SDKr8 Exit0,480 Eingaben unverändert; Lauf30.11.2026,22:36:22–23:01:39 Uhr Europe/Berlin. Exaktes Inputmanifest SHA `18bed477761009f1d90f3cbe9aea7b7c648c5722d5c9cc28167343b8ad977df7`, Ergebnisbeleg SHA `a3fb120e804064bcbfde3b06f642e1ceca421e13cf80876d13a8cfcaaa8d5537`. Der Server führt keinen Xcode-Build aus. Die signierten/gerätespezifischen Nachweise bleiben separat.
- Die ältere UIr2-Prüfung gehört zu r6. UIr3 gegen r8 ist zum Übergabezeitpunkt noch in Arbeit; keine neue UI-/Kamera-/Tastatur-/Lifecycle- oder physische Abnahme daraus ableiten. Historische Pending-Angaben im Paket bleiben unverändert als zeitgebundene Belege erhalten.

## Vor einer späteren Quellenintegration

Der aktuelle native Serverbaum ist **keine Native17-Basis**: von465 erwarteten Dateien sind nur16 hashgleich,23 abweichend und426 fehlen. Der Patch wurde deshalb nicht auf `mobile/` oder die laufenden17 Web-Sprachkataloge angewandt. Ein blindes Kopieren würde vorhandene Servertexte und andere native Arbeit gefährden.

Nur eine isolierte, vollständig auf alle465 Basisdateien geprüfte Native17-Kopie darf als Ausgangspunkt dienen. Abweichende/neue Quellen müssen gezielt zusammengeführt werden; kein Überschreiben durch eine alte Vollkopie. Der mitgelieferte Prüfer bietet lesende Basis-/Ziel-/Rekonstruktionsprüfung und einen ausdrücklich zu wählenden Schreibmodus. Hier wurden weder dieser Schreibmodus noch ein Git-Apply auf Produktquellen verwendet.

Der gemeinsam geprüfte Serverkandidat bleibt `66fa78cdd04ef9664f29359012326fa77ca74c23`; seine2101 Build-Eingaben sind durch diese reine Dokumentationssicherung unverändert. Native Config-v1 und Reconcile-v2 verwenden die bestehenden [Serververträge](app-shotmaker-team-files-contract-20261130.md) und den [v2-Nachfolger](app-team-files-reconcile-20261130.md). Teamdateien/Account/Shotsschema, Betriebsfreigaben und Veröffentlichung sind weiterhin getrennt, siehe [Freischaltungsplan](app-server-integration-20261130.md). Kein Flag, Datenbankschema, main-Stand oder App-Store-/TestFlight-Status wurde geändert.

Serverbeleg: `/srv/cinegenius/handoffs/20261130-shotmaker-native-r8/server-package-verification.safe.json`. Ursprüngliches Paket: `/srv/cinegenius/handoffs/20261130-shotmaker-native-r8/mac-source/`. Mac bleibt Owner von nativer Integration, UI/SDK-Abnahme, Signierung und einer gesondert beauftragten Installation.
