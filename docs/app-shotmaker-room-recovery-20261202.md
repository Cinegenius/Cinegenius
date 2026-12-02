# Shotmaker-Raumauswahl und kompakte Dispo · Native21-Quellprüfung

Stand: 2. Dezember 2026. Installiert und gestartet bleibt **Native1.0(20)**. Der Mac hat einen vollständigen signierten21-Bau und eine getrennte Prüfung des Pakets gemeldet. APP-Server hat den unten gebundenen Quellstand unabhängig geprüft. Das ist keine Installation, vollständige Bedienungsabnahme oder Veröffentlichung. Die Projektanlagekorrektur in20 ist [separat dokumentiert](app-project-create-recovery-20261201.md).

## Anlass und Änderung

Markus meldete nach dem20-Update, dass die Raumauswahl im Shotmaker nicht reagiert. Im synthetischen Test mit dem tatsächlichen UIKit-Einstieg beobachtete der Mac eine aktive Anwendung und ein aktives Fenster, während die SwiftUI-Umgebung weiterhin `background` lieferte. Eine frühere Prüfung unter einem SwiftUI-`WindowGroup` bildete diesen Einstieg nicht ab.

Der verworfene erste Entwurf versuchte, den Zustand über einen zusätzlichen Beobachter und die Umgebung weiterzugeben. APP-Server wies auf verzögerte Fensterzustände und eine globale Eingabesperre während des automatischen Speicherns hin. Der Mac beobachtete außerdem, dass der Kinddialog weiter den falschen Zustand erhielt. Dieser R1-Entwurf bleibt als Historie erhalten und ist kein Teil des aktuellen Kandidaten.

R2 verwendet die bereits vorhandene aktuelle Sichtbarkeitsprüfung des eigenen Work-Fensters. Sie kontrolliert Anwendung, Fenster, Vordergrundszene und Präsentationsidentität direkt. Ein vorhandener, aber unsichtbarer Kontext wird geschlossen behandelt; nur ein tatsächlich fehlender Kontext verwendet weiterhin den bisherigen SwiftUI-Wert. Fünf Verbraucher in drei Shotmaker-Dateien sind angepasst. Konto-, Projekt-, Speicher- und Versionsprüfungen bleiben davon getrennt. Unterbrechungen pausieren anstehende Eingaben beziehungsweise Export-/Teamvorgänge; Wiederaufnahme benötigt den exakt passenden sichtbaren Kontext.

Die globale Eingabesperre und Ladeanzeige betreffen nur ausdrückliche Arbeitsaktionen. Das automatische Speichern sperrt nicht mehr durch den verworfenen R1-Ansatz die gesamte Zeichenfläche oder das Textfeld. Die bestehenden Speicher- und Konfliktmethoden sind gegenüber20 bytegleich.

Die vierte Funktionsdatei vereinfacht die lokale Dispo-Prüfung: eigenen Eintrag wählen, erkannte Zeiten und Orte lesen, ausdrücklich nach Heute übernehmen. Optionale Bearbeitung bleibt erreichbar; Kontakte und Hinweise sind aufklappbar. Originalbelege, manuelle Kennzeichnung und die bewusste Wahl von Datum, Person und gegebenenfalls Unit bleiben erhalten. Die Gerätezeitzone wird ausschließlich durch einen beschrifteten Knopf übernommen und als manuelle Änderung markiert. Parser, Datenformat und Sprachkataloge ändern sich nicht.

## Unabhängige Serverprüfung

Das [R2-Originalpaket](native-source/20261202-shotmaker-room-recovery/final-source-review-r2/manifest.safe.json) enthält17 Nutzdateien und das Manifest `90d1f49d5fb7e150ad62b9e28c0b11ca64cf3a2c54bb3b867a2d65c63e9b5737`. Größe und SHA256 jeder Datei sind unabhängig geprüft. Vier alte Funktionsdateien und vier vollständige unveränderte Dateien der Host-/Kontext-/Speicherkette passen zur vertrauenswürdigen20-Quellmap `2ea32a923ae2f5af6f4779e15a52649921380d41fe317fced875cee07330d753`.

Die vier neuen Funktionsdateien passen zur21-Quellmap `df190a15654eef7a0e269c08efce27bf95e6de7bb56415d4bda46b3ceb9c0597`. Beide Maps enthalten481 identische Pfade:475 gleiche Eingaben, vier Funktionsänderungen und zwei als Versionsdateien ausgewiesene Änderungen. Die beiden Versionsdateien selbst sind nicht Bestandteil dieses Quellpakets; ihre reine Versionsanpassung gehört zur separaten Paketprüfung auf dem Mac.

Der vollständige Vier-Dateien-Patch wurde aus den Originalen unabhängig bytegleich rekonstruiert: `cd73d16797893e1bf9e4283acc905b4c88d0bf410886139813c67ebc4bf9ab75`. Zusätzlich wurden die unveränderten Validierungs-, Auswahl-/Bestätigungs-, Herkunfts- und Speicherbereiche direkt zwischen20 und21 verglichen.

Das [gesonderte Schutzkettenpaket](native-source/20261202-shotmaker-room-recovery/r2-unchanged-protection-addon/manifest.safe.json), Manifest `3fbc94d6ae165cac3555af5b44846086b0e0c7b57e16ce7b3bcf2caf44044d1e`, enthält zwei weitere ganze Originaldateien. Beide sind an20 und21 gebunden. Der vollständige Dispo-Controller prüft beim Bestätigen weiterhin aktuelle Speicherung/Konto, Originaldatei, Revisionen, Analysebindung, validierte Auswahl und konkurrierende Änderungen. Erst danach aktualisiert er die Heute-Ansicht. Die unveränderte Schutzkomponente verdeckt gesperrte Inhalte einschließlich Accessibility, blockiert Bedienung und verlangt beim passenden Wiederaufnahmeereignis den aktuellen Kontonachweis.

**Keine weiteren blockierenden Befunde am engen R2-Quellpatch.** Der [abschließende Serverbeleg](native-source/20261202-shotmaker-room-recovery/app-source-review-r2-final.safe.json) trennt diese Aussage von den noch offenen Bedienungs- und Geräteprüfungen. Alle25 archivierten Belegdateien sind bytegleich zu ihren Serveroriginalen;2101 bestehende Eingaben außerhalb der Dokumentation sind unverändert. Keine produktiven Swift- oder Webquellen wurden durch diese Dokumentationsarbeit geändert.

## Bedienung und verbleibende Grenzen

Der Mac berichtet eine tatsächlich bediente synthetische UIKit-Komponente: neue Shotliste, vorhandenen Raum wählen, ersten Shot öffnen, Kamera A platzieren, Beschreibung über das automatische Speicherintervall hinweg weiterschreiben und Kamera B im selben Shot gesondert platzieren. Das sind Beispieldaten mit ausdrücklich synthetischer Konto-/Zugangsgrenze und tatsächlichen Komponenten; APP-Server hat diesen Ablauf nicht erneut ausgeführt. Der eingefrorene [UI-Zwischenstand](native-source/20261202-shotmaker-room-recovery/final-source-review-r2/ui-checkpoint.safe.json) bleibt unverändert.

Danach scheiterte der Steuerzugriff auf das Testfenster. Erneutes Öffnen und Ziehen während des Speicherns sind daher nicht abgenommen. Nach dem Quellenabschluss meldete der Mac auch den erfolgreichen gesonderten Dispo-Komponentenbau mit313 gebundenen Eingaben und127 vollständigen21-Produktquellen. Der Bedienzugriff scheiterte jedoch erneut mit `cgWindowNotFound`; ein alternativer Einstieg war mehrdeutig. Die kompakte Dispo-Oberfläche wurde deshalb weiterhin nicht bedient. Das ist die Meldung des Mac-Owners, noch kein serverseitiger Abgleich dieses Komponentenpakets. Ein vollständiger SDK-Bau ersetzt die Bedienungsprüfung nicht.

Die gemeldete signierte21-Binärdatei lautet `7049f13b8cb56511de6b63c557d2c14aceaa1121a38916f9a83bfba18ed88946`; der gesonderte Mac-Paketprüfbeleg lautet `8b777494126ea1a003e532b2d569463cd375c79ad3119c7efc6fd26de9474e49`. Diese beiden Angaben sind hier Meldungen des Mac-Owners, noch kein serverseitiger Abgleich des signierten Pakets. Der angepasste Prüfer wurde separat vom Mac-Owner ausgeführt; er ist kein zweiter unabhängiger Agent.

Offen bleiben echte iPhone-Bedienung, die genannten GUI-Fälle und gesonderte aktuelle Work-/Einrichtungs-Navigationsbefunde. Keine neue Installation, Geräteabfrage, Nachricht an Nutzer, Providerabfrage, Datenbankänderung, Aktivierung oder Web-/TestFlight-/Store-Veröffentlichung aus dieser Prüfung. Die ältere Gerätebereitschaft für20 wird nicht als Auftrag für21 verwendet.

Originalbelege: `/srv/cinegenius/handoffs/20261202-shotmaker-room-fix/`. Native Produktarbeit und Gerätebedienung bleiben beim Mac-App-Auftrag.
