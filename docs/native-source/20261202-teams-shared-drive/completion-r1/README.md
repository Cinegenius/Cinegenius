# Teams als gemeinsame Dateiablage · 2. Dezember 2026

Der freigegebene Ablauf ist umgesetzt: **In Teams speichern → Dateiname → Team → Ordner → Hier speichern**. Unterordner und neue Ordner stehen im selben Dialog. Die native Umsetzung befindet sich in einem getrennten Kandidaten; auf dem iPhone bleibt die tatsächlich installierte Fassung **1.0(21)**. Die neue Serverablage ist noch nicht veröffentlicht oder aktiviert.

Die vor dem Bau vorgelegte und mit „ok“ bestätigte Collage liegt unter `outputs/teams-dropbox-concept-20261202/teams-collage.png`. Normale Ordnersymbole, eine kompakte Dateinamenseingabe, Suche und ein fester Speichern-Knopf setzen diesen Entwurf um. Ein einfacher Tipp öffnet und wählt den Ordner; Zurück wählt die übergeordnete Ebene. Bestätigte neue Ordner werden direkt geöffnet.

## Angeschlossene Werkzeuge

| Werkzeug | Datei in Teams | Erneute Bearbeitung |
|---|---|---|
| Floorscanner / Lichtplan | `.cgplan` mit Grundriss, Objekten und zulässigen eingebetteten Vorlagen | Im Floorscanner als eigene lokale Kopie öffnen; vorhandene private Änderungen werden nicht still überschrieben |
| Shotmaker | `.cgshot` mit mehreren Kameras, Shots und eingebetteten Grundrissständen | Im Shotmaker als eigene lokale Kopie öffnen |
| Dispo | Das tatsächlich ausgewählte ursprüngliche PDF, UTF-8-TXT oder CSV | Vorhandene Datei-/Vorschauwege; kein erfundenes neues Dispo-Originalformat |
| Continuity | Ausgewähltes Foto als JPG/PNG bzw. vorhandener JPEG-Transportexport für HEIC; PDF einer Serie | Vorhandene Datei-/Vorschauwege; das lokale Fotooriginal bleibt erhalten |

Zielzuordnungen sind private Merker. Sie erteilen keine Teamrechte. Jede bewusste Übertragung prüft aktuelle Anmeldung, Teammitgliedschaft, Ordner und Revisionen erneut. Bearbeitete Dateien ersetzen denselben Kopf nur mit passender Revision; ein Konflikt wird angezeigt. Ein geänderter Dateiname beziehungsweise ein anderes Ziel ist eine neue Kopie. Diese Fassung behauptet keine automatische Hintergrundsynchronisation oder gemeinsame gleichzeitige Bearbeitung.

## Zuverlässigkeit und Datenhaltung

Unklare Übertragungsergebnisse behalten ihren festen Schlüssel und unveränderten Inhalt. Ein eigener Statuszugang im Projekt funktioniert auch nach späterer Bearbeitung oder Ausblendung der Quelle. Fehlende oder nicht erreichbare Serverbelege werden nicht als Erfolg oder sichere Nichtübertragung ausgegeben. Vor der ersten Reservierung lediglich vorbereitete Kopien können lokal aufgegeben werden; Originale bleiben erhalten.

Vor dem Anlegen eines Dispo-Auftrags werden unter derselben synchronen Registry- und Dokumentverwaltungssperre die konkrete Dokumentlöschsperre, Quellenrevision, Verwaltungsrevision und das Original erneut geprüft. Continuity bindet denselben Schritt an aktuelle Fotometadaten oder Serie und Indexrevision. Keine Dateisystemsperre wird über eine Unterbrechung durch `await` gehalten. Nach dauerhaftem Vormerken verhindern die bestehenden Löschwege die Entfernung einer Quelle mit ungeklärter Cloudwirkung.

Textdateien müssen dem bestehenden Serververtrag entsprechen: gültiges UTF-8, keine verbotenen Steuerzeichen. Ungeeignete Originale werden vor Reservierung abgewiesen und verständlich erklärt; keine stille Umkodierung. JPG/PNG werden mit tatsächlichem Bildleser und maximal 40 Millionen Pixeln geprüft. Maximal 25 MiB je Teamdatei. Aufwendige Formatprüfung, Prüfsummen und der synchrone Journalvorgang laufen außerhalb des UI-Hauptakteurs; die bestehende kontogebundene Speicherfreigabe wird dabei erhalten.

## Belegte Prüfung und offene Grenzen

- Core-Nachlauf R13: **34 Tests**, keine Fehler. Enthält echte PNGs an/über der 40-Millionen-Pixel-Grenze, abgeschnittene Bilder, UTF-8/Steuerzeichen und die gleiche Dateisperre zwischen synchronem Stage, Actoraufruf und zweiter Journalinstanz.
- Wire-Nachlauf R3: **69 Prüfungen**, keine Fehler. Enthält die vier zuvor gefundenen Wiederaufnahme-/Version-/Umbenennungsfehler, normale Exportformate, die tatsächliche Default-Worker-Konstante und erhaltene Speicher-Ticketidentität. Keine SwiftUI-Bedienung aus diesem Hostlauf ableiten.
- Quellen-Nachlauf R5: **zehn Fälle**, keine Fehler, mit ganzen kanonischen Dispo-/Continuity-Stores und echtem Journal/Fence. Continuity führt die tatsächliche permanente Löschung synthetischer Fotos und den umgekehrten Sperrfall aus. Dispo verwendet den exakten dokumentgebundenen Löschmarker, keine behauptete Ausführung der gesamten Projekt-Löschengine. Konto-/Schreibadapter bleiben ausdrücklich synthetische Grenzen.
- Vollständiger abschließender unsigned iPhone-Bau R5: 489 unveränderte Eingaben erfolgreich, Exit0 in 269,42 Sekunden. Er enthält sämtliche Quellen-, Worker- und Erklärungstextkorrekturen. Map-SHA256 `59757728be2bd44063c0fffd96c05e33a37f84fafffd9ca5540384028eb03bae`; Log-SHA256 `6abf78f3b60bd85e1312aa118f68251b774d6c2312a61c1a566ebb24f5807b21`. Frühere R3/R4 bleiben getrennte Vorgängerbelege.
- 18 neue Texte in 17 Katalogen und 9+9 nativen Ressourcenkopien; alle vorhandenen Werte semantisch unverändert.
- Catalyst-R4-Komponentenbau erfolgreich (323 Eingaben). Die Fenstersteuerung liefert `cgWindowNotFound`; deshalb keine neue Bedienabnahme. Ältere tatsächliche R3-Bedienung belegte nur begrenzte synthetische Ordner-/Fehlerabläufe und führte zu späteren Bedienkorrekturen.

Keine echte Anmeldung, Team-Cloudübertragung, positive physische RoomPlan-Importprobe oder vollständige iPhone-Bedienabnahme. Kein signiertes neues Installationspaket, keine Installation, kein TestFlight-/Store-Upload, keine Migration oder Aktivierung.

## Quellen und Übergabe

Kandidat: `/Users/markusmueller/Library/Developer/CineGeniusDeviceHub/20261202-teams-shared-drive/candidate/source`.

Nachweise: `work/teams-shared-drive-20261202/`. Grundlage ist die unveränderte 481-Eingaben-Fassung Native21. Der Kandidat enthält acht neue Swift-Dateien und 51 geänderte Eingaben; insgesamt 489. Die unveröffentlichten Serververträge stammen aus `229c97a001857bf9504e645e8a44f6e86f612de2` auf `codex/app-team-documents-20261202`. Alte v1-Konfiguration und MIME-Prüfer bleiben erhalten; portable Formate und Öffnungsbridge enthalten weiterhin genau Grundriss und Shotmaker. Das R4-Reviewpaket bindet ganze geänderte Dateien einschließlich Projektdatei und die tatsächlich ausgeführten Testeingaben. Kein blindes Übernehmen älterer Server-Swiftquellen in die Nativebasis.
