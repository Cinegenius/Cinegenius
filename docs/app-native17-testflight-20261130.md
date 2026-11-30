# Native17: Installation und TestFlight · 30. November 2026

## Bestätigter Abschluss

Die Version **1.0 (17)** wurde im bestehenden Mac-App-Auftrag nach direktem
Installationsauftrag und frischer Bestätigung „gespeichert und auf Home“ über 16
installiert. Die Installation war um16:06 Uhr Europe/Berlin abgeschlossen. Die
frische Sicherung umfasste283 Dateien in7 Ordnern, davon266 in Documents/Application
Support; beim Installationsbeginn war sie2,655 Sekunden alt. Der Vor-Erststart-
Vergleich sowie eine getrennte Nachhashung der exportierten Dateien ergeben
0 Unterschiede.16 Grundrissarchive,24 Continuityoriginale,24 Vorschaubilder und2 Indizes
blieben erhalten. Keine Deinstallation oder Rücksetzung; kein atomarer
Geräteschnappschuss behauptet. Die Originaldaten und Sicherungen bleiben auf dem Mac.

Apple hat anschließend den Start mit Prozesskennung bestätigt. Der Mac-Abschluss
enthält ausdrücklich keine beobachtete physische Startansicht, Kameraaufnahme,
Tastatur- oder vollständige Navigationsabnahme. Das iPhone wurde dem Nutzer zur
weiteren Bedienung überlassen.

## Build und Umfang

Der signierte17-Archivbeleg enthält465 gebundene Eingaben, bestandenen SDK-Bau
und Signaturprüfung. Gegenüber dem zuvor geprüften neuen UI-Kandidaten wurden
ausschließlich die beiden Versionsdateien geändert. Gegenüber dem übertragenen
Native16-Quellmanifest haben dieselben465 Pfade genau5 abweichende Hashwerte:

- `WorkplaceContinuityCamera.swift`
- `WorkplaceContinuityProjects.swift`
- `WorkplaceContinuityViews.swift`
- `mobile/ios/TestFlight.xcconfig`
- `mobile/ios/testflight-metadata.json`

Die übrigen460 Manifestwerte sind unverändert, einschließlich der Sprachdateien. Es wurden keine nativen Dateien in
diesem Serverauftrag ersetzt. Die drei Swift-Änderungen vereinfachen die zuvor
freigegebene Continuity-Übersicht und die ausklappbaren Kameraangaben.

Der Mac-Auftrag meldet zusätzlich17 Coordinator-/Presence- und9 Recoveryfälle sowie
einen getrennten Catalyst-Rundgang mit Eingaben und synthetischen Testaufnahmen.
Drei Hardwarezugänge waren dort ersetzt. Diese Meldung ist kein echter iPhone-
Kameratest und hier kein erneuter UI-Test; der ursprünglich gemeldete menschliche
Startfehler ist dadurch nicht vollständig reproduziert oder pauschal behoben.

## Apple-Verteilung

Der geprüfte App-Store-Export besitzt laut Mac-Beleg die erwartete
Distribution-Signatur und Berechtigungen, unveränderte öffentliche Ressourcen
und17 iOS-Berechtigungssprachen. Das ist keine neue Gesamtabnahme aller nativen
UI-Übersetzungen. Der erste Uploadversuch scheiterte an Xcodes Kontozugriff. Nach
der tatsächlichen erneuten Anmeldung war der nächste normale Upload erfolgreich;
App und Symbole blieben dabei unverändert.

Der gesonderte TestFlight-Beleg vom16:27 Uhr Europe/Berlin dokumentiert die direkt
in Safari gelesene Gruppen- und Buildliste: **Im Test**,90 Tage und3 Einladungen für
die bestehende externe Gruppe. Alle3 Mitglieder bleiben erhalten. Testhinweise
sind gespeichert, automatische Testerbenachrichtigung ist beauftragt.

- Für Mathias wurde ausschließlich sein vorhandener Eintrag ausgewählt und
  „Erneut senden“ ohne angezeigten Fehler abgeschlossen. Empfang im Postfach und
  Annahme sind nicht beobachtet. Seine TestFlight-Adresse ist nicht seine
  bestätigte CineGenius-App-Anmeldung; Freigaben nicht anhand des Namens ableiten.
- Marietta hatte die Einladung bereits angenommen und Version 4 installiert.
  Version 17 steht über dieselbe bestehende Gruppe bereit. Ihre Installation
  von17 ist nicht bestätigt.

Keine zusätzlichen Administratorrechte oder öffentlicher Einladungslink.
Die separate [Genie-Serverfreigabe](app-genie-beta-access-20261130.md) ist bereits
veröffentlicht; echte Anmeldung und KI-Nutzung der beiden Tester bleiben offen.

## Nachweis auf dem Server

Die13 kleinen Belege samt Transfermanifest liegen unter
`/srv/cinegenius/handoffs/20261130-camera-sensor-implementation/mac-native17-installed/`.
Die separate Serverprüfung steht daneben als `server-native17-validation.safe.json`.
Alle13 Dateihashes,24 Querverweise, Versions-/Binärbindungen, Erhaltungszahlen und
der Vergleich der beiden Quellmanifeste sind geprüft. Historische Statuswerte
in Archiv-, Export- und Uploadbelegen behalten ihren jeweiligen Zeitpunkt;
`testflight-release17.safe.json` und `completion.safe.json` dokumentieren den Abschluss.

| Beleg | SHA-256 |
| --- | --- |
| Transfermanifest | `780a936b1542d6d58f0f460b25a20eda2b077b9626a18c9de2611358a422bd6e` |
| Installation 17 | `09873e2db7d3c5094de8188ac54d4f9dbfbbc1bedfd2b5fe7d352cea3f00c080` |
| TestFlight-Freigabe17 | `688ad0f7411768ec9e64bf91d5cf1b19751934ec28eebcca9f6e8aa4c4ada5be` |
| Abschluss | `cfd5388f268d95d2a6ffe83df40fb8a35c41f7d05e3de7ff6a03cebe1226322a` |

Dieser Servercheck prüft Integrität und Übereinstimmung der übertragenen Belege.
Er ist keine unabhängige erneute Apple-UI-, Geräte-, Originaldaten-, Signatur- oder
SDK-Prüfung. Fotos, private Archive und App-Binaries wurden nicht übertragen.
Keine weitere Installation, Veröffentlichung, Einladung oder Serveraktivierung
aus diesem Abschluss ableiten; native Aktionen bleiben beim bestehenden Mac-Owner.

## Späterer Einladungsnachtrag · 30. November 2026

Nach Markus’ Rückmeldung meldet der Mac-App-Auftrag eine zusätzliche TestFlight-
Einladung an Mathias’ bereits bestätigte GMX-Anmeldeadresse. Apple zeigte dort
„1 Tester wurde dieser Gruppe hinzugefügt“ und den Status „Eingeladen“.
Die Gruppe enthält damit laut dieser späteren Beobachtung **4 Testereinträge**
bei weiterhin 3 Builds. Zwei Einträge gehören zu Mathias’ unterschiedlichen
Adressen; daraus folgen weder vier verschiedene Personen noch ein neues
CineGenius-App-Konto. Der bisherige Geschäftseintrag und alle bisherigen
Mitglieder bleiben erhalten.

Markus bestätigt seinen eigenen E-Mail-Empfang. Mathias’ Empfang, Annahme und
Installation bleiben unbestätigt. Keine neue Geräteaktion, Administratorfreigabe
oder öffentlicher Einladungslink. Der historische Abschluss mit drei Einträgen
und seine 13 übertragenen Belege bleiben unverändert.

Quelle dieses Nachtrags ist der abgeschlossene Mac-App-Auftrag, Turn
`01a22d1d-0877-7ae0-aada-7d379835d0ff`, mit dem dort gespeicherten Folgebeleg
`work/native17-continuity-simple-20261130/mathias-gmx-invitation.safe.json`.
Der Folgebeleg ist noch nicht auf den Server übertragen oder hier gehasht;
dieser Nachtrag ist ausdrücklich keine zusätzliche unabhängige Apple-UI-
oder Zustellprüfung.
