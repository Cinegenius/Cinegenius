# Shots · gezielte Serveraktivierung am 2. Dezember 2026

**Vorbereitung läuft; noch keine Produktionsfreischaltung.** Markus hat im Mac-APP-Chat nach dem Hinweis „Shots ist derzeit nicht verfügbar“ ausdrücklich „ja dann aktivieren wir es“ beauftragt. APP-Server übernimmt die benötigten Shots-Abhängigkeiten, nicht die übrigen vorbereiteten Teamdatei-, Account-Erasure-, Paging- oder Smart-Pakete. Native 1.0(21) bleibt unverändert.

## Kandidat und Umfang

Basis ist der aktuelle Hauptstand `cee5a1f1b45bf39c022276463ec57cae4a0d8c7b`; der eigenständige Shots-v2-Commit `c51c229e` wird gezielt ohne dessen frühere Projektänderungen integriert. Die aktuelle Einrichtungserinnerungs-Bereinigung vor einer Kontolöschung bleibt erhalten. Zuerst muss die dauerhafte eigene Shots-Bereinigung bestätigt sein; ein Fehler verhindert den nachfolgenden Identitätsverlust. Der bestehende signaturgeprüfte Clerk-Webhook erhält `user.deleted`, ohne vorhandene E-Mail-/Registrierungsereignisse zu verändern.

Ein erfolgreicher Löschauftrag bedeutet Annahme in die dauerhafte Warteschlange, nicht bereits physisch entfernte Dateien. Cleanup und Nachprüfung arbeiten unabhängig von der späteren Clerk-Identität. Dieser enge Anschluss ersetzt nicht den separat vorbereiteten zentralen Löschverbund und behauptet keine vollständige Bereinigung aller bisherigen Kontodaten.

Shots bleiben 24 Stunden öffentlich und danach im eigenen Privatarchiv, bis sie bewusst gelöscht werden. Die bestehenden Konto-, Homies-, Ghost-, Blockierungs- und Medienprüfungen bleiben verbindlich. Das Archiv ist auf 200 Einträge/100 MiB begrenzt. Videoimport: H.264-MP4, optional AAC, höchstens 60 Sekunden/1600 Pixel und insgesamt 3 MiB je Shot samt Vorschaubild; kein zusätzlicher Transcoding-Dienst. HEIC/MOV/HEVC und der echte iPhone-Auswahldialog sind nicht durch Browseremulation abgenommen.

## Datenbank und Betrieb

Die frische lesende Prüfung fand kein Shots-Schema, keine Shots-RPC, keinen Shots-Bucket und keine entsprechenden Storageobjekte. Die bestehenden Report-Constraints, fünf Abhängigkeitstabellen mit 45 Spalten, Admin-Audit und die dienstgebundene Blockfunktion sind gesondert geprüft. Die vorhandene Datenbanksicherung ersetzt keine Sicherung von Storagebytes.

Die beiden exakten Migrationen `20261118231930_shots_ephemeral_v1.sql` und `20261130195935_shots_private_archive_v2.sql` werden innerhalb einer einzigen Transaktion vorbereitet. Ausschließlich ihre äußeren BEGIN/COMMIT-Zeilen werden entfernt; alle Funktionskörper bleiben erhalten. Vorbedingungen verhindern eine Anwendung auf einen bereits veränderten Shots-Bestand. Ein transaktionaler Vergleich schützt vorhandene Reports, Buckets, Storageobjekte, Tabellenrechte und Policies. Beide Shots-Schalter bleiben zunächst aus. Der private Bucket erlaubt ausschließlich WebP/MP4 bis 3 MiB; direkte anonyme/angemeldete Zugriffe bleiben gesperrt.

Die bestehende Clerk-Endpunktkonfiguration wurde über den offiziellen Portalzugang gelesen: URL und Signatur bleiben erhalten; `email.created` und `user.created` sind vorhanden, `user.deleted` fehlt noch. Ein signierter wirkungsloser synthetischer Ereignistyp wurde live akzeptiert (200); derselbe Typ mit ungültiger Signatur wurde abgewiesen (400). Dabei wurden keine Konten, Nachrichten oder E-Mails angelegt/gelöscht/versandt.

Erst nach geprüftem Kandidatenbau, atomarer Schemaanwendung, guarded Release, echtem Worker-/Storage-Nachweis und ergänzter Subscription werden die beiden Shots-Schalter aktiviert. Den bestehenden Cron-Schlüssel erhalten. Ein Cron-200 mit `disabled` ist kein Arbeitsnachweis; echte Health muss frischen Worker und `publishReady=true` belegen. Alte 30-Stunden-Löschsemantik niemals wieder aktivieren. Eine Notabschaltung der DB-Schalter sperrt auch das Privatarchiv, löscht aber nichts; laufende explizite Löschaufträge weiter bearbeiten.

## Bisherige Nachweise und offene Grenzen

- 203 gezielte Shots-/Cron-/Clerk-Fälle bestanden; zusätzlicher aktueller Account-/Reminder-/Projektcredits-Lauf mit 42 Fällen bestanden. Überlappungen nicht zu einer Gesamtsumme addieren.
- 17 Sprachkataloge: Shots-Inhalt exakt am v2-Kandidaten gebunden, alle übrigen aktuellen Hauptstandtexte unverändert.
- Tatsächliche SQL im Offline-PostgreSQL-Test: beide Migrationen atomar mit synthetischen bestehenden Reports/Storage-Metadaten angewandt, Daten-/Rechtewächter und ausgeschaltete Flags bestätigt, erneute Anwendung abgewehrt.
- Gezieltes Lint der 27 geänderten TypeScript-Dateien sowie Design- und Sprachprüfungen bestanden. 102 Komponenten-Browserfälle bestanden (34 Shots Chromium, 34 Shots WebKit, 34 Adminfälle in beiden Engines). Vollständiger Next-/TypeScript-Bau bestanden: 2068 Eingaben vor/nach dem Bau unverändert, Exit 0.
- Browserprüfungen verwenden echte Komponenten mit ausdrücklich synthetischen Konto-/API-/Medienantworten. Sie sind keine echte Anmeldung oder iPhone-Abnahme.

Die vollständige Runtime-Map umfasst 2068 Eingaben; während der unabhängigen Mac-Quellenprüfung waren alle unverändert. Die gemeinsame Migration und die erhaltenen Account-/Webhook-Abhängigkeiten wurden unabhängig an die Originalquellen gebunden. Lokale Browser-Anlaufprobleme durch fehlende Bibliotheks-/Codec-Pfade sind als fehlgeschlagene Versuche erhalten; die endgültigen Durchläufe nutzen die bereits vorhandene Browserumgebung und beide benötigten GStreamer-Pfade. Keine Produktwächter wurden dafür abgeschaltet.

Originalbelege: `/srv/cinegenius/handoffs/20261202-shots-activation/`. Keine Zugangsdaten oder Portal-Anmeldelinks in diesen Bericht übernehmen. Veröffentlichungs- und Aktivierungsbelege werden nach tatsächlicher Durchführung ergänzt.

## Beim Liveanschluss gefundener Schedulerfehler

Die erste Fassung `b1e13802` ist als Deployment `dpl_FCW1zHsnxxLQdRY8qdyCcyArgryj` seit 22:46 UTC READY auf beiden Domains, aber ausdrücklich nicht freigeschaltet. Im tatsächlichen Proxy fehlt der exakte GET-Schedulerpfad: eine gültige Maschinenanfrage würde vor dem geschützten Worker an Clerk scheitern. Der neue Verbundtest aus tatsächlichem Proxy, Cronadapter und Route reproduziert dies. Der enge Nachfolger ergänzt ausschließlich `GET /api/cron/shots-cleanup` zur vorhandenen Liste; der Worker behält seine eigene Geheimnisprüfung vor Arbeit und Flags. Andere Methoden, interne Werkzeuge, Nachbarpfade und Native Push bleiben geschützt. Neue vollständige Bau-/Livenachweise sind vor Freischaltung erforderlich.

Die Datenbank ist bereits atomar auf v2 und separat geprüft: 5 vorherige Buckets und 1883 vorherige Storageobjekte unverändert, 8 RLS-Tabellen und alle 5 Funktionskörper exakt. Beide DB-Schalter bleiben aus. Die zwei 70-Byte-Testbilder sind ausschließlich synthetisch, niemals öffentlich und vom eigenen synthetischen Löschauftrag erfasst; physische Bereinigung steht zu diesem Zwischenstand noch aus.

Der enge Proxy-Nachfolger besteht 80 gezielte Verbund-/Proxy-/Cron-/Worker-/Sprachfälle und Lint. Die neue eingefrorene Map enthält dieselben 2068 Pfade; gegenüber dem lokal gebauten Kandidaten ändern sich ausschließlich `proxy.ts` und der vorhandene Proxytest. Der erste lokale Vollbau bleibt separat; der Nachfolger durchläuft den vollständigen gehosteten Next-/TypeScript-Bau des vorgeschriebenen guarded Release. Keine Prüfungen, Typkontrollen oder Produktionsschutzschritte werden übersprungen.

Der erste echte Scheduleraufruf am 2. Dezember um 22:50:19 UTC bestätigte den Anschlussfehler mit HTTP 401 am gebundenen ersten Deployment; kein Workerabschluss und keine physische Löschbehauptung. Dieser Fehlerbeleg bleibt erhalten. Der korrigierte Nachfolger ist Commit `5d78113415f91305ea3993548d8c3bf0235a0bc7`; der volle gehostete Bau läuft, während beide DB-Schalter weiterhin aus sind.

## Präzise Speicherbestätigung nach dem ersten echten Worker

Der Proxy-Nachfolger `5d781134` wurde vollständig gehostet gebaut und als `dpl_6ffRCJr9XR5tyJHNa1wuGViE1whr` auf beide Domains veröffentlicht (Exit 0, 107,99 Sekunden, 2068 Eingaben unverändert). 30 anonyme Live-HTTP-Prüfungen bestanden. Echte geplante Aufrufe um 22:55 und 23:00 UTC erreichten anschließend den Worker, entfernten beide synthetischen Dateien und blieben korrekt bei HTTP 503: Die bisherige HEAD-Abwesenheitsprüfung verlor den strukturierten Fehlertext und erhielt nur eine generische 400. Der dauerhafte Löschauftrag blieb deshalb erhalten; beide DB-Schalter blieben aus.

Der enge Nachfolger nutzt ausschließlich die Metadatenabfrage des bestehenden SDK. Nur `data=null`, `StorageApiError`, HTTP 400/404, strukturierter Code `404` und exakt `Object not found` bestätigen Abwesenheit. Die Produktionsantwort wurde an beiden ausschließlich eigenen synthetischen Pfaden nachgelesen. Der neue Test bindet den tatsächlichen SDK und den tatsächlichen Worker an synthetischen HTTP-Transport: Die positiven Fälle scheiterten vor der Änderung. Vorhandene Dateien, nur eine entfernte Variante, generische 400, fehlender Bucket, 401/403/500, defekte Antworten und Netzfehler bleiben gesperrt; selbst eine verlorene Löschbestätigung verlangt beide unabhängigen Abwesenheitsantworten. Kein SDK-Upgrade, keine Medienbyteabfrage in diesem Prüfweg und kein künstlicher Workerabschluss.
