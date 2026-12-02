# App-Projektanlage nach Native19 · 1. Dezember 2026

## Aktueller Gerätestand · 2. Dezember 2026

**Seit16:08Europe/Berlin ist der Nachfolger1.0(21) installiert und normal gestartet.** Die Projektanlagekorrektur aus20 bleibt enthalten. [Installation21 und offene Bedienprüfungen](app-shotmaker-room-recovery-20261202.md) sind separat belegt; der folgende20-Abschluss bleibt unveränderte Historie.

## Historie: Installation20 · 2. Dezember 2026

**Installiert und als laufender Prozess bestätigt ist jetzt 1.0(20).** Markus hat im Mac-Auftrag erneut direkt „lad es drauf“ beauftragt und frisch „Ja, entsperrt auf Home und alles gespeichert“ bestätigt. Der frühere Vorbereitungsmarker bleibt umbenannt erhalten; die alte Bestätigung für19 wurde nicht wiederverwendet.

Das unveränderte signierte Archiv20 und seine481 Quellen wurden auf dem Mac erneut vollständig einschließlich Signatur, Geräteprofil und bekannter Gerätebindung geprüft. Das Kabel-Update19→20 endete am2.Dezember um **13:16:46Europe/Berlin**. Vorher wurden alle sieben App-Datenordner frisch gesichert; nach der Installation waren **269 Dateien und14 Grundrissarchive bytegleich,0 Abweichungen**. Keine Deinstallation oder Rücksetzung. Die privaten Originaldateien und Geräteprotokolle bleiben auf dem Mac; übertragen wurden sichere Belege mit Hashes und Zählwerten.

Danach wurde der normale App-Start ohne Argumente ausdrücklich aufgerufen. Apple bestätigte den Start; der genaue installierte Appprozess lief um **13:16:53Europe/Berlin** mit PID27650. Anders als beim19-Nachweis war dieser Prozess vor dem Startaufruf noch nicht vorhanden. Das beweist Installation und laufenden Prozess, keine betrachtete Oberfläche oder erfolgreiche Projektanlage. Der Dateivergleich erfolgte vor dem vom Agenten aufgerufenen Start; ein atomarer Geräteschnappschuss oder ein unbeobachteter physischer Erststart wird nicht behauptet.

APP-Server hat **18 Nutzdateien plus Manifest**, alle16 Querverweise des Abschlussbelegs sowie sieben unveränderte Vorbereitungsartefakte unabhängig geprüft. Auch der frisch ausgeführte Signaturprüfer ist bytegleich zur geprüften Vorbereitung. Das [Originalpaket](native-source/20261201-project-create-recovery/mac-native20-install-20261202/manifest.safe.json) und der [unabhängige Serverabgleich](native-source/20261201-project-create-recovery/server-native20-install-readback-20261202.safe.json) sind dauerhaft archiviert. Paketmanifest: `874deb7b35f30c1607ed6edb90926d565f934b7150b89fb06fc472c8f0545ed6`; Abschluss: `d104f83d645dabf4232f761a5206de6dd154c67e27db81624a1b2e5d6e8e9adc`. Keine neue Kompilierung oder Änderung der Produktquellen, keine Web-/Datenbank-/Store-/TestFlight-Aktion.

Markus kann das Gerät übernehmen. **„Neues Projekt“ anlegen und erneut öffnen ist noch nicht physisch abgenommen.** Keine weiteren Geräteaktionen oder Vergleiche nach seiner Nutzung sind Teil dieses Abschlusses. Die separat nachgewiesenen Work-/Einrichtungs-Navigationsfälle bleiben in20 offen; sie gehören nicht zum Projektanlagefix. Quellen- und Hostnachweis dazu: `/srv/cinegenius/handoffs/20261202-onboarding-native-route-review/`; unabhängiger Serverabgleich: `/srv/cinegenius/handoffs/20261202-setup-reminders/app-native-contract-readback.safe.json`.

Die folgenden Vorbereitungs- und Fehlerabschnitte dokumentieren den Stand vom1.Dezember. Ihre Aussagen „nicht installiert“ beziehungsweise „Bestätigung offen“ sind durch diesen Installationsnachtrag zeitlich überholt, bleiben als ursprüngliche Nachweise erhalten.

## Gemeldeter Fehler und tatsächlich installierter Stand

Markus meldet nach der Installation von **1.0(19)** im nativen Work-Projektwähler einen gesperrten Knopf „Neues Projekt“. Gleichzeitig erscheinen „Noch keine Projekte angelegt“ und eine Speichern-Fehlermeldung. Das Bildschirmfoto zeigt den Zustand um13:55Europe/Berlin. Der [Installationsbeleg](app-iphone-update-preparation-20261201.md) bleibt gültig; eine erfolgreiche Installation war keine Abnahme der Projektanlage.

Die Fehlerbehebung liegt beim Mac-App-Auftrag. APP-Server prüft die übergebenen Originalquellen und Nachweise unabhängig. Die Server-Produktquellen, die gemeinsame Website, Datenbank und Veröffentlichungsflags werden dafür nicht geändert.

## Eingegrenzte Ursache

Der Controller führt vor dem Laden der Projektliste die Wiederaufnahme lokaler Löschvorgänge aus. Im installierten Quellstand lehnt diese jeden Verwaltungseintrag ab, dessen Namespace nicht dem aktuellen Konto plus absolutem Ablagepfad entspricht. Die Prüfung gilt auch für bereits vollständig abgeschlossene Projektlöschungen. Nach einem Wechsel des App-Containers kann damit die gesamte Liste gesperrt bleiben, obwohl ein abgeschlossener Eintrag nichts mehr auszuführen hat.

Der Mac-Owner fand in der lokalen Sicherung zwei vollständig abgeschlossene Projektmarker. Ihre gespeicherten Namespaces passen nicht zum frisch gelesenen aktuellen Containerpfad; auch die untersuchte alternative Pfadschreibweise passte nicht. Es gibt keinen rekonstruierten Nachweis des alten Rootpfads. Das ist keine Erlaubnis, alte Befehle umzubinden oder auszuführen. Eine aktive Anmeldung ist weiterhin unabhängig zu prüfen.

Der bisherige Ladefehler setzte `ready` auf true, ließ die Standardliste leer und deaktivierte das Anlegen. Der kleine Projektwähler deutete dies als echte leere Liste; eine allgemeine Speichermeldung und ein fehlender Wiederholungsweg verdeckten den tatsächlichen Ladefehler.

## Enger Korrekturvertrag

Ein fremd gebundener, exakt bekannter, vollständig finalisierter Projektmarker darf ausschließlich als unveränderte Sperre seiner eigenen Projekt-ID bestehen bleiben. Er liefert keine Eigentums- oder Löschberechtigung. Erst der aktuelle berechtigte Kontokontext erlaubt das Laden unabhängiger heutiger Projekte und die Anlage einer neuen ID.

Der enge Fall erfordert einen kanonischen Konto-Root, bekannte Version und Features, vollständigen Abschluss ohne Plan-/Bibliotheksreste sowie die nachgewiesene Abwesenheit der alten ID aus dem gesamten Register einschließlich Papierkorb, Datenwurzeln, Verweisen, alten Ablagen und aktiven Exporten. Dateityp-, Besitzer-, Link-, Größen-, Feld- und Generationsprüfungen bleiben erhalten. Nur tatsächliches Nichtvorhandensein gilt als leer; Zugriffs- oder Lesefehler gelten nicht als Abwesenheit.

Alle Marker werden vor einer bestehenden Wiederaufnahme klassifiziert. Fremde offene, teilweise abgeschlossene oder unbekannte Vorgänge bleiben gesperrt. Kein fremder Marker wird umgeschrieben, gelöscht, wiedergegeben oder zur Freigabe seiner alten ID benutzt. Bestehende aktuelle Wiederaufnahme- und Schreibsperren bleiben bestehen.

Der Projektwähler unterscheidet erstes Laden, erfolgreiche leere Liste und Ladefehler. Fehler erhalten einen beschrifteten Wiederholungsweg; bestehende, weiterhin berechtigte Zeilen bleiben bei gewöhnlicher Aktualisierung sichtbar. Ein Konto-/Generationswechsel gibt keine alte Liste frei.

## Prüfstand

Der erste Drei-Dateien-Kandidat wurde anhand des eingefrorenen Native19-Quellstands unabhängig auf übereinstimmende Basis- und Kandidatenhashes geprüft. Die erste Quellprüfung verlangte zusätzlich den Erhalt der Liste beim normalen Aktualisieren, einen beschrifteten Ladezustand auch beim Wiederholen sowie den ausdrücklichen Nachweis der Exportsperre. Die ältere große Projektliste besitzt bereits einen Wiederholungsweg.

Der Mac-Testlauf `test-r6.log` besteht mit **27 Fällen und null Fehlern**: zwölf Fälle zur verschobenen Projektablage, neun bestehende Lösch-/Wiederaufnahmefälle und sechs bestehende Projektablagefälle. Der tatsächliche frühere Wiederaufnahmepfad scheitert am synthetischen finalisierten Fremdmarker; der neue Pfad erlaubt unabhängiges Laden, Anlegen und erneutes Laden bei unverändertem Marker. Zusätzliche Fälle prüfen unter anderem Kontentrennung, fremde offene Vorgänge, aktive Exporte, Restdaten, unsichere Dateien und fehlerhafte Pläne vor einer Wiederaufnahme. Vorherige erfolgreiche Testläufe sind Teilmengen, keine zusätzlich zu summierenden Fälle.

APP-Server hat alle **69 Originaldateien** des endgültigen Prüfpakets nach Größe und Hash verifiziert. Der funktionale481er-Quellvergleich enthält genau drei Änderungen und478 identische Einträge. Der Patch wurde aus den exakten alten und neuen Dateien unabhängig bytegleich rekonstruiert. Alle60 Testeingaben, die beiden tatsächlich getesteten alten/neuen Controller-Auszüge, der vollständige Löschaktor mit unverändertem umbenannten Vergleichspfad sowie45 weitere vollständige Quelldateien sind geprüft. Die fünf zusätzlichen Helferauszüge und ein für Foundation angepasster Helfer sind an das Paket gebunden, aber hier nicht aus ihren vollständigen Originalen rekonstruiert. Die nicht ausgeführte Oberflächentext-Grenze bricht bei Nutzung ab; sie täuscht keinen Speichererfolg vor.

Die geforderten Korrekturen sind im endgültigen Patch enthalten: stabile berechtigte Zeilen bei Aktualisierung, beschriftetes erstes Laden/Wiederholen, ausdrückliche Exportsperre sowie strikte Prüfung aller bekannten Löschpläne vor einer Wiederaufnahme. Die neue Generationsbeobachtung lädt nach erneuter Berechtigung frisch und ist im entsprechenden Test enthalten. Keine weiteren blockierenden Befunde am engen Quellpatch. Der Linux-Server hat kein Swift ausgeführt; die27 Tests liefen auf dem Mac. Diese Quellprüfung bescheinigt weder einen vollständigen neuen App-Build noch eine iPhone-Gegenprobe oder Installation der Korrektur; der danach beobachtete Build ist unten getrennt dokumentiert. Synthetische Prüfdaten sind keine echten Nutzerprojekte.

Die externen Originalbelege liegen unter `/srv/cinegenius/handoffs/20261201-project-create-fix/`: `native19-source/source-manifest.safe.json`, `server-source-review.safe.json`, `server-deny-only-contract-review.md`, `candidate-review/` und `server-candidate-review-r1.safe.json`. Der erste Kandidat und seine Prüfung bleiben zeitgebundene Nachweise; spätere Änderungen müssen erneut gebunden werden.

Das endgültige Originalpaket liegt zusätzlich bytegleich unter [docs/native-source/20261201-project-create-recovery/final-review-r2](native-source/20261201-project-create-recovery/final-review-r2/manifest.safe.json). Der [unabhängige Quell-/Testabgleich](native-source/20261201-project-create-recovery/server-final-source-review.safe.json) trennt lokale Prüfungen, Mac-Ausführung und offene Geräteschritte. Paketmanifest: `fca522c70810b70abee5191f43f3ed99cd5989aca50019eea5ea232cd0508a3e`; funktionaler Quellstand: `fe651233627d4d6f2cd2ea169e556183dabe5ffb7f095663ee6785ed3678c2a3`; Mac-Testbeleg: `c9c71eabad1f7b92677b25ed734df7ba774ff54d4500d64a47f58d7ebeb7a128`.

## Historie vom1.Dezember: Signierter Bau von1.0(20), Installation damals noch offen

Der Mac hat eine getrennte Kopie der geprüften Fassung für einen vollständigen signierten Folgebau angelegt. Nur die beiden bisherigen Versionsdateien wechseln19→20; die drei geprüften Funktionsdateien bleiben identisch. Der neue481er-Quellstand `2ea32a923ae2f5af6f4779e15a52649921380d41fe317fced875cee07330d753` enthält gegenüber Native19 damit fünf Änderungen und476 gleiche Eingaben.

Anschließend wurde der vollständige Archivbau als `ARCHIVE SUCCEEDED` und der getrennte Quellen-/Paket-/Signaturprüfer als `INDEPENDENT_NATIVE20_SIGNED_ARCHIVE_VERIFIED_NOT_INSTALLED` mit Exit0 beobachtet. Der Mac-Prüfer nennt481 Eingaben und476 unveränderte Eingaben gegenüber19. Die Installer-/Launcher-Kopien für20 sind vorbereitet und bleiben ohne neue menschliche Bestätigung gesperrt. Die Abläufe für19 bleiben erhalten.

Die zunächst nur [beobachteten Mac-Ergebnisse](native-source/20261201-project-create-recovery/server-native20-build-observation.safe.json) sind inzwischen durch die vollständige serverseitige Kopie und Nachprüfung des20-Vorbereitungspakets ergänzt: **22 Originaldateien/21 Payloads** sind nach Größe und Hash verifiziert und bytegleich [archiviert](native-source/20261201-project-create-recovery/native20-preparation/manifest.safe.json). Der gebundene Signaturbeleg lautet `2c587a08c76e29f68f0b2f9e5601da332278f6360ddd6a51ea3528dc59c6ae88`, der Archivbeleg `5e6b149d9ae09a358f7a8699f38fe3bd254aec4dd07c30d287a3d0880deab6a5`.

Der vollständige signierte, optimierte iPhone-SDK-Bau lief am1.Dezember2026 von **14:54:36 bis14:58:47Europe/Berlin** mit Exit0. Der gebundene Paketbeleg enthält91 Dateien,45 öffentliche Ressourcen und neun native Sprachkataloge; ARM64/iPhoneOS. Die getrennte Prüfung auf dem Mac kontrolliert Quellen, strikte Signatur, genau drei Entwicklungsberechtigungen, Geräteprofil und enthaltenes Signierzertifikat. Ihr Prüfprogramm stammt aus der unabhängigen19-Vorlage und wurde vom Mac-Owner für die20-Quellbindungen angepasst und ausgeführt; daraus folgt kein weiterer unabhängiger GUI-Test. APP-Server prüft Programm und gebundene Belege, führt auf Linux weder Apple-Signaturwerkzeuge noch Swift aus.

Der [abschließende Paket- und Helferabgleich](native-source/20261201-project-create-recovery/server-native20-preparation-readback.safe.json) bestätigt dieselben drei getesteten Funktionsdateien sowie ausschließlich zwei zusätzliche Versionsdeltas. Beide Helferpatches wurden gegenüber den archivierten19-Routinen unabhängig bytegleich rekonstruiert und auf die reine Versionsanpassung geprüft; alle vier Python-Programme sind syntaktisch geprüft. Die Vorbereitungssperre, frische an genau20 gebundene menschliche Bestätigung, bekannte Geräteidentität, Installationssperre gegen Parallelzugriff, frische Sicherung aller sieben Ordner und vollständiger Dateivergleich vor dem Agentenstart bleiben erhalten. Keine Deinstallation oder Rücksetzung; ein schon gestarteter Prozess wird nicht nochmals gestartet. Diese Helfer wurden noch nicht ausgeführt.2101 Serverprodukteingaben sind unverändert.

Paketmanifest: `4d544f4bd7f8f38398cf35d3cb8bb2ec9a7c8d47ca5c039153600e8d13feba59`; Bereitschaftsbeleg: `825832608947852ef36f21e7351529d479888c7ff1870e02e3f984e80ba52739`; App-Binärdatei laut gebundenem Mac-Beleg: `efaee6130a84171303ae2c4cefe948ea29b0dda653d9d1d5b3a53915c799332c`.

Es gibt keine neue Geräteinstallation. Die konkrete Frage nach Installation von20 sowie frischer Kabel-/Home-/Gespeichert-Bestätigung ist gestellt und noch unbeantwortet; die frühere Bestätigung für19 wird nicht wiederverwendet. Die installierte19-Quelle und ihr signiertes Archiv bleiben erhalten. Das bestehende Bau- und Testcache wurde wiederverwendet; keine neue Cachekopie und keine Löschung von Produktquellen oder Archiven.

## Grenzen

Installiert und gestartet ist seit2.Dezember **1.0(20)**; die physische Projektanlage bleibt offen. Die unveränderten alten Builds können die erhaltenen Marker weiterhin als Ladefehler behandeln. Offene Löschvorgänge nach einem Containerwechsel bleiben ein gesonderter, bewusst nicht automatisch reparierter Fall. Keine Kontenübernahme, Datenbereinigung oder zusätzliche Veröffentlichung folgt aus diesem Bericht. Die getrennten Work-/Einrichtungs-Navigationsfälle sind durch20 nicht korrigiert.
