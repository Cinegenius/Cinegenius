# Nächstes iPhone-Update · Vorbereitung am 1. Dezember 2026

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
