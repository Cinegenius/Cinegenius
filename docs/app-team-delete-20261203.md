# Endgültige Teamlöschung · Kandidat vom 3. Dezember 2026

Noch nicht veröffentlicht, migriert oder aktiviert. Dieser getrennte Serverkandidat basiert auf `43b6a1e5f8867f5558e7436b779defb45aca0ab0` (vorbereitete bearbeitbare Teamdokumente), nicht auf dem heutigen veröffentlichten Hauptstand. Die ältere Teambranch und sämtliche nativen Originale bleiben erhalten. Kein blindes Übernehmen dieser Basis in main; die abgeschlossene Shots-Editor-Korrektur ist ein anderer Auftrag.

## Bestätigter Auftrag

Im Mac-APP-Root wurden die direkten Humanantworten nachgelesen: „Ja, Team für alle löschen; Meins behalten“, „aber nur der admin kann entgültig die ordner oder das team löschen“, „team mitglied nur seins“, „admin kann alles löschen“. Rootthread `01a1d38d-d672-7941-8033-30d87821d882`, Nachrichten `01a23b0f-2b0e-7aa1-801d-3ddf26b94baf`, `01a23b0f-8c8a-73d0-9cd3-ca38011260f4`, `01a23b0f-f4b6-7622-b2cd-6c2fa173089f`, `01a23b10-1459-7292-8cce-2f4bc5660af5`. Das autorisiert den Kandidaten, keine Produktionslöschung oder Aktivierung.

| Aktuelle Rolle | Eigene Datei | Fremde Datei | Ordner samt Unterordnern | Gesamtes Team |
|---|---|---|---|---|
| Aktives Mitglied | Ja | Nein | Nein | Nein |
| Aktiver Admin | Ja | Ja | Ja | Ja |
| Entfernt/eingeladen/abgemeldet | Nein | Nein | Nein | Nein |

„Eigene Datei“ bleibt `workspace_team_files.uploaded_by`, also der ursprüngliche Uploader des logischen Eintrags. Neue Version, Umbenennen oder Verschieben ändern das nicht. Die bereits vorhandenen Datei-/Ordnerrechte wurden nicht durch eine neue Clientbesitzbehauptung ersetzt.

## Ablauf und Erhalt

Die additive Migration `20261203085421_workspace_team_permanent_delete.sql` erweitert den vorhandenen Vorschau-/Bestätigungs-/Status-/Workerweg um `kind: team` / `purge_team`. Die Vorschau bindet Konto, Sitzung, Team- und Dateirevision und den vollständigen ausgewählten Bestand. Die Bestätigung prüft den aktuellen Adminstatus erneut. Ein akzeptierter Gesamtauftrag schließt das Team für alle und legt unveränderliche Auswahl-/Pfadsperren an. Ein verspäteter alter Schreibauftrag kann das Team nicht wieder öffnen.

Der Worker entfernt exakt gebundene Dateiversionen, rohe Uploadstufen, private Bildkopien, Team-Chat-Anhänge und anschließend die zugehörigen Metadaten. Kanonische Teamkanäle und Datei-/Versionszuordnungen bestimmen den Umfang. Kein pauschales Löschen eines Nutzerverzeichnisses, kein Account- oder Shots-Löschaufruf. Andere Teams, private Direktnachrichten, Profilbilder und private lokale Meins-Originale gehören nicht zur Auswahl. Nur private Formulare mit genau diesem Team-/Kanalbezug werden mit entfernt; die eigene minimale Löschquittung bleibt separat wiederauffindbar.

Die Storage API löscht die Bytes. Anschließend muss der Metadaten-GET für genau diesen Pfad explizit `StorageApiError`, äußeren Status 400/404, `statusCode: '404'`, `message: 'Object not found'` und `data: null` liefern. Ein allgemeiner Fehler, HEAD oder `data: false` ist kein Nachweis. Ein verlorener Lösch-ACK darf über diesen unabhängigen Abwesenheitsnachweis geklärt werden. Bestehende Quota-/Token-/Kopier-/Leaseprüfungen bleiben erhalten. SQL-Kataloglöschung allein beweist keine entfernten Providerbytes.

Für neue Team-Chat-Uploads muss vor dem Providerzugriff der getrennte Schreibbeleg vorliegen. Laufende oder unklare Schreiber verhindern den Abschluss. Ein bereits angenommener Schreiber kann ausschließlich seine genaue private Zuordnung fertigstellen; diese bleibt nach Teamschließung unlesbar und wird vom vorgemerkten Löschauftrag erfasst. Unbekannte Schreiber werden nicht allein nach Ablauf einer erfundenen Frist als erledigt behandelt.

Minimale Auftrags-/Objektidentitäten und die Team-Operationsbelege bleiben als Sperre gegen Wiederholung bestehen. „Endgültig gelöscht“ beschreibt den bestätigten aktiven Produkt-/Storagebestand; daraus folgt keine neue Zusage über externe Backup-Aufbewahrung.

## App-Bedienung

Nur im eingebetteten App-Teamweg erhält ein aktueller Admin den eingeklappten Eintrag „Team endgültig löschen“. Vor der roten Bestätigung stehen Teamname, eindeutiger Hinweis auf alle Chats/Dateien/Unterordner sowie Datei-/Ordner-/Versionszahl. Der gemeinsame CineGenius-Glasstil und die Dialogsteuerung bleiben erhalten. Texte sind in allen 17 tatsächlichen Katalogen ergänzt.

Die App-Webansicht sichert die kontogebundene, minimale Auftragsabsicht vor dem POST im vorhandenen privaten Formularspeicher. Ein 202 bedeutet ausschließlich angenommen, selbst wenn ein wiederholter Transport bereits `completed` enthält. Erst eine frische gebundene Statusabfrage bestätigt den Abschluss. Eine verlorene Antwort oder ein Neuladen sendet keinen automatischen zweiten Löschauftrag. Konto-, Quelle-, Sitzungs- und native Leasebindung schützen Antworten und Bestätigungen. Nach akzeptierter Schließung wird nicht wieder die unzugängliche alte Teamdetailansicht geladen. `workspace-team-delete` enthält keine Teamnamen, Dateiinhalte oder fremden Listen.

## Getrennte native Uploadauskunft

Der vorhandene v2-Reconcile-Parser/-Endpunkt bleibt unverändert. Native Uploadjournale und deren Anschluss werden separat im Mac-APP-Root geprüft; diese Serverroute allein korrigiert noch keinen nativen Status.

`POST /api/work/team-files/uploads/disposition` verwendet ausschließlich die aktuelle Clerk-Sitzung, `X-Team-Account`, denselben Ursprung und exakt fünf JSON-Schlüssel:

```json
{"version":1,"accountId":"own-account","teamId":"canonical-lowercase-uuid","requestKey":"own-stable-request-key","uploadId":null}
```

`uploadId` ist null bei verlorenem Reserve-ACK oder die ursprüngliche kanonische UUID. Die Antwort hat exakt acht Schlüssel:

```json
{"version":1,"kind":"team_upload_disposition","readOnly":true,"accountId":"own-account","teamId":"canonical-lowercase-uuid","requestKey":"own-stable-request-key","uploadId":null,"state":"deleting"}
```

- `unresolved`: Keine passende eigene Löschquittung. Keine Aussage, dass nie gespeichert wurde.
- `deleting`: Eigener ursprünglicher Auftrag liegt in einem akzeptierten, noch nicht abgeschlossenen Löschumfang.
- `deleted`: Genau dieser Umfang wurde vom gebundenen Worker abgeschlossen.

Die Antwort spiegelt `uploadId` genau zurück, einschließlich null. Keine neue ID, kein Dateiname, Intent, Inhalt, Version, Mitgliederliste oder neues PUT-Recht. Andere Konten, andere Auftragskennungen oder eine falsche Upload-ID erhalten keine fremde Zuordnung. Ein nach erfolgreichem Commit später gelöschtes Ziel ist niemals `notCommitted`. Die persönliche Quittung bleibt nach Teamschließung ohne wiedererteilte Teamrechte lesbar; Kontosperren gelten weiter. Der Root muss für einen tatsächlich gespeicherten neuen nativen Zustand eine erkennbare Journal-/Featuregrenze erhalten; Meins nicht automatisch löschen oder erneut hochladen.

Eingefrorene Route SHA256 `5a1bb3be627edd140ae662158752138df9ef883d2abd056cb9aee409ab5f2595`; isolierter SQL-Funktionskörper `eadd564ca4bcd2a1d5cfc35f8d2a6b97d768418fae4eed87e0019697d7a494d6`. Vertrag: `/srv/cinegenius/handoffs/20261203-team-delete/upload-disposition-contract.safe.json`.

## Aktivierungsgrenzen

Keine Umgebungswerte wurden gesetzt, keine Migration angewandt und keine echten Teams oder Anhänge gelöscht. Neue DB-Vorgaben sind `team_delete_enabled=false`, `chat_writer_since=NULL`. Neue Gesamtbestätigungen benötigen die zusätzliche ausdrückliche UI-Freigabe `WORK_TEAM_DELETE_ENABLED`, den vorgeschalteten Writer `WORK_TEAM_CHAT_WRITES_TRACKED` sowie die bestehende Dateifunktion. Lesbare bestehende Quittungen überleben einen UI-Rollback. Der Worker benötigt weiterhin die unabhängig geprüfte Runtime und seine eigene Maschinenstrecke.

Vor einer späteren Aktivierung: heutige main sorgfältig integrieren; reale Proxy-/Handler-/Maschinenanmeldung-/Workerstrecke, private Buckets, tatsächlich eingesetztes SDK, tatsächliche Abwesenheitsantworten, bisherige Schreiber und deren Ende sowie Schema-/Rechtefingerabdruck prüfen. Das Setzen eines Zeitstempels ersetzt keinen Writerbeleg. Nicht-geklärte Kopien/Schreiber bleiben `review`. Die neuen öffentlichen Metadaten und Fremdschlüssel sind zusätzlich in die Schemafreigabe einbezogen, damit eine neue Kaskade nicht ungeprüft mitlöscht. Keine neue Account-Löschverbund-, Shots-, Push-, Team-Cloud- oder Native-Installation aus diesem Auftrag.

Die Vorschau behält die vorhandene Grenze von 2000 Datei-/Ordner-/Uploadidentitäten beziehungsweise Dateiversionen; ganze Teams begrenzen zusätzlich Nachrichten, Anhänge, Conversations und Chat-Schreibbelege auf jeweils 2000. Die beiden zuletzt genannten Mengen werden vor Conversation-Sperren, JSON-Aggregation und Zielauflösung begrenzt; auch archivierte leere Kanäle zählen. Größere Auswahlen werden ausdrücklich mit 413 abgewiesen, niemals still gekürzt. Eine skalierbare mehrstufige Inventarisierung darüber hinaus ist nicht implementiert. Legacy-/unklare Providerwriter brauchen belegte Betriebsprüfung; dieser Kandidat erfindet keine Retention oder automatische Freigabe.

## Unabhängige Gegenprüfung und korrigierter Nachfolger

Root hat im ersten eingefrorenen 35-Dateien-Snapshot zwei konkrete Lücken gefunden: unbeschränkte Conversation-/Writer-Aggregation und eine nach Annahme veränderte Conversation-Teamzuordnung. Zusätzlich wurde bei eigener Nachlese die fehlende Bindung des neuen Chat-Writer-Stichtags festgestellt. Fünf lokale Gegenfälle bestätigen die ursprünglichen Lücken gegen `850777db`: 2001 Conversations und 2001 Writer wurden zugelassen, eine ausgewählte Conversation konnte umgehängt werden, der Worker gab danach noch Providerziele aus und eine veränderte Writergrenze blieb unbemerkt. Das war ausschließlich synthetische lokale Prüfung, keine produktive Datenänderung.

Der Nachfolger ergänzt die Mengengrenzen, unveränderliche Conversation-/Channel-Zuordnungen nach Annahme sowie die erneute Prüfung des aktuellen kanonischen Parents vor Zielausgabe, Bestätigung und Metadatenabschluss. Die neuen Guards serialisieren an den Teamzeilen und erhalten die Zuordnung auch zwischen Worker-Zielausgabe und externem Storageaufruf. Ein gezielt unter Umgehung der Guards beschädigtes Fixture bleibt bei `review`; fremde Nachrichten und Testbytes bleiben erhalten. Die neuen Trigger sind im Schemafingerabdruck gebunden. Teamaufträge binden zusätzlich genau `chat_writer_since`; Datei-/Ordneraufträge behalten ihr bisheriges Format. Der eingefrorene native 5/8-Schlüssel-Vertrag und sämtliche Frontenddateien sind unverändert.

Alle 15 lokalen DB-Fälle einschließlich der fünf vorher roten Gegenfälle bestanden anschließend. Vorher-/Nachherlogs und das enge R2-Delta bleiben im gleichen Belegordner erhalten. Die unabhängige R2-Quellnachlese im Mac-APP-Root bestätigt die Korrektur aller drei konkreten Befunde und fand keinen weiteren engen Blocker im Delta; sie ist keine zusätzliche Ausführung der DB-Fälle. Die ursprünglichen Build-/Browserbelege bleiben historische Nachweise am ersten Kandidaten; der abschließende Nachfolgerbau wird separat unter `build-r2-*` gebunden.

Der vollständige R2-Next-/TypeScript-Build ist mit Exit0 nach222,26Sekunden bestanden; alle2126Eingaben blieben unverändert. Gegen den ersten Bau unterscheiden sich ausschließlich die SQLmigration und deren DB-Test. Sämtliche tatsächlich zuvor geprüften Browser-, API-, Sprach- und Designprodukteingaben sind bytegleich; die42Browserkonfigurationen wurden für diese reine SQLkorrektur nicht nochmals ausgeführt. Eigene abgeschlossene `.next/cache`-Dateien wurden erst danach entfernt; statische Ausgaben, Originalquellen und sämtliche Belege bleiben erhalten. Abschlusscommit und SHA-Bindungen stehen in `receipt-r2.safe.json` und `manifest-r2.safe.json` im Belegordner.

## Prüfung und offene Grenzen

Baseline: 41 bestehende Purge-/Reconcile-/API-Fälle. Erster Kandidat: zehn lokale PostgreSQL-Kompatibilitätsfälle mit tatsächlichen Migrationen, fünf HTTP-/Provider-/Writer-Fälle, 33 angrenzende API-Fälle und 48 Regressionsfälle bestanden. R2 erweitert die DB-Prüfung wie oben belegt auf15Fälle. Diese Gruppen überlappen; nicht als unabhängige Gesamtsumme darstellen. Die lokale DB läuft in PGlite mit einer Verbindung, keine Behauptung unabhängiger Mehrsitzungsrennen oder realer Supabase-Storagebytes.

42 Browserkonfigurationen: 34 Sprach-/Abbruchkonfigurationen plus acht engere Ablauf-, Mitglieds- und Leasefälle in Chromium/WebKit. Tatsächlich ausgeführt: AppChrome, Teamansicht, neuer Dialog, Formularhook/-Queue, Validatoren und frisch kompilierte gemeinsame CSS. Synthetisch: Konten, native Hülle, HTTP/DB-Antworten und lokale Fixturemedien. Geprüft: 320px, kurze 330px Höhe, helle/dunkle Flächen, mindestens 44px Bedienflächen, Abbrechen, gespeicherte Absicht vor POST, 202 ohne falschen Abschluss, verlorener ACK plus Neuladen ohne neuen POST, GET-Abschluss, Konto-/Leasewechsel. Beide deutschen Dialogvorschauen tatsächlich visuell gelesen. Die erste Browserrunde nutzte einen falschen Heading-Selektor; die echte bestehende Teamüberschrift ist kein Heading. Der Selektor wurde korrigiert, keine Produktänderung daraus abgeleitet.

Die Erhaltsprobe bindet den gleichen Uploader mit Profilbild, kanonischem privatem DM-Bildanhang, anderem Team-Bild und anderem Team-Dateieintrag. Synthetische Bytes/Metadaten und persönliche Formular-/Profilzuordnung bleiben identisch; die private Direktnachricht bleibt lesbar. Native lokale Archive wurden nicht geöffnet, verändert oder gelöscht.

Lint, 17 Sprachkataloge und 22 Designprüfungen bestanden. Der erste vollständige Next-/TypeScript-Build ist mit Exit 0 nach 205,36 Sekunden abgeschlossen; alle 2126 ursprünglichen Eingabedateien blieben unverändert. Auch die abschließenden 42 Browserkonfigurationen binden 2126 unveränderte Eingaben. Acht zusätzliche tatsächliche HTTP-Gegenproben bestätigen die getrennten Team-/Writer-Schalter, 202, falsche Objektbindung, Rechteabweisung und lesbare Quittung bei UI-Rollback. Commit und Abschlussmanifest stehen im separaten Abschlussbeleg. Echte Anmeldung, echte Storage-/Zwei-Konten-Bedienung, reale Mehrsitzungsrennen und iPhone sind damit nicht abgenommen. Der anschließend separat geprüfte native Quellenanschluss ist unten dokumentiert.

Alle Rohprüfungen einschließlich der ersten Fixturefehler (SQL-Alias-Konflikt, fehlender Gruppenbeitritt, künstliche Transaktionszeit beim DM-Lesetest, alter Storage-Stub und fehlender Test-Alias-Loader) bleiben unter `/srv/cinegenius/handoffs/20261203-team-delete/` erhalten. Gefundene SQL-Alias-Konflikte sind im Kandidaten korrigiert; Fixturekorrekturen wurden nicht als Produktfehler ausgegeben.

## Abgeschlossene Peerprüfung und getrennte native Vorbereitung

Der Serverproduktstand ist `ee8dd1b4569feae84680a4862e79bc57ff074a30`. Die abschließende unabhängige Mac-Root-Prüfung hat alle102Payloads,37Gitdateien,2126Baueingaben und den bytegleich regenerierten Gesamtpatch gebunden. Allein die bekannte LF/CRLF-Checkoutdarstellung von `mobile/android/gradlew.bat` ist getrennt berücksichtigt; der erste falsch gerichtete Prüfervergleich bleibt als historischer Prüfversuch erhalten. Keine erneute DB-/Browserausführung durch diesen Quellenabgleich behauptet. [Originaler Serverabschluss](test-reports/team-delete-20261203/receipt-r2.safe.json) und [unabhängige Schlussprüfung](test-reports/team-delete-20261203/mac-root-final-review-r2.safe.json) sind unverändert kopiert.

Der Mac-Root hat den tatsächlichen nativen Aufrufer getrennt implementiert: zwei Swiftdateien und35Sprachressourcen mit jeweils zwei neuen Texten, gegenüber der489-Eingaben-Basis. Der vollständige unsignierte iPhone-SDK-Bau ist bestanden, die42Corefälle und105Wirechecks sind mit ihren tatsächlichen Eingaben und Logs gebunden. Alle94Paketdateien,37ganze Basis-/Kandidatendateien und beide489-Maps wurden unabhängig nachgelesen; der Patch wurde bytegleich rekonstruiert. Die452übrigen Map-Einträge sind identisch, aber nicht als452separat übertragene ganze Dateien ausgegeben. Der alte strikte v2-Parser und der gefrorene5/8-Schlüssel-Serververtrag bleiben bytegleich.

Die native App behandelt `deleted` als eigenen terminalen Verlauf, schreibt beim ersten solchen Zustand das erforderliche Featuretag und liest alte v1-Journale weiterhin unverändert. `deleting` verändert den Auftrag nicht. Eine alte Löschquittung entfernt nur ihre genau passende frühere Bindung, keine neuere Version. Freigegeben werden ausschließlich abgeleitete Transportdateien; private Originale bleiben erhalten. Der Aufrufer startet nach eindeutigem `deleted` keinen automatischen erneuten Upload. Der Statusweg behandelt unaufgelöste Aufträge, keine automatische Hintergrundprüfung aller früher bestätigten Uploads. [Native Quellen- und Belegprüfung](test-reports/team-delete-20261203/native-peer-readback.safe.json).

Ein getrennter Mac-Hosttest führte außerdem die tatsächlichen `recoverConfirmed`-/`reconcile`-Methoden mit kontrollierter Netz-/Scopegrenze aus:22Assertions bestanden. Die unabhängige Nachlese bindet13Payloads und24Testeingaben, darunter21ganze Produktdateien an die489-Map; Methodeninhalt unverändert bis auf entfernten privaten Zugriff und ersetzten Client-Parametertyp. Fehlende Test-Enumlabels verursachten den ersten erhaltenen Testcompilefehler; nur der Test wurde korrigiert. Kein Produktdelta oder erneuter SDK-Bau. [Caller-Nachlese und genaue Grenzen](test-reports/team-delete-20261203/native-peer-caller-readback.safe.json). Diese Prüfgruppen überlappen und werden nicht zusammengerechnet.

Die vier sicheren Originalbelege samt [Hashmanifest](test-reports/team-delete-20261203/manifest.safe.json) sind Teil der separaten Kandidatenbranch `codex/app-team-delete-20261203`; vollständige ursprüngliche Quell-/Test-/SDK-Pakete bleiben im Server-Handoff. Die Nativeänderungen wurden nicht auf den älteren Server-Nativebaum angewandt. Echte WK-Anmeldung, unabhängige Netz-/Providerabläufe, UIKitbedienung und physisches iPhone bleiben separat offen. Installiert bleibtNative1.0(21); keine Signierung, Installation, Migration, Flagänderung oder Produktionsveröffentlichung aus diesem Sicherungsabschluss. Shots-Editor und dessen unbeantwortete Veröffentlichungsfrage bleiben ein eigener Auftrag.
