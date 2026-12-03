# Gemeinsame App-Leisten – minimale Integration auf aktuellem Hauptstand

Stand3.Dezember2026. Vorbereiteter, unveröffentlichter Kandidat auf `codex/app-shared-shell-integration-20261203`, frisch geprüfte Basis `46d03e3d66ff374966584ce099104a3c29a1e91e` nach veröffentlichtem Länderadmin-Runtime `9ce5bb8e`. Menschliche Fortsetzung und Mac-APP-Abstimmung betreffen Vorbereitung und Prüfung; kein Produktionsdeploy, kein main-Schreiben und keine Geräteinstallation.

## Enger Umfang

Exakt zwei Produktdateien und zwei Tests aus dem bereits geprüften `6b9a9c6939e037b00ff7f3a6f3a3d6607ede1370`, bytegleich übernommen:

- `components/app/NativeAppBottomNav.tsx`: bestehendes Dock verwendet die ausdrücklich aktive gemeinsame native Hülle, markiert Work und bietet Bereichswünsche vor dem bisherigen Verlassensweg an.
- `lib/native-workspace-shared-shell.ts`: eng begrenzter Präsentationsvertrag mit fünf festen Bereichen; keine Berechtigung, kein Konto, keine URL oder Nutzdaten.
- `lib/native-workspace-shared-shell.test.mjs`: gezielte Vertragsgegenfälle.
- `lib/native-app-navigation-gesture.test.mjs`: vorhandene Render-/Gestentests mit tatsächlichen Helferimporten und additivem Fähigkeitsattribut.

1835Basisbaueingaben wurden einzeln gegenGit geprüft:1833unverändert, genau zwei Änderungen und zwei neue Dateien ergeben1837Kandidateneingaben. Keine entfernte Datei. Diese Bindung belegt Quellerhalt und behauptet keine erneute Produktionsdatenprüfung. Keine CSS-/Katalog-/Backend-/Schema-/Flag-/Swiftänderung. Länderadministration, Servicefunktionen, bestehende Kontolöschhooks und alle übrigen Produktdateien der aktuellen Basis erhalten. Keine Zusammenführung der gesamten älteren APP-Branch und keine Aktivierung des getrennten Team-/Account-Kandidaten.

## Vertrag und ältere Apps

SSR bleibt im bisherigen Zustand. Aktivierung benötigt HTTPS-Hauptframe, bestehende Appdarstellung, nativen `cinegeniusSharedShell`-Handler sowie `data-cg-native-shared-shell="v1"`. Das additive Dockattribut `data-native-shared-shell-router="v1"` kennzeichnet den neuen Hook; es ist allein kein Hydrationsnachweis. Native verlangt zusätzlich die tatsächliche Gesten- und alte Community-Routerbereitschaft sowie seine aktuellen Quellen-/Konto-/Szenenbedingungen. Alte Apps ohne bewusste Aktivierung behalten den bisherigen Ablauf; das normale Website-Dock erhält diese Appdarstellung nicht ungefragt.

`cinegenius:native-workspace-area-request` ist ein synchrones abbrechbares Windowereignis, Detail ausschließlich einer der fünf bekannten Strings. Native übernimmt mit preventDefault, prüft dann Team-Entwürfe und aktuelle Bindungen. Ohne Übernahme läuft der bisherige Form-Verlassens-/Routerweg genau einmal. Nach bestätigter nativer Rückgabe Marker entfernen, danach bisherigen Vier-Bereiche-Communityvertrag verwenden. Keine automatische Navigation aus reiner Geometrie oder CSS-Markern.

## Prüfung

Belege `/srv/cinegenius/handoffs/20261203-app-shared-shell/integration-r1/`.

-67gezielte Nodefälle bestanden: gemeinsamer Hook, Navigation/Gesten, ursprünglicher Header und Profilmetadaten einschließlich17Sprachen.
-96Browserassertions in Chromium/WebKit bei320/393/1280px bestanden, jeweils tatsächlicher React-Dock/Helfer/CSS, kontrollierter Router/Formgate/Nativehandler. Touchziele mindestens44px, fünf Bereiche, Enter, horizontale Geste, vertikaler Abbruch, modale Sperre, fehlender Handler/Übernahme, weiterhin blockierter Formwechsel, Markerentfernung mit bestehendem Replay, echte Browser-Zurück-Navigation und Unmount. Keine Browser-/Seitenfehler. Browserplugin nicht verfügbar, vorhandenes Playwright genutzt.
-22Designfälle und gezieltes ESLint bestanden. Alle17Kataloge/12367Schlüssel bei Bauvorbereitung ohne offene Quellliterale geprüft; Katalogdateien unverändert.
- Vollständiger konfigurierter Next-/TypeScript-Bau einschließlich Seitenbau bestanden: Exit 0, 250,078 Sekunden, alle 1837 Baueingaben vor/nach dem Lauf bytegleich. `build.safe.json` und `build.log` dokumentieren den Abschluss. Sprachvorbereitung ausdrücklich nicht aktiviert; keine bezahlten Sprach-/KI-Anfragen.
-Unabhängige enge WEB-Nachlese abgeschlossen: keine konkreten blockierenden Befunde; vier Dateien unabhängig bytegleich geprüft und20gezielteFälle selbst ausgeführt. `independent-web-review-r4/review.safe.json` und `tests.log` liegen neben dem Integrationsbeleg. Der erste ad-hoc-Testaufruf ohne Repo-Aliasloader scheiterte an Importauflösung, der reguläre Lauf bestand; kein Produktfehler. Keine Veröffentlichungsfreigabe aus einer Quellnachlese ableiten.

## Nativer Anschluss bleibt getrennt

NativeR2 wurde separat mit101Originalpayloads/492Quellen und41unabhängig rekonstruierten Deltas geprüft. Der ursprüngliche Wiederaufnahmefehler ist im geprüften Umfang behoben.80eigeneBrowserfälle und98quellgebundene Mac-UIKit-Harnessassertions sind getrennte Nachweise; Root/Konto/Workbody im Harness kontrolliert, echte iPhone-/Anmelde-/Cloudabnahme offen. R3-SDK wurde auf menschliche Pause beendet und ist kein Abschluss. Mac meldet R4 auf derselben 492-Map mit Exit 0 nach 310 Sekunden; der unveränderliche Abschlussbeleg wird separat übernommen. Ein anschließend ergänzter tatsächlicher SwiftUI-Bodytest R10 fand einen falschen oberen Abstand (41 statt 121). Die enge Modifier-Nachkorrektur und R11 liegen beim Mac; dieser Nachfolger ist durch den R4-Bau nicht abgedeckt. Keine native Quellenänderung von hier.

Der Server integriert keine native Quelle und signiert/installiert nichts. Produkt-Webstand muss erst nach ausdrücklicher abschließender Veröffentlichung im üblichen sauberen main/origin-/Identitäts-/geschützten Releaseablauf bereitgestellt werden. Die konkrete23-Vorbereitung und ein frischer Phone-/Home-Schritt liegen ausschließlich beim Mac. Dieser Kandidat aktiviert weder Team-/Account-Löschung noch weitere unbeauftragte Funktionen.

## Native R3-Nachlese abgeschlossen, iPhone-Archiv separat

Der enge Nachfolger liegt unverändert unter `/srv/cinegenius/handoffs/20261203-app-shared-shell/native-review-r3-source/`. Alle 47 Originalnutzdateien sind unabhängig geprüft, Manifest `505591fef361b98c81089beb16f3b101ba269c1741a573aab2fb2a35de61795a`. Die 492er-Map `9e6c71e201350b09f2a8cbdcdfa0b850f33dd4089ed3507f4caf2fba9af5e7a8` unterscheidet sich in genau zwei ganzen Swift-Dateien vom archivierten R2; beide Deltas im Speicher rekonstruiert, 490 Eingaben einschließlich JS/Protokoll/Katalogen erhalten. Keine native Patchanwendung auf Serverquellen.

Body-Padding ersetzt die äußeren Safe-Area-Insets, ohne Controller-/WK-Geometrie zu verändern. Der vorhandene Host erhält zusätzlich den modalen Zustand. SwiftUI-Inhalt und konkrete native Kindbäume werden während des ursprünglichen Webmenüs für Bedienungshilfen ausgeblendet; vorherige UIKit-Werte werden bei Schließen/Rückbau wiederhergestellt. Keine konkreten blockierenden Befunde in diesem engen Umfang.

Alle acht R13-Baueingaben sind an Produkt-Coordinator/OriginPolicy/JS und die unveränderte R5-Fixture gebunden. 104 Mac-UIKit-Assertions bestanden; sie ersetzen den früheren 98er-Lauf. Die tatsächliche SwiftUI-Gegenprobe R10 mit bodyTop 41 statt 121 bleibt erhalten; R13 belegt 121 und Titelposition 141 in drei Runden. R11/R12 mit noch unzureichendem Arraykriterium bleiben als Zwischenstände erhalten. Die neue Prüfung verwendet tatsächliche Kindbaum-Flags statt einer angenommenen Arraylänge.

Der nun vollständig gelesene SDKr4-Exit-0-Beleg gehört zur alten R2-Map mit 492 unveränderten Eingaben; die menschlich unterbrochene SDKr3-Ausführung bleibt Exit 75. Der neue R3-Nachfolger und das signierte 23-Archiv benötigen ihren getrennten vollständigen Archivbeleg. Keine iPhone-/Anmelde-/Cloud-/manuelle VoiceOver-Abnahme. Root, Konto und Work-Testinhalt bleiben kontrolliert; Linux führt kein UIKit aus. Ursprünglich versteckte Kindbäume und Leave bei offenem Menü sind im Quellpfad geprüft, nicht als eigene R13-Gegenfälle behauptet. Unverändertes JS wurde nicht erneut durch die 80 Browserfälle geschickt.

Abschluss: `/srv/cinegenius/handoffs/20261203-app-shared-shell/server-review-r3/receipt.safe.json`, SHA256 `4448898f618cddbbdb3324fe855ef5b6338678f406b286a97b6806d507727e7c`. Dort liegen Nachlese, Prüfer und vollständige Quellenbindung. Der Web-Produktcommit bleibt `610472e633386039f257a6c9d91175cae5500ac2`, unveröffentlicht; dieser Nachtrag verändert nur Dokumentation. Keine Signierung, Installation, Migration oder Aktivierung von hier.
