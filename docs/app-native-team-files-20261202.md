# Native Teamdateien · 2. Dezember 2026

**Der native Anschluss ist als unveröffentlichter Quellkandidat vollständig für das iPhone-SDK gebaut.** Der abschließende unsignierte Bau R5 enthält exakt die unabhängig geprüften R4-Quellen. Die aktuelle Oberfläche, echte angemeldete Cloudübertragungen und die Bedienung auf dem iPhone sind weiterhin nicht abgenommen. Auf dem Gerät bleibt die belegte Version **1.0(21)**; dieser Kandidat ist kein neues signiertes Installationspaket. Seine Versionsmetadaten sind ebenfalls noch21.

Die [Serververträge und Freischaltungsbedingungen](app-team-editable-documents-20261202.md) bleiben unveröffentlicht. Der funktionale Serverstand ist `229c97a001857bf9504e645e8a44f6e86f612de2`. Dieser Nachtrag archiviert ausschließlich Dokumentation und Originalbelege: kein Übertragen des nativen Patches auf die inkompatiblen Serverquellen, keine Migration, Aktivierung, Signierung, Installation oder Veröffentlichung.

## Angeschlossener Ablauf

Der nach der bestätigten Mac-Collage implementierte Weg lautet **In Teams speichern → Dateiname → Team → Ordner → Hier speichern**. Ein Tipp öffnet und wählt einen Ordner; Zurück führt zur übergeordneten Ebene. Unterordner, Suche und neue Ordner bleiben im selben Dialog.

| Werkzeug | Übertragbarer Inhalt | Öffnen |
|---|---|---|
| Floorscanner / Lichtplan | Bearbeitbares `.cgplan` einschließlich erlaubter Vorlagen | Bewusste Übernahme als eigene lokale Kopie im Floorscanner |
| Shotmaker | Bearbeitbares `.cgshot` mit Shots, Kameras und eingebetteten Grundrissständen | Bewusste Übernahme als eigene lokale Kopie im Shotmaker |
| Dispo | Das ausgewählte ursprüngliche PDF, UTF-8-TXT oder CSV | Bestehende Datei-/Vorschauwege |
| Continuity | JPG/PNG beziehungsweise bestehender JPEG-Transportexport für HEIC; Serien-PDF | Bestehende Datei-/Vorschauwege; lokales Fotooriginal bleibt erhalten |

Die neuen portablen Originalformate und die native Öffnungsbridge bleiben auf **Grundriss und Shotmaker** begrenzt. Dispo und Continuity verwenden für die genannten Dateien den bisherigen MIME-Vertrag, kein neues bearbeitbares Originalformat und keine allgemeine JSON-/ZIP-Freigabe. Höchstens25MiB je Teamdatei; Base64-Mehrbedarf zählt mit.

Private Zielmerker erteilen keine Teamrechte. Aktuelle Anmeldung, Teammitgliedschaft, Ordner, Version und Revision werden erneut geprüft. Eine bewusste Aktualisierung desselben Dateikopfs verlangt passende Revisionen; andere Namen/Ziele erzeugen neue Kopien. Keine automatische Hintergrundsynchronisierung oder gemeinsame gleichzeitige Bearbeitung. Unklare Ergebnisse behalten ihren festen Auftragsschlüssel und ihre unveränderten Bytes. Ihr gesonderter Statuszugang hängt nicht vom späteren Zustand des Editors ab. Bestehende lokale Änderungen werden beim Öffnen nicht still überschrieben.

## Gezielte Nachprüfung

Die frühere R1-Prüfung führte zu vier Korrekturen an Wiederaufnahme nach verlorener Reservierungsantwort, Zugriff auf bestehende offene Aufträge, frischem Nachweis des aktuellen Dateikopfs und Umbenennen/Verschieben ohne neue lokale Dokumentidentität. Die nachfolgenden R2–R4-Prüfungen behandelten insbesondere:

- **Dateiinhalte:** TXT/CSV strikt als UTF-8 mit den bestehenden Servergrenzen für Steuerzeichen; keine stille Umkodierung. Tatsächlich lesbare JPEG/PNG mit höchstens40Millionen Pixeln, abgeschnittene Dateien abweisen. Ein ungeeignetes Original wird vor Reservierung erklärt.
- **Löschen zwischen Quellenlesung und Vormerken:** Dispo-/Continuity-Stores prüfen aktuelle Quelle, Revision, Löschsperren und Berechtigung erneut im selben synchronen, gesperrten Schritt wie das dauerhafte Vormerken des Auftrags. Offene Übertragungen bleiben für die bestehenden Löschwege sichtbar.
- **Aufwendige Arbeit im UI-Thread:** Beide tatsächlichen SaveScreen-Vorgaben verwenden den geprüften Worker. Formatprüfung, Prüfsummen und synchroner Journalvorgang laufen dort außerhalb des Main-Threads; das vorhandene Autorisierungsobjekt und seine Generation werden unverändert weitergegeben. Dispo-Vorvalidierung und striktes PDF-Lesen verwenden ebenfalls diesen Worker. Daraus folgt noch keine gemessene iPhone-Bedienlatenz.

Die Aussage „keine Dateisystemsperre über `await`“ gilt für den **neuen synchronen Stage-Schritt**, nicht pauschal für den bestehenden asynchronen `withActiveCallSheet`-Leser. Der [separate Wortlautnachtrag](native-source/20261202-teams-shared-drive/completion-doc-clarification.safe.json) ist erhalten; das Original-README wurde nicht nachträglich geändert.

Im engen, quellengebundenen R4-Prüfumfang bleiben keine weiteren blockierenden Quellbefunde. Das ist keine Gesamtfreigabe für Oberfläche, Produktivbetrieb oder Gerät. Der [ursprüngliche R4-Bericht](native-source/20261202-teams-shared-drive/server-review-r4/review.md) bleibt zeitgebundene Historie: Der damals noch fehlende vollständige SDK-Abschluss ist inzwischen wie unten belegt, seine übrigen Prüfgrenzen bleiben bestehen.

## Bau und Tests

| Nachweis | Ergebnis | Aussagegrenze |
|---|---|---|
| Mac-Corelauf |34 Fälle,0 Fehler;22 Eingaben, davon17 ganze Produktdateien | Tatsächliche Format-, Journal- und Sperrtests; keine Oberfläche |
| Mac-Wirelauf |69 Prüfungen,0 Fehler;23 Eingaben, davon21 ganze Produktdateien | Synthetische Antworten/Autorisierung; tatsächliche Worker-Konstante geprüft, kein Netzwerk und keine SwiftUI-Instanz |
| Mac-Quellenlauf |10 Fälle,0 Fehler;34 Eingaben, davon30 ganze Produktdateien | Ganze kanonische Stores/Journal; synthetische Autorisierungs-/Schreibgrenze |
| Vollständiger iPhone-SDK-Bau R5 |Exit0,269,42s;489 Eingaben laut Bauprotokoll unverändert | Unsignierter vollständiger Build; keine Installation oder Bedienabnahme |

Die Tests überschneiden sich und werden nicht zu unabhängigen Produktfunktionen addiert. Der Quellenlauf verwendet für Continuity die tatsächliche permanente Löschung synthetischer Fotos samt Gegenrichtung; für Dispo den exakten dauerhaften Dokumentmarker, **nicht** die gesamte Dispo-Löschengine. Diese Unterschiede sind im ursprünglichen R4-Bericht ausgeführt. Die einmalige Angabe35 im älteren R4-README ist ein Zählfehler; Ausführungsmanifest und Compilerbefehl enthalten34 Quellenlauf-Eingaben.

Der vollständige R5-Bau lief auf dem Mac am2.Dezember von **19:54:30 bis19:58:59Europe/Berlin**. SDK-Manifest: `59757728be2bd44063c0fffd96c05e33a37f84fafffd9ca5540384028eb03bae`; Baulog: `6abf78f3b60bd85e1312aa118f68251b774d6c2312a61c1a566ebb24f5807b21`. Eingabemap, erfolgreicher Abschluss und Loghash passen exakt zusammen; keine nachträgliche Quelländerung in diesem Abschluss.

18 neue Texte sind in17 Katalogen und den vorhandenen9+9 nativen Ressourcenkopien gebunden, die bisherigen Werte bleiben erhalten. Das ist keine vollständige Sprach-, Layout- oder Tastaturabnahme in17 Sprachen. Der gesonderte Catalyst-R4-Komponentenbau und die früheren begrenzten R3-Bedienbeobachtungen ersetzen keine R4-Bedienprüfung: Der Fensterzugriff scheiterte laut Mac mit `cgWindowNotFound`.

## Unabhängiger Serverabgleich und Archiv

Alle **25 Originalnutzdateien plus Manifest** des Abschlusses sind nach Größe und Hash verifiziert und bytegleich [archiviert](native-source/20261202-teams-shared-drive/completion-r1/manifest.safe.json). Paketmanifest: `d1c3467952483fe61e103dd849100d576a4a61b4c1223d8723a63af073ff0dbd`. Zusätzlich sind die168 ursprünglichen R4-Nutzdateien erneut gegen ihr Manifest geprüft.

Native21-Basis481 → R4/R5-Ziel489: **59 vollständige Dateideltas**, davon8 neu und51 geändert,430 gleiche Map-Einträge,0 entfernt. Der Server hat den Gesamtpatch an den59 gelieferten ganzen Zieldateien im Speicher rückwärts rekonstruiert, jede vorhandene alte Datei gegen ihren Basishash geprüft und den gesamten Patch anschließend unabhängig bytegleich neu erzeugt. Patchhash: `a190bec7647813581cb2febf16a10097428d06e7a38af08f716fe4d6dac297b6`. Das ist keine physische Rekonstruktion aller489 Dateien auf dem Server.

Die drei quellreinen Testarchive wurden ausschließlich lesend im Speicher geöffnet. Alle22/23/34 tatsächlichen Eingaben und alle enthaltenen Ausführungs-/Laufprotokolle stimmen mit dem bereits geprüften R4-Paket überein; die17/21/30 ganzen Produktkopien zusätzlich mit der finalen SDK-Map. Die Swift-Tests und der Apple-Bau liefen auf dem Mac, nicht auf diesem Linux-Server.

Der [Serverbeleg](native-source/20261202-teams-shared-drive/server-package-readback.safe.json) und sein [Prüfer](native-source/20261202-teams-shared-drive/verify.py) dokumentieren diesen Abgleich. [Archivmanifest](native-source/20261202-teams-shared-drive/archive-manifest.safe.json) und ursprüngliche Reviews bleiben erhalten. Alle2119 Produkteingaben des zuletzt vollständig gebauten Serverkandidaten sind weiterhin hashgleich; nur Dokumentation wurde ergänzt.

Archivhashes und lokale Dokumentlinks sind nach dem Kopieren geprüft; die eigenen geänderten Markdown-Dateien bestehen `git diff --check`. Der Gesamtcheck meldet42 Whitespace-Stellen ausschließlich im unveränderten Originalpatch und Original-Baulog. Diese beiden Originale wurden zur Wahrung ihrer Belegbindung nicht umgeschrieben. Für diesen reinen Dokumentationsnachtrag wurde kein weiterer Produktbau oder Gerätetest ausgeführt.

## Offene Abnahme

Vor tatsächlicher Freischaltung bleiben die Servermigrationen, Account-/Purge-Abhängigkeiten und gesonderten Flags nach dem bestehenden Vertrag zu prüfen und freizugeben. Offene Funktionsprüfungen: aktuelle Save/Open-Oberfläche, echtes angemeldetes Team mit Speichern/Wiederöffnen, Konto-/Sitzungswechsel, Unterbrechung, entfernte Mitgliedschaft, fremde Revision, echte positive RoomPlan-Projektion sowie Bild-/PDF-Prüfung vor Persistenz und Bedienung auf dem iPhone. Kein echter Upload, Kontoeingriff oder kostenpflichtiger Anbieteraufruf wurde dafür ausgeführt.

Der [Projektanlagefehler aus Native19 und seine Korrektur in20/21](app-project-create-recovery-20261201.md) bleiben ein getrennter Vorgang. Installation21 und laufender Prozess sind belegt; Projektanlage, Speichern und Wiederöffnen auf dem Gerät sind weiterhin offen. Ein älteres Bildschirmfoto um13:55 ist kein Nachweis einer neuen Regression nach21.
