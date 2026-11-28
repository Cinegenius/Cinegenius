# Native10 · Teams-Einstieg und offene Wiederaufnahme

Stand: 28. November 2026. Installiert ist **CineGenius 1.0(10)**, zuvor 1.0(9). Die zwei beobachteten Teams-Einstiege sind eng geprüft. **Home → Wiederaufnahme bleibt fehlerhaft und offen; keine Gesamtabnahme der App oder Teams.**

## Umfang und Installation

Der Teamreader zeigt beim Laden „Teams“ beziehungsweise den vorhandenen Dateibereichstitel. Eingebetteter Reader und lokaler Archivknopf teilen den durchgehenden Apphintergrund; eigenständige Reader behalten ihren eigenen Hintergrund. Der Browser bleibt bis zur bestätigten Bereitschaft vor Darstellung, Eingabe und Accessibility geschützt. Konto-, Quell-, Origin-, Sitzungs-, Lease- und Speicherprüfungen bleiben erhalten. Die verwendeten nativen Texte sind in den neun tatsächlich unterstützten nativen Sprachen vorhanden; daraus folgt keine native Abnahme in 17 Sprachen.

Der vollständige signierte Build und die unabhängige aktuelle Artefaktprüfung sind abgeschlossen: 443 gebundene Quelleingaben, 117 Bundle-Einträge mit 87 Dateien und 30 Verzeichnissen, alle 45 öffentlichen Ressourcen quellengleich. Das ist eine aktuelle Artefaktprüfung mit separat gebundener Quellprüfung, keine neu behauptete historische Gesamtkomposition.

Root hat dasselbe bekannte, entsperrte iPhone per Kabel von 1.0(9) auf 1.0(10) aktualisiert. Frisch gesichert und erneut gehasht: **209 Dateien aus sieben persistenten Ordnern**. Vor Erststart geprüft: **192 Dateien aus Documents/Application Support, 0 Unterschiede; 13/13 gespeicherte Grundrissarchive bytegleich erhalten**. Kein Reset oder Deinstallieren. Dies ist kein vollständiges Geräte- oder Schlüsselbundbackup.

## Tatsächliche Gerätebeobachtungen

Die folgenden Sichtprüfungen stammen von Root per CUA am physischen iPhone. Zeiten sind UTC; Angaben ohne Sekunden haben nur Minutengenauigkeit.

| Ablauf | Ergebnis und Grenze |
| --- | --- |
| Erster Startbefehl 18:29:21; Work → Teams | Ladebezeichnung „Teams“, danach reale Teamübersicht; keine schwarze Hintergrundkante. Dieser Einstieg bestanden. |
| Teams → Zurück → Work → Teams | Erneut reale Übersicht nach korrektem Ladezustand; keine schwarze Kante. Dieser zweite Einstieg bestanden. |
| Echter Home, dann Resume um 18:31:03 ohne `terminateExisting` | Mehr als 60 Sekunden Fortschrittszustand, kein Zurückknopf und keine sichtbare Timeout-Fehleransicht. Wiederaufnahme offen. |
| Echter Tap auf das CineGenius-Symbol um 18:33 | Fortschrittsproblem reproduziert; kein Beleg für eine erfolgreiche Wiederaufnahme. |
| Kalter Neustart um 18:35:14; Sichtprüfung um 18:36 | Normaler, bedienbarer Work-Start mit vier Kacheln, Kopf und Dock wieder sichtbar. Ausschließlich Wiederherstellung per Kaltstart bestätigt. |
| Kontrollfall 18:39–18:41: Nach Kaltstart im Work-Start → echter Home → CineGenius-Symboltap → Work-Start → frischer Teams-Einstieg → Zurück | Work-Start bedienbar; korrekte Teams-Ladebezeichnung, danach reale Liste und Rückkehr zum normalen Work-Start ohne schwarze Kante. **Kein Resume eines zuvor geladenen Teamreaders**; der bestehende Reader-Resume-Fehler bleibt offen. |

**Ein erfolgreicher Kaltstart ist kein erfolgreicher Resume.** Die Ursache des Wiederaufnahmefehlers und dessen Behebung sind noch nicht am laufenden Gerät nachgewiesen. Keine einzelne Darstellungsänderung als bewiesene Ursache ausgeben und keine Konto-/Leaseprüfung zur Umgehung lockern. Der reproduzierte Funktionsfehler hat vor neuen Erweiterungen Vorrang; akute Datenschutz- und Datenverlustprobleme behalten ihre höhere Priorität.

## Gebundene lokale Belege

Die Dateien liegen im separaten Mac-App-Arbeitsauftrag unter `work/team-reader-seam-20261128`, nicht im Quellbestand dieses Webrepositorys. Originalbelege, eingefrorene Native9-/Native10-Quellen und UNBOUND-Historie bleiben unverändert. Der Recovery-Nachtrag ergänzt den ursprünglichen Relaunchbeleg, statt ihn umzuschreiben.

| Beleg | SHA-256 |
| --- | --- |
| `team-source-preparation.safe.json` | `dc31d24ffa478b2a22fe84343d23c4d6e3612c53c3fa51bbe42bc070d6c7d2d8` |
| `archive-10.safe.json` | `aab18dbd41a16beef06081ad98189a386f17d34af365de70cad13ab991c2a02c` |
| `artifact-review/receipt.safe.json` | `441536f301f00d985fd4da74c33833b0e7f2c84c786f1c20c31861776f89bf2b` |
| `device-update/app10-full-bundle-pin.safe.json` | `6a898b266bdb623308cad7ea73f48a96f46acb1eb178e85d7c1b4f3b99881570` |
| `device-update/iphone-install-10.safe.json` | `917104457c9ea26fb590a912b5936ee66209b4580793a43dda02b94dbba8e7cd` |
| `completion.safe.json` | `cc9c4d6f43800ca8ad263894bd6f28183cbfdf2f6810a6733a1d81c8c7726800` |
| `recovery-visual-addendum.safe.json` | `e021c4a5a50ddacd666495ed23e0f78e611cc4f4856828179ed02f0574484ac6` |
| `work-home-control.safe.json` | `a821ab72f45a27beed10a9d65b777c8ff4fd47fb7ee83f2a44352379e5e6637f` |

## Getrennt offen

- Den Home-/Vordergrundfehler mit unverändertem Konto-, Quell- und Leasebezug eingrenzen, begrenzt korrigieren und erneut physisch prüfen. Fortschritt darf nicht unbegrenzt ohne erreichbaren Wiederherstellungsweg stehen bleiben.
- Die **neue Analyseoptimierung bleibt Kandidat**, ohne neue Veröffentlichung oder bestätigten Geschwindigkeits-/Qualitätserfolg aus diesem Build. Frühere veröffentlichte d5-Analysedateien und deren offener Tageskopf-Befund werden damit weder zurückgenommen noch als repariert ausgegeben.
- Keine zusätzliche Aktivierung von gemeinsamer Teamdateiablage, dauerhafter Work-Löschung oder Mailautomatik. Keine pauschale Freigabe anderer Team-, Datei-, Nachrichten-, Konto- oder Analyseabläufe aus den beiden bestandenen Einstiegen ableiten.

Der separat veröffentlichte und physisch geprüfte [Teamformular-/Tastaturfix](app-team-form-keyboard-20261128.md) bleibt erhalten. Dieser Bericht ersetzt ältere Angaben zum installierten nativen Stand, nicht deren damalige Prüfbelege.
