# Native32: isolierte Vorbereitung auf dem veröffentlichten Crew-Stand

Historischer Vorbereitungsbericht. Der anschließend ausdrücklich freigegebene tatsächliche Serverrelease ist unter [Native32-Serveranschluss](app-native32-server-release-20261206.md) getrennt belegt; die folgenden Angaben beschreiben die damalige isolierte Vorbereitung.

Status: Vorbereitung auf `codex/app-native32-integration-20261206`, Basis `42e81ac2cc80078f460ed4aeea461b5354c0168e` mit veröffentlichter Crew-Runtime `1282a277`. Keine Mainübernahme, Veröffentlichung, Migration, Flag-/Retentionänderung oder Geräteaktion. Installiert bleibt Native31. Die Frage „bereit fürs handy?“ ist keine neue Veröffentlichungs- oder Gerätefreigabe.

## Enger Port

Die zwei geprüften Produkt-/Testcommits aus dem [vorherigen Native32-Stand](app-native32-photometry-20261206.md) wurden regulär übernommen: Produkt `39d757e6`, Tests/Fixtures/Importer `6d3f64a0`. Alle 656 übernommenen Dateien sind bytegleich zu `15dc5c23`; alle 23 veröffentlichten Crew-Produkt-/Sprachdateien blieben vollständig erhalten. Die drei Photometrie-Produktquellen behalten die bereits unabhängig von WEB und Mac geprüften Hashes. Kein Crew-Scrollfix ist Teil dieses Ports; dessen spätere Live-Nachprüfung blieb separat und reproduzierte keinen Rückkehrfehler.

## Eigenständiger Expected-Vertrag

[Native32 Expected](contracts/native32-server-companion-v1.expected.json) und [Support-Schema](contracts/native32-server-companion-v1.support.schema.json) sind unveränderliche Vorbereitungsdaten, keine tatsächlichen Livecompanion-Dateien. Herkunft ist das unveränderte, tatsächlich mit Native31 installierte Original mit SHA256 `2c9510458c617f4ea8e57843209c3e8a9bcc084c9194630c5f165ade0a9b1fc0`.

Der neue Vertrag erhält exakt 14 Expected-Rootfelder, 13 geschlossene Supportfelder/Version1, acht ursprüngliche Baseline-Bools, fünf externe Evidencepins, 900 Sekunden Zeitfenster, unabhängige Runtime-/Deploymentpins und alle bisherigen False-Grenzen für authentifizierte Discovery, Zweikontenübertragung und physische Geräteprüfung. Der spätere Parent bleibt gemäß Originalvertrag für Metadaten offen; es wird keine neue Parent-Schließung erfunden. Menschenfreigabe-Hashes dürfen weiterhin nicht rückwärts in den Companion eingebunden werden.

Geändert werden nur der echte Vorbereitungskandidat `6d3f64a0`, neun statt sieben tatsächliche Quellenpins und die exakten 16/23 Fähigkeiten einschließlich `lighting-photometry-v1`. Die beiden zusätzlichen Dateien sind der Photometrie-Lookup und die statische Originalregistry. Alle übrigen sieben Namen bleiben erhalten; ihre Werte sind mit dem tatsächlichen Port gebunden. Supportschema-Constants entsprechen diesen Angaben exakt. Der letzte erklärende Crossfield-Satz nennt nun historische31/echte32 statt der übernommenen historischen29/echte30-Bezeichnung; die Regeln bleiben gleich.

Expected-SHA256: `b3cc5a4a6a7830a0665469a8274760c391f908a3860b1c3823c7c27878a94863`. Schema-SHA256: `4b8fc1bf53f2c43e7984cf34803c50f48d2939058f9cab6fc5a56b35efc4afe9`. Keine Runtime, kein Deployment, keine tatsächlichen Prüfzeitpunkte oder Evidencewerte für einen künftigen Release wurden erfunden. Ein echter Companion und die exakt drei tatsächlichen Releasepin-Rootfelder entstehen erst nach einem später freigegebenen und belegten Livegang.

## Prüfungen und Grenzen

105 vollständig synthetische Offline-Vertragsfälle bestanden, darunter Baseline-Typen, sämtliche fehlenden Source-/Supportfelder, falsche Hashes/Tags/Reihenfolgen, behauptete Auth-/Geräteabnahmen, fremde Runtimepins, geschlossene Evidencepins, doppelte JSON-Schlüssel und alle Zeitgrenzen. Dafür wurde der tatsächliche unveränderte Native31-PureVerifier nur in einem isolierten Testprozess an den neuen Expectedhash gebunden. Seine Originalbytes blieben unverändert; dies implementiert oder ersetzt keinen nativen32-Installer/Gate. Keine erfolgreiche synthetische Companiondatei oder tatsächliche Releasepindatei wurde geschrieben.

545 kombinierte Fachfälle bestanden, einschließlich sieben direkter Crew-Reihenfolgefälle. Die 105 separaten Vertragsfälle werden nicht als zusätzliche native Tests ausgegeben. 22 Designfälle, alle 17 Sprachkataloge mit 12740 Schlüsseln und ESLint mit null Fehlern/vier unveränderten Warnzeilen bestanden. Der vollständige Next-/TypeScript-Wiederholungsbau endete mit Exit0 nach106,449Sekunden; alle2955 gebundenen Eingaben blieben unverändert. Die vorhandenen Prerender-Fallbackmeldungen ohne lokale Supabase-Produktionszugänge bleiben im Protokoll; daraus folgt keine Abnahme angemeldeter Livefunktionen. Echte Anmeldung, Zweikontenübertragung, Browser-/Gerätebedienung und neue Signatur-/Installationsprüfung sind keine Ergebnisse dieses Serverports. Die vorbereiteten native32-Archiv-/Gatearbeiten bleiben beim Mac-Owner.

Belege: `/srv/cinegenius/handoffs/20261206-shotmaker-photometry/server-integration-r1/`. Originale31- und frühere32-Belege bleiben unverändert. Das spätere Übergabepaket bindet Expected, Schema, exakte Portpins, tatsächlichen Build und diese Grenzen gemeinsam; es ist keine Veröffentlichungserlaubnis.

## Separater neuer nativer UI-Auftrag

Der Mac-Owner meldet während dieser Vorbereitung die neuen direkten Nutzeraufträge, Dispoanalyse und Heute aus den App-Einstiegen zu entfernen. Er bearbeitet diese native UI separat und erhält vorhandene Unterlagen, Core und Wireformate. SDK3 bleibt dadurch historischer Photometrie-Prüfstand; ein neuer endgültiger UI-Freeze/SDK4 folgt beim Mac. Dieser Serverport löscht daraus keine Web-/Serverrouten oder Daten und beansprucht keine Abnahme des künftigen nativen Installationspakets. Der erwartete Serververtrag bleibt unverändert, solange die native Vertragsprüfung keine konkrete Änderung ergibt.

Der erste Integrationsvollbau endete nach erfolgreicher Kompilierung und TypeScript-Prüfung beim Sammeln der Seitendaten mit gemeldetem Prozessabbruch143, ohne Abschlussreceipt. Die Ursache ist nicht belegt. Originalprotokoll, Eingaben und Recorder bleiben unter `interrupted-build-r1/` erhalten; dieser Lauf wird nicht als bestandener Vollbau gezählt. Die unveränderte Wiederholung ist mit tatsächlichem Exit0 und unveränderten Eingaben separat belegt; der abgebrochene Erstlauf bleibt ausdrücklich erhalten.

Der inzwischen separat vorbereitete WEB-Dokumentationsstand `0f18b9e4` für PostHog bleibt beim nächsten sauberen Hauptstandabgleich zu erhalten. Er ist kein neuer Produktstand in diesem Port. Der dort belegte Messvertrag umfasst native Work-Werkzeuge nicht; für diesen Port wird keine PostHog-Bedienabnahme erfunden. Die alte allgemeine tägliche Websiteautomation bleibt deaktiviert.
