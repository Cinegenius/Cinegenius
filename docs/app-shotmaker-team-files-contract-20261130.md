# Shotmaker → interne Teams-Dateien: lesender Vertragsabgleich

Stand: 30. November 2026, 18:45–18:47 Uhr Europe/Berlin.

## Veröffentlicht oder vorbereitet

Beide .co-Adressen sind frisch READY auf `1d1899d3` /
`dpl_8GAYHzbcvvihusntSBqbADG2hAfe`. Dieser Gitbaum enthält `/api/work/teams`,
aber **keine** `/api/work/team-files`-Routen oder zugehörigen Dateimigrationen.
`WORK_TEAM_FILES_ENABLED` fehlt unter den 24 aktuellen Projekteinstellungen;
der Kandidat verlangt exakt `true`. Keine Werte entschlüsselt oder geändert.
Anonyme GETs auf Teams, Teamdateien und Uploadstatus liefern alle 401: Das
bestätigt den vorgelagerten Anmeldeschutz, nicht die Existenz der Dateirouten.

Dateivertrag unten: **unveröffentlichter Quellkandidat**, gelesen aus
`/srv/cinegenius/handoffs/20261127-work-permanent-delete-source-review`.
Zehn relevante Quell-/SQL-Dateien stimmen mit den letzten archivierten
Integrations-, Permanent-Delete- und Metadata-Scrub-Manifesten überein.
Die letzte SQL-Funktionsdefinition aus der dritten Migration wurde mitgelesen;
ältere Protokollnotizen sind kein Ersatz für diesen Quellenstand.
Keine neue Datenbank-/Storage-Prüfung, Migration, Aktivierung oder Geräteaktion.

## Additiver Native-v1-Konfigurationsanschluss · 30. November 2026

Nach dem integrierten Kandidaten `5cec77f9` zeigte der tatsächliche Native17-Leser einen vorgeschalteten Konfigurationsbedarf, der im alten Archivvertrag fehlte. Der separate neue Endpoint `GET /api/work/team-files/config?team=<kanonische UUID>` ergänzt ihn ohne Änderung des nativen Vertrauensmodells. `X-Team-Account` und frische Anmeldung sind erforderlich; der bestehende Dateiflag bleibt erforderlich/deaktiviert. Antwort mit exakt neun Feldern:

```text
{version:1, accountId, teamId, teamRevision, filesRevision,
 storageOrigin, bucket:'workspace-team-files',
 maxFileBytes:26214400, providerTokenSeconds:7200}
```

Konto/Team und beide positiven Revisionen stammen aus dem aktuellen kanonischen `workspace_team_files_v1`-Listenaufruf mit denselben aktiven Mitgliedschafts-/Kontosperren. Bucket/Größe/TTL stammen aus den gemeinsamen Konstanten. storageOrigin kommt ausschließlich aus derselben serverseitigen `NEXT_PUBLIC_SUPABASE_URL` wie der Storageclient: kanonischer HTTPS-Origin, optional abschließender `/`, ohne Zugangsdaten, Pfad, Suchparameter oder Fragment. Fehlend/ungültig bedeutet503, kein Ersatz aus Request, signierter URL oder Clientvorgabe. Keine signierten Tickets, Datei-/Ordnernamen oder Speichergeheimnisse in der Antwort. Alle Antworten verwenden die vorhandenen privaten/no-store-Header und lokalisierten Fehler.

Die nachfolgende Ordnerliste bleibt der bestehende GET-Listenweg. Native-v1 prüft dieselbe Konto-/Team-/Revisionspaarung; zwischenzeitliche Änderungen verlangen einen neuen konsistenten Lesevorgang, niemals ignorierte Revisionen. Der Endpoint erteilt keine Uploadrechte und ändert keine Daten. Er verwendet genau einen begrenzten bestehenden Listen-RPC statt eines zweiten Rechtesystems; dessen Ergebnisinhalte werden nicht mit ausgeliefert. Kein neues SQL, keine Flag-/Provideränderung. Sechs echte lokale HTTP-/SQL-Gegenproben bestanden; abschließender Build-/Commitbeleg im [Prüfbericht](test-reports/app-team-files-integration-2026-11-30.md). Echte Anmeldung, gehosteter Speicher und iPhone bleiben separat.

## Team und Ordner wählen

**Live-Teamvertrag:** `GET /api/work/teams` mit `X-Team-Account: <aktuelles Konto>`
liefert `{version:1,accountId,showInInbox,teams:[{id,name,revision,role,status}]}`.
Die Liste enthält aktive Mitgliedschaften **und Einladungen**. Nur `status:active`
als Ablageziel verwenden; Einladungen nicht automatisch annehmen.
`GET /api/work/teams?team=<UUID>` prüft die aktive Mitgliedschaft erneut.

**Vorbereiteter Dateivertrag:**
`GET /api/work/team-files?team=<UUID>&folder=<optionale UUID>&cursor=<optionale UUID>`
liefert `{version:1,accountId,teamId,teamRevision,filesRevision,role,folders,files,nextCursor}`.
Ohne `folder` sind Dateien aus allen erlaubten Ordnern enthalten.
Ordner: `{id,teamId,parentId,systemKey,name,revision,createdBy,trashedAt,live,usesSystemLabel}`.
Nur `live:true` auswählen. `parentId:null` ist die oberste Ebene; keine künstliche
Root-UUID. `systemKey:'plans'` ist der sprachunabhängige vorbereitete Planordner,
aber nie ein Ersatz für die echte zurückgegebene Ordner-ID.
`usesSystemLabel` steuert die Übersetzung; benutzervergebene Namen erhalten.
Maximal 200 Ordner, Tiefe 12; Dateien seitenweise 100, bis `nextCursor:null`.

## Ordner anlegen

`POST /api/work/team-files`, JSON (Kennungen unten sind Platzhalter):

```json
{
  "accountId": "<aktuelles Konto>",
  "action": "create_folder",
  "p": {
    "teamId": "<Team-UUID>",
    "teamRevision": 1,
    "key": "<stabiler Vorgangsschlüssel>",
    "parentId": null,
    "name": "Shotmaker"
  }
}
```

`parentId` muss ausdrücklich `null` oder die vorhandene UUID eines lebenden
Ordners desselben Teams sein. `teamRevision` frisch lesen, nicht auf 1 festlegen.
Keine separate `parentRevision` im Anlagevertrag. Der Server prüft den Parent
unter Team-Sperre und erzeugt die neue ID selbst. Antwort HTTP 200:
`{version:1,accountId,teamId,folderId}`. Danach Liste erneut lesen und die
bestätigte ID auswählen; die Antwort enthält keine neue Ordnerrevision.

Aktive Mitglieder dürfen Ordner anlegen und neue Dateien hochladen. Gemeinsame
Ordner nachträglich umbenennen/verschieben erfordert Adminrechte; fremde Dateien
ersetzen/verwalten ebenfalls. Eigene Dateien darf der Uploader verwalten.
Aktuelle Mitgliedschaft, Kontolösch-/Dateilöschsperren und Namenskonflikte werden
auch bei wiederholten Vorgängen geprüft. Lokale Rollen oder gleiche Namen
verleihen keine Serverrechte.

## Upload: reservieren → übertragen → bestätigen

Eine `initialize`-Action existiert nicht. Reservierung ist `action:'reserve'`
am selben POST-Endpunkt mit `accountId` und:

```text
p = {teamId, teamRevision, key, folderId, folderRevision,
     fileId:null, fileRevision:0, name, mime, size, sha256}
```

Neue Datei: `fileId:null`, `fileRevision:0`. Bewusster Ersatz: existierende
Datei-ID, aktuelle Dateirevision, gleicher Name und Ordner, Uploader/Adminrecht.
Name 1–160 Zeichen ohne Rand-Leerzeichen, Pfadtrenner, Steuer-/Bidi-Zeichen;
keine `.`/`..`. UUIDs kanonisch kleingeschrieben, Hash 64 kleine Hexzeichen über
die **exakten ausgewählten Exportbytes**; Größe 1–26.214.400 Byte (25 MiB).

Reservierung antwortet mit `{version:1,accountId,teamId,state:'pending',uploadId,
fileId,folderId,name,mime,size,sha256,commitUntil,storageUntil,upload}`;
`upload={signedUrl,path,token,bucket:'workspace-team-files',upsert:false,providerTokenSeconds:7200}`.
Der Client muss auch einen bereits bestätigten `state:'committed'` bei
Wiederholung akzeptieren. Keine vorzeitige Erfolgsmeldung bei `pending`.

Bestehender Client überträgt direkt per `PUT` an die exakt geprüfte `signedUrl`:
rohe Exportbytes, `Content-Type:mime`, `cache-control:max-age=0`, `x-upsert:false`,
ohne App-Cookies an Storage. Nur konfigurierte HTTPS-Storage-Origin, exakt
`/storage/v1/object/upload/sign/workspace-team-files/<teamId>/<uploadId>/original`
und allein `token` als Query zulassen. Bestätigung enthält
`Key:'workspace-team-files/<teamId>/<uploadId>/original'`. Tokens/URLs nur im
Arbeitsspeicher; nie in gespeicherte Shotmaker-Ziele, Logs oder Entwürfe schreiben.

Anschließend `POST /api/work/team-files/uploads`:
`{accountId,teamId,uploadId,action:'commit',key:<eigener stabiler Commit-Schlüssel>}`.
Server prüft Originalgröße, Hash und Inhalt; vor Sichtbarkeit nochmals aktuelle
Mitgliedschaft, Sitzung, Ordner-/Dateirevision und Löschsperren.
Antwort: `{version:1,accountId,teamId,state:'committed',uploadId,committedVersionId,file}`.
`file={id,teamId,folderId,name,revision,versionId,mime,size,sha256,uploadedBy,updatedAt,trashedAt}`.
`committedVersionId` bestätigt genau diesen Upload; `file.versionId` kann nach
einer späteren fremden Änderung bereits einen neueren Kopf darstellen.

Bei unklarem Ausgang dieselbe Reservierung prüfen:
`GET /api/work/team-files/uploads?team=<teamId>&id=<uploadId>`.
Nicht automatisch neue Reservierungen oder Duplikate anlegen. Ein erneutes
Ticket für denselben Vorgang ist ein POST mit `action:'ticket'`, `accountId`,
`teamId`, `uploadId`. Die App-Reservierung gilt 15 Minuten und nur in derselben
Clerk-Sitzung; ein neuer Login kann sie nicht übernehmen. Das Storage-Ticket
hat separat zwei Stunden Gültigkeit und ist nach Rechteentzug nicht sofort
widerrufbar; es erlaubt dann weiterhin nur Ablage am einzelnen Stagingpfad,
keinen Lesezugriff oder Commit. Kein Hintergrund-/Resume-Upload implementiert.

## Dateiformat und native Verknüpfung

Akzeptiert: PDF, JPG/JPEG, PNG, WebP, UTF-8-TXT/CSV, DOCX und XLSX mit passendem
MIME/Inhaltscheck. **Keine** JSON-/ZIP-/USDZ-/HEIC- oder editierbaren nativen
Floor-/Shotpakete. Für den vorhandenen Vertrag: Plan als PDF/Bild und Shotliste
als PDF/CSV exportieren. Kein proprietäres Paket durch Umbenennen einschleusen.

Vorschlag für die neue native Zielreferenz, **kein bestehender API-Datentyp**:
kontogebunden `{accountId,teamId,folderId}`, Namen nur als Anzeige. Vor jedem
bewussten Übertragen Team/Ordner/Rechte/Revisionen frisch prüfen und nur die
gewählten Pläne/Shotlisten exportieren. Keine automatische Übernahme privater
Archive oder aller Varianten. Bestehende Grundrissreferenz und Shotvarianten
bleiben lokale native Daten. Gespeichertes Ziel bedeutet nicht erfolgreiche
Cloudübertragung. Der Live-Stand kann diese Übertragung derzeit nicht ausführen.

## Gemeinsame HTTP-Grenzen und Belege

Alle Dateianfragen: aktuelle Clerk-Sitzung plus `X-Team-Account`; POST zusätzlich
gleiches `accountId` und exakte eigene `Origin`. `Sec-Fetch-Site` darf nur
`same-origin`, `none` oder fehlen. Antwortbindung `version/accountId/teamId`
prüfen und späte Antworten nach Konto-/Team-/Sitzungswechsel verwerfen.
Vorgangsschlüssel 8–128 Zeichen `[A-Za-z0-9_-]`; gleiche Aktion nach unklarer
Übertragung mit gleichem Schlüssel und unverändertem Payload/Sitzung fortsetzen.
Konflikte 409, fehlende Rechte 403/404, abgelaufene Reservierung 410, Größen-/
Kontingentgrenze 413, Rate 429, deaktiviert/Backendfehler 503. Keine blinden Retries.

Dies ist ein Quell-/Manifest-/Produktionszuordnungsabgleich, kein neuer Upload-,
Datenbank-, Browser-, Login- oder Gerätetest. Frühere Kandidatentests werden
nicht als neu bestanden ausgegeben. Keine fremden Teamdateien gelesen.
Belege: `/srv/cinegenius/handoffs/20261130-shotmaker-team-files-contract/` mit
`production-current.safe.json`, `candidate-source-binding.safe.json` und
`anonymous-http.safe.json`. Native17, TestFlight, Diagnosekandidat `7b7d6964`
und sämtliche Aktivierungsgrenzen bleiben unverändert.


## Gezielter Integrationsnachtrag: lesender Reconcile-v2

Der gezielte Serverkandidat integriert inzwischen den vollständigen erforderlichen Verbund; noch keine Veröffentlichung oder Aktivierung. Zwei zusätzliche SQL-Gegenproben belegen ausdrücklich die v1-Grenzen: ursprüngliche committedVersionId zusammen mit neuerem Dateikopf sowie404 bei neuer Clerk-Sitzung für alte Reservierungen. Native-v1 muss beides weiterhin geschlossen behandeln. Der [additive v2-Vertrag](app-team-files-reconcile-20261130.md) ergänzt ausschließlich ein an aktuelles Konto/aktive Teamrechte gebundenes Lesen der ursprünglichen Reservierung und Version. Keine neue Sitzung erhält alte PUT-/Commitrechte; unbekannte Belege bleiben unbekannt. NotCommitted benötigt positive Bereinigung und eine irreversible Commit-Sperre. Der neue Mac-Client und reale Transfers bleiben getrennt zu prüfen. [Integrationsstand und vollständige Abhängigkeiten](app-team-files-integration-20261130.md).
