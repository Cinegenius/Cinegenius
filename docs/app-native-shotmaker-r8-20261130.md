# Nativer Shotmaker r8: Quellpaket und begrenzte Offline-Abnahme

Stand:30. November2026, Europe/Berlin. **Nur Quellsicherung und Statusdokumentation.** Die tatsächlich installierte/TestFlight-Fassung bleibt nach Meldung des Mac-Owners1.0(17). Kein neuer signierter Build, Upload oder Gerätezugriff aus dieser Übergabe.

## Gesicherte Quellen

Das unverändert gespeicherte [Paket](native-source/20261130-shotmaker-r8/README.md) bindet die eingefrorene Native17-Basis mit465 Dateien an den eingefrorenen unsigned SDKr8-Kandidaten mit480 Dateien.54 geändert,15 neu,0 entfernt,411 unverändert. Patchgröße657667Bytes, SHA-256 `bf41de8472209931062c0f99c3d8850b6ea8defb782d95a76c512a694c1de3cb`. Alle69 Änderungen sind Textquellen/-ressourcen. Enthalten sind Shotmaker-Dokumente, Kamera-/Pfad-/Gruppierung, Exporte/Übertragungshistorie, zugehörige Planeinstiege/Duplizieren, v2-Transferbelege, Texte und die enge Kamera-Konturkorrektur. Maßgeblich ist die69-Dateien-Liste im Paketmanifest.

Das ursprüngliche Paket umfasst zwölf unveränderte Dateien samt früheren Pending-Belegen. Der spätere Abschluss ergänzt getrennt 15 Prüfbelege und deren Manifest unter [final-review](native-source/20261130-shotmaker-r8/final-review/status.md). Keine vollständige native Quellkopie, App-Binaries, Fotos, Gerätearchive oder Buildlogs. Die vollständigen Dateimaps enthalten Pfade/Hashes; sie ersetzen nicht die tatsächlichen Basisdateien.

## Getrennte Nachweise

- **Serverseitig jetzt geprüft:** sämtliche zwölf Artefakthashes, vollständige Basis-/Zielmaps und69 Patchpfade konsistent; sichere relative Pfade und keine erkannten Schlüssel in der begrenzten Musterprüfung. Alle15 neuen Dateien unabhängig im Speicher aus dem Patch rekonstruiert und gegen Zielgröße/Hash geprüft. Prüfskript syntaktisch geprüft, nicht im Schreibmodus ausgeführt.
- **Vom Mac-Owner geliefert:** tatsächliche465-Dateien-Basis vollständig gelesen, daraus sämtliche480 Zielhashes im Speicher rekonstruiert,0 Quellschreibzugriffe. Das ist der Mac-Beleg `verification.safe.json`, kein hier neu ausgeführter vollständiger Rekonstruktionslauf.
- **Vom Mac-Owner geliefert:** unsigned SDKr8 Exit0,480 Eingaben unverändert; Lauf30.11.2026,22:36:22–23:01:39 Uhr Europe/Berlin. Exaktes Inputmanifest SHA `18bed477761009f1d90f3cbe9aea7b7c648c5722d5c9cc28167343b8ad977df7`, Ergebnisbeleg SHA `a3fb120e804064bcbfde3b06f642e1ceca421e13cf80876d13a8cfcaaa8d5537`. Der Server führt keinen Xcode-Build aus. Die signierten/gerätespezifischen Nachweise bleiben separat.
- Die ältere UIr2-Prüfung gehört zu r6. Der spätere r8-Abschluss enthält jetzt die begrenzte UIr3-Prüfung am Mac; historische Pending-Angaben im ursprünglichen Paket bleiben unverändert als zeitgebundene Belege erhalten. Sie werden durch den folgenden Nachtrag zeitlich eingeordnet, nicht rückwirkend umetikettiert.

## Abschlussnachtrag: UIr3 und unabhängige Nachlese

Der Mac-Owner meldet am30.11.2026 um23:38:48 Uhr Europe/Berlin Implementierung, Build und begrenzte Offline-Prüfung abgeschlossen. Sein eigener unsigned Catalyst-Prüfbau umfasst159 Eingaben und129 an die480 SDK-Quellen gebundene Produktionsdateien. Die anschließende tatsächliche Mac-Bedienung ist getrennt vom Buildbeleg dokumentiert. Das Beenden dieser eigenen Test-App wurde bestätigt.

- **Grundrisskopien:** zwei lokale Archivkopien und bewusste Wahl der ersten konkreten Plan-ID über den tatsächlichen Rückruf geprüft. Die Archivgrenze war ausdrücklich synthetisch; ursprünglicher Scanner-, Speichern- und Aktualisierenweg am iPhone bleiben offen.
- **Übertragungsverlauf:** zwei ausdrücklich synthetische v2-Endbelege ohne Wiederholen-Aktion sichtbar. Keine echte Serverantwort, Teamübertragung oder Online-Rechteprüfung.
- **PDF:** vier Seiten und zwölf inhaltliche Prüfungen vom Mac belegt; A-Kamera blau, B-Kamera grün. Der PDF-Beleg und seine fünf Produktionsquellen passen zum r8-Manifest. PDF und Bildschirmbilder wurden auf dem Server nicht selbst geöffnet; hier wurde die Belegbindung geprüft.
- **Continuity-Fotos:** zwei Testbilder über den tatsächlichen Kamera-Port mit simulierter Aufnahme ohne Pflichtbeschreibung gespeichert. Erstes Bild anschließend, zweites später im Ordner beschriftet; beide Beschriftungen blieben erhalten. Keine physische Kamera-, iPhone-Tastatur-, Gesten- oder Lebenszyklusabnahme.
- **Offene Dialogwechsel:** Der Projektwähler blieb nach Auswahl sichtbar; Escape zeigte die bereits geöffnete Kamera. Das unmittelbare Schließen des Verlaufs über Done war nicht bestätigt, Escape funktionierte. Beide unmittelbaren Wechsel bleiben offen und gelten nicht als bestandene Geräteabläufe.

Serverseitig wurden sämtliche16 Abschlussdateien gegen das Manifest SHA-256 `1a6bdfcbe59c6e0943ab01c545fe14c70465caa2cfdd3161fb4d945de1065e77` geprüft: unveränderte480 SDK-Eingaben, alle129 UI-Quellbindungen und konsistente Build-/PDF-/Ergebnisverweise. Das ist eine Hash-/Belegprüfung, kein hier wiederholter nativer Test. [Lesebeleg](native-source/20261130-shotmaker-r8/server-final-review-readback.safe.json).

Die getrennte Mac-Nachlese des Serverstands `66fa78cd` bindet174 Quelldateien,2101 Build-Eingaben,17 Kataloge,neun Migrationsquellen und20 vorhandene Prüfbelege. Sie wiederholt weder Servertests noch Browserläufe oder Liveabfragen und erteilt keine Freischaltungsfreigabe. Ihre benannte Grenze bei den34 Vorgängerspalten bleibt im Original erhalten. Ein [namentlicher Spaltennachtrag](native-source/20261130-shotmaker-r8/server-prerequisite-columns.safe.json) weist diese34 Spalten ausschließlich im bereits gespeicherten Katalog nach; keine neue Datenbankabfrage und keine nachträglich behauptete unabhängige Einzelprüfung.

Das mitgelieferte Datenschutzinventar bindet vorhandene Manifeste und Zwecktexte, bestätigt aber weder tatsächliche Datenerhebung noch einen aktuellen signierten Privacy-Report oder App-Store-Abnahme. Acht bereits seit Native17 teilweise übersetzte Sprachen haben keine eigenen Mikrofon-/Spracherkennungs-Zwecktexte. Diese Texte, die tatsächlichen Datenwege und gegebenenfalls erforderliche Zustimmungen bleiben eigene offene App-Store-Arbeit.

## Vor einer späteren Quellenintegration

Der aktuelle native Serverbaum ist **keine Native17-Basis**: von465 erwarteten Dateien sind nur16 hashgleich,23 abweichend und426 fehlen. Der Patch wurde deshalb nicht auf `mobile/` oder die laufenden17 Web-Sprachkataloge angewandt. Ein blindes Kopieren würde vorhandene Servertexte und andere native Arbeit gefährden.

Nur eine isolierte, vollständig auf alle465 Basisdateien geprüfte Native17-Kopie darf als Ausgangspunkt dienen. Abweichende/neue Quellen müssen gezielt zusammengeführt werden; kein Überschreiben durch eine alte Vollkopie. Der mitgelieferte Prüfer bietet lesende Basis-/Ziel-/Rekonstruktionsprüfung und einen ausdrücklich zu wählenden Schreibmodus. Hier wurden weder dieser Schreibmodus noch ein Git-Apply auf Produktquellen verwendet.

Der gemeinsam geprüfte Serverkandidat bleibt `66fa78cdd04ef9664f29359012326fa77ca74c23`; seine2101 Build-Eingaben sind durch diese reine Dokumentationssicherung unverändert. Native Config-v1 und Reconcile-v2 verwenden die bestehenden [Serververträge](app-shotmaker-team-files-contract-20261130.md) und den [v2-Nachfolger](app-team-files-reconcile-20261130.md). Teamdateien/Account/Shotsschema, Betriebsfreigaben und Veröffentlichung sind weiterhin getrennt, siehe [Freischaltungsplan](app-server-integration-20261130.md). Kein Flag, Datenbankschema, main-Stand oder App-Store-/TestFlight-Status wurde geändert.

Serverbeleg: `/srv/cinegenius/handoffs/20261130-shotmaker-native-r8/server-package-verification.safe.json`. Ursprüngliches Paket: `/srv/cinegenius/handoffs/20261130-shotmaker-native-r8/mac-source/`. Mac bleibt Owner von nativer Integration, UI/SDK-Abnahme, Signierung und einer gesondert beauftragten Installation.
