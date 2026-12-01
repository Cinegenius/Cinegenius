# iPhone-Update 1.0(19) · installiert, Projektanlagefehler offen

## Installation und anschließend gemeldeter Fehler

Nach Markus' direktem „kannst insterlieren“, „handy ist dran“ und der frischen Bestätigung „Ja, entsperrt auf Home und alles gespeichert“ hat der Mac allein das unveränderte vorbereitete1.0(19)-Paket installiert. Die neuen Aussagen sind separat dokumentiert; die frühere18-Home-Bestätigung und der damalige Sicherungsverzicht wurden nicht wiederverwendet. Die Vorbereitungssperre wurde nachvollziehbar durch den neuen Auftrag ersetzt, ihr ursprünglicher Beleg blieb erhalten.

Das Update auf dem bekannten per USB verbundenen iPhone15Pro endete am1. Dezember um **13:53:59 Uhr Europe/Berlin**. Frische Sicherung aller sieben Ordner und anschließender Vergleich: **269 Dateien,0 Unterschiede,14 Grundrissarchive erhalten**. Keine Deinstallation oder Rücksetzung. Die Startprüfung um13:54:26–27 fand die exakt installierte App bereits laufend (PID22065); kein zweiter Startaufruf und keine Gerätebedienung. Wichtig: Der Vergleich geschah vor der Startprüfung des Agenten. Ein tatsächlicher physischer Erststart wurde nicht beobachtet, und die Sicherung ist kein atomarer Geräteschnappschuss. Die sicheren Mac-Metadaten belegen den Vergleichszeitpunkt; private Sicherungsbytes bleiben auf dem Mac.

**Keine Funktionsabnahme:** Markus meldet anschließend mit Screenshot13:55 „man kann kein projekt anlegen“. Work→Projekt auswählen zeigt eine leere Liste, „Das Projekt konnte nicht gespeichert werden. Bitte erneut versuchen.“ und einen ausgegrauten „Neues Projekt“-Knopf. Der native Owner untersucht den Registry-/Anlage-/Ladewiederholungsweg auf einer exakten19-Kopie. Der vorherige synthetische `registry-save/fence.unsafePath`-Fehler ist eine relevante Hypothese, keine bereits bewiesene gleiche Ursache. Konto-/Pfad-/Versions-/Löschwächter bleiben erhalten; keine Leerzustände aus Lesefehlern als erfolgreicher Leerbestand behandeln und keine Daten löschen oder automatisch übernehmen. Neue Fehlerkorrekturen benötigen einen eigenen geprüften Kandidaten. Installations- und Sicherungserfolg werden nicht als Nachweis funktionierender Projektanlage verwendet.

Elf unveränderte [Mac-Nachtragsdateien](native-source/20261201-iphone-update-preparation/installation19/manifest.safe.json) sind gesichert, zusätzlich die direkte menschliche Erklärung und ein [eigener Server-Lesebeleg](native-source/20261201-iphone-update-preparation/installation19/server-readback.safe.json). Paketmanifest `c530425d567b23086956db3e9b1a29f766d4452ea0d04ecce7c06e8ab3e2ab9e`, Abschlussbeleg `d4536dcfdbca0639616c49d00e4cc9c79da1ac3644825383c3403fc75bdd7482`. Alle Hashes/Längen und Bezüge zum unveränderten36er-Vorbereitungspaket, frischer Signaturprüfung, Auftrag, Sicherung, Vergleich und Prozessnachweis sind serverseitig geprüft. Keine Geräte- oder Signaturprüfung auf dem Server wiederholt.2101 Serverprodukteingaben unverändert, kein Web-/DB-/Flag-/Store-/TestFlight-Release.

Originale: `/srv/cinegenius/handoffs/20261201-iphone-update-preparation/mac-native19-installation/`. Eigener Nachweis daneben `server-native19-install-readback.safe.json`. Frühere Vorbereitungsangaben unten sind zeitgebundene Historie.

## Tatsächlicher Abschluss am 1. Dezember 2026

**Version1.0(19) liegt als signierter nativer Testkandidat bereit, ist aber noch nicht installiert.** Enthalten sind der vereinfachte Mehrkamera-Shotmaker und die lokale Dispo. Der Status lautet `SIGNED_NATIVE19_TEST_CANDIDATE_READY_GUI_ACCEPTANCE_OPEN_NOT_INSTALLED`; daraus folgt keine vollständige Bedienungsabnahme. Die ausschließlich lesende Geräteinventur um13:05:50 Uhr Europe/Berlin bestätigte weiterhin die installierte1.0(18). TestFlight bleibt17; kein Upload oder Serverrelease.

Der vollständige optimierte Entwicklungsarchivbau lief von **13:06:27 bis13:11:56 Uhr Europe/Berlin** mit Exit0. Alle481 Baueingaben blieben unverändert. Die eingefrorene Kopie unterscheidet sich vom bestandenen Dispo-SDKr2 nur durch die Buildnummer18→19 in `TestFlight.xcconfig` und `testflight-metadata.json`;479 Dateien sind bytegleich. Die ursprünglichen Native18-/Shotmaker-r4-/Dispo-r2-Bäume sind laut separatem Mac-Nachvergleich erhalten. Das TestFlight-Schema wird als Entwicklungsarchiv gebaut und bedeutet keinen TestFlight-Upload.

Das konkrete App-Artefakt liegt ausschließlich auf dem Mac unter `/Users/markusmueller/Library/Developer/CineGeniusDeviceHub/20261201-native19-preparation/signed-archive-19/CineGenius-19.xcarchive/Products/Applications/App.app`. Es ist für ARM64/iPhoneOS gebaut.91 Bundledateien,45 öffentliche Ressourcen und neun native Sprachkataloge sind gebunden. Quellen, Bundle, strenge Signaturprüfung, exakt drei Entwicklungsberechtigungen, Profilgültigkeit bis24.11.2027, bekanntes iPhone15Pro und Zugehörigkeit des tatsächlich extrahierten Signierzertifikats zum Profil sind Mac-seitig geprüft.

Der unabhängige Prüfercode stammt von einem anderen Agenten und wurde vom Mac-Buildowner ausgeführt. Sein erster Archivprüflauf scheiterte an der Syntax der Zertifikatextraktion; Originalprüfer und Fehlbeleg sind erhalten. R2 ändert exakt ein Argument und besteht die unveränderten übrigen Prüfungen. Kein Produktumbau oder neuer Archivbau für diese Prüfskriptkorrektur. Serverseitig wurde auch dieses einzige Byte-Delta zwischen den beiden Prüferfassungen nachgerechnet; die eigentliche Signaturprüfung wurde hier nicht erneut ausgeführt.

| Beleg | SHA256 |
| --- | --- |
| [Unverändertes Paketmanifest](native-source/20261201-iphone-update-preparation/native19/manifest.safe.json) | `5ace7ef49c035a0c358884aaef7bcf934f3b28fb47ee8b919f883b7312b3378a` |
| [Bereitschaft](native-source/20261201-iphone-update-preparation/native19/readiness.safe.json) | `c8b39e5caa241f0ac84f07bae916ffc428248de86dd790ddf797ec25ca677638` |
| [481 native Quellen](native-source/20261201-iphone-update-preparation/native19/source-manifest.safe.json) | `9e9e8e46775d5c298294622b54dcaaff2a664c4245b7eda4d3f2fea17b84c497` |
| [Unabhängige Archivprüfung](native-source/20261201-iphone-update-preparation/native19/independent-review/archive-receipt.safe.json) | `d0ec7c89adf4a7aafc18485a8816f8e988407e34367086749a1cfd13826225a0` |
| App-Binärdatei, nur auf dem Mac | `b2ce866e7ab42522cfd8ba7670ad111958f0f8af816c70963b6ffaddb4507aa4` |

Das Originalpaket umfasst35 Nutzdateien plus Manifest, also **36 unveränderte Dateien**, ergänzt um einen [eigenen Server-Lesebeleg](native-source/20261201-iphone-update-preparation/native19/server-readback.safe.json). Alle Hashes/Längen, kopierten Bytes,32 Bereitschaftsreferenzen,481 Basis-/Zielbindungen, die beiden Versionsänderungen sowie Archiv-/Bundle-/Profil-/Prüfer-/Installer-/Launcher-Verweise passen. Drei Vorgängermanifeste stimmen mit den bereits gesicherten Originalen überein. Die tatsächlichen Mac-Quellen, Binärdatei, Profile, Zertifikate und Nutzerdaten wurden nicht auf den Server übertragen; Aussagen über deren reale Prüfung stammen aus den getrennten Mac-Belegen. Alle2101 Produktbaueingaben des gemeinsamen Serverkandidaten bleiben unverändert.

**Weiter offen:** Dispo-GUI wegen `cgWindowNotFound` sowie synthetischem `registry-save/fence.unsafePath` vor dem Originalimport. Der begrenzte Audit konnte die innere Ursache nicht beweisen; keine Produktwächter gelockert und kein vermuteter Fix eingebaut.27 Core-/14 Storefälle, SDK-Bau und signiertes Archiv ersetzen diese fehlende Bedienprüfung nicht. Die begrenzte Shotmaker-r3-Mac-Prüfung und der separat gesehene r4-Hinweis bleiben getrennt; echte iPhone-/Kamera-/Touchabnahme dieser neuen Fassung fehlt. Neun gebündelte Kataloge beweisen keine vollständige native17-Sprachen-Oberfläche.

Installer19 und gewöhnlicher Launcher19 sind vorbereitet, unabhängig im Quelltext geprüft und durch den Vorbereitungsmarker sowie die fehlende aktuelle Gerätebestätigung gesperrt. Kein Installer/Launcher ausgeführt, keine App geschlossen, keine neue Sicherung, Installation, Deinstallation oder Rücksetzung. Der vorbereitete Standardablauf sichert frisch sieben Ordner, aktualisiert die vorhandene App und vergleicht vor Erststart alle sieben Ordner sowie Grundrissarchive. Noch kein Datenerhaltsnachweis eines zukünftigen Updates. Die damalige Home-Bestätigung und der Sicherungsverzicht für18 wurden nicht für19 wiederverwendet. Der aktuelle Auftrag ist mit der Vorbereitung erfüllt; eine tatsächliche Übertragung bleibt ein eigener nächster Schritt.

Externe Originale und eigene Verifikation: `/srv/cinegenius/handoffs/20261201-iphone-update-preparation/mac-native19/`, daneben `verify-native19-server.py` und `server-native19-readback.safe.json`. Die separate Smart-/Server-Veröffentlichungsgrenze bleibt unverändert.

## Historischer Vorbereitungsbeginn

Die folgenden Angaben dokumentieren den früheren Auftrag und die damals noch ausstehenden Belege. Der aktuelle Abschluss steht oben; Originalstatus und frühere Nachrichten werden nicht nachträglich umetikettiert.

Markus beauftragt direkt im APP-Server-Chat: „dann bereite alles vor“ und „zum rüber laden“. Der Mac-Owner APP erhält den Auftrag, die neueste kompatible native Fassung bis zum geprüften signierten Installationspaket vorzubereiten. Dieser Vorbereitungsauftrag startet keine weitere Installation und veröffentlicht weder Website noch TestFlight. Die frühere Home-Bestätigung beschreibt den damaligen Installationszeitpunkt und wird nicht als aktuelle Gerätesituation ausgegeben.

## Umfang

Vorgesehen sind der vereinfachte Shotmaker mit mehreren unabhängigen Kameras pro gemeinsamem Shot und die lokale Dispo mit manueller Prüfung und bewusster Heute-Übernahme. Grundlage ist die dokumentierte Kette Native18 → Shotmaker-SDKr4 → Dispo-SDKr2. Bestehende Floor-, Sonnen-, Kamera- und sonstige native Funktionen bleiben erhalten. Mac bleibt einziger nativer Build- und Installationsowner.

| Bestandteil | Gebundener Nachweis | Stand bei Vorbereitungsbeginn |
| --- | --- | --- |
| Bereits installiertes iPhone | [Native1.0(18)](app-native18-local-preparation-20261201.md) | Installation und laufender Prozess bestätigt; kein Nachweis der späteren neuen Funktionen |
| Vereinfachter Mehrkamera-Shotmaker | [Shotmaker-Abschluss](app-shotmaker-simple-20261201.md) | SDKr4 und begrenzte synthetische Catalyst-Prüfungen vorhanden; genaue r3-/r4-Grenzen erhalten |
| Lokale Dispo | [Unverändertes Quellen-/SDK-Paket](app-native-dispo-local-20261201.md) | 27 Core-/14 Storefälle und unsignierter SDKr2-Bau belegt; tatsächliche GUI-Abnahme offen |
| Nächstes signiertes Paket | Separater Mac-Bereitschaftsbeleg erforderlich | Noch nicht übergeben; keine neue Buildnummer oder Installierbarkeit behauptet |

## Vorbereitung und Übernahme

1. Mac friert die kompatiblen Originalquellen ein und prüft den aktuellen Versionsbestand. Eine neue eindeutige Buildnummer sowie deren enges Delta werden getrennt vom ursprünglichen481-Dateien-Manifest gebunden; alte SDK-Artefakte bleiben unverändert.
2. Vollständiger signierter Entwicklungsbau und unabhängiger Abgleich von Quellmanifest, App-Dateien, App-Kennung, Version, Signatur und bestehendem Entwicklungsprofil. Archivpfad, Hashes, Prüfgrenzen und Ergebnis gehören in einen konkreten Bereitschaftsbeleg. Signiermaterial, Profilbytes und private Gerätedaten bleiben auf dem Mac.
3. Den vorhandenen Ablauf für ein Update der installierten App vorbereiten. Keine Deinstallation oder Zurücksetzung. Vor einer späteren tatsächlichen Übertragung gelten die dann aktuellen Geräte- und Nutzerangaben; frühere Erreichbarkeit und Sicherungsbelege nicht umdatieren. Markus' früherer Sicherungsverzicht für Workspace-Testsachen ist keine Löschfreigabe.
4. Erst tatsächlich erhaltene sichere Metadaten unverändert auf dem Server archivieren und gegen deren Manifest prüfen. Build, Signatur, Installation, laufender Prozess und sichtbare Gerätebedienung bleiben getrennte Nachweise.

Die Dispo-Prüfhülle wurde gebaut, aber das Mac-Bedienwerkzeug konnte ihr Fenster zuletzt nicht erfassen. Aus dem erfolgreichen Bau folgt keine echte GUI-Prüfung. Ein fertiges signiertes Paket kann diese offene Bedienprüfung dokumentieren; es darf sie nicht als bestanden ausweisen. Die spätere iPhone-Prüfung umfasst insbesondere Dispo bearbeiten/Heute übernehmen, Shotkameras setzen/wechseln/kopieren, Zurück/Wiederaufnahme, Tastatur und gespeicherte Pläne.

Der Mac-Owner hat den Vorbereitungsauftrag inzwischen ausdrücklich übernommen. Bei seiner Nachprüfung ist neben `cgWindowNotFound` auch ein fehlgeschlagener synthetischer Fixture-Start bei `registry-save/fence.unsafePath` benannt. Die Ursache wird getrennt geprüft; daraus folgt weder ein nachgewiesener Produktfehler noch eine erfolgreiche Bedienprüfung. Bestehende Produktwächter werden nicht gelockert. Laut Owner besteht keine vorgelagerte Serverabhängigkeit für den signierten lokalen Kandidaten; Buildnummer-, Archiv-, Signatur- und Profilprüfung laufen dort.

## Getrennte Serverkandidaten

Der KI-freie Smart-Resolver samt App-Web-Client (`b10e353ef97c81b295a26b6089f8207d5e686666`, Branch `codex/app-smart-classic-client-20261201`) und die gemeinsame Team-/Account-/Shots-/Performance-Integration (`66fa78cdd04ef9664f29359012326fa77ca74c23`) sind separate unveröffentlichte Kandidaten. Sie werden durch ein natives iPhone-Update nicht automatisch aktiviert. Deren Produktionsfreigaben, Migrationen, Betriebseinstellungen und echte Konto-/Geräteabnahmen bleiben eigenständig. Keine neueren Web-Sprachkataloge durch ältere native Gesamtkopien ersetzen.

Der Server hat die vorhandenen Quellpakete und Remote-Commits erneut zugeordnet. Die direkte Vorbereitung und sicheren Quellreferenzen sind unter `/srv/cinegenius/handoffs/20261201-iphone-update-preparation/server-preparation-request.safe.json` vermerkt. Dieser Bericht ist bis zum ergänzten signierten Mac-Beleg ein Vorbereitungsstand, keine Bereitschafts- oder Installationsbestätigung.
