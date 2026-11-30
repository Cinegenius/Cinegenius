# Teamdateien: lesender Statusvertrag v2

30. November 2026. Additiver Implementierungsvertrag, noch nicht veröffentlicht, angewandt oder aktiviert. Native17 und alle bisherigen v1-Endpunkte bleiben erhalten. Der neue Native-Client darf erst gegen den gebundenen und geprüften Nachweis angeschlossen werden.

## Warum v1 nicht genügt

Zwei echte lokale SQL-Gegenproben reproduzieren die Grenzen: Nach verlorenem Commit-ACK und einer fremden neuen Dateiversion liefert v1 die ursprüngliche committedVersionId zusammen mit dem aktuellen Dateikopf. Eine neue Clerk-Sitzung desselben Kontos erhält für alte pending/PUT/committed-Reservierungen404. Beides bleibt für den strikten alten Leser abgewiesen; daraus niemals Erfolg oder Nichtübertragung ableiten.

## HTTP und Authentifizierung

`POST /api/work/team-files/uploads/reconcile`, ausschließlich lesend. Body:

```json
{"version":2,"accountId":"current-account","teamId":"uuid","requestKey":"original-reserve-key","uploadId":null}
```

`uploadId` ist null, wenn die Reservierungsantwort verloren ging, andernfalls die ursprüngliche UUID. requestKey ist immer der gespeicherte Reserve-Schlüssel, nicht der spätere Commit-Schlüssel. Keine Anfrageparameter mit privaten Namen/Dateien. Header: frische Clerk-Sitzung, `X-Team-Account`, eigener `Origin`; vorhandene Sec-Fetch-Site-, Größen- und Ratenprüfung. Beide Serverflags müssen explizittrue sein: `WORK_TEAM_FILES_ENABLED`, `WORK_TEAM_FILES_RECONCILE_V2_ENABLED`. Keine Clientflags als Rechtequelle.

Die RPC `workspace_team_file_reconcile_v2(p_actor text,p_session_hash text,p jsonb)` ist ausschließlich service_role zugänglich. Konto-Löschsperre, gemeinsame Konto-/Teamlocks, aktuelles aktives Team und bestehende Purge-Sperren gelten. Der Besitzer der Reservierung muss das aktuelle Konto sein; Team-Admins dürfen keine fremden Transferbelege lesen. Die aktuelle Sitzung wird validiert, aber für diesen lesenden Weg nicht mit dem historischen session_hash gleichgesetzt. Es entstehen keine Upload-, Ticket-, Commit-, Download- oder Ersatzrechte.

## Antwort, geschlossen und ohne Speicherpfade

Alle erfolgreichen Antworten haben exakt diese Felder:

```json
{"version":2,"kind":"team_file_reconcile","readOnly":true,"accountId":"current-account","teamId":"uuid","requestKey":"original-reserve-key","uploadId":null,"state":"unresolved","intent":null,"proof":null}
```

Für eine bekannte Reservierung ist intent ein Objekt mit exakt `folderId`, `fileId`, `versionId`, `name`, `mime`, `size`, `sha256`, `folderRevision`, `fileRevision`. Es beschreibt die ursprüngliche Reservierung, niemals den aktuellen Dateikopf. fileRevision0 bedeutet eine ursprünglich neue Datei. Alle IDs sind wie in v1 UUIDs mit kleinen Hexzeichen, Hash ist64kleine Hexzeichen, size1–26214400, folderRevision mindestens1, fileRevision mindestens0. Der Native-Client gleicht sämtliche bekannten eigenen Eingaben und IDs ab; fehlende lokale Upload-/Version-IDs dürfen nur aus diesem an den gespeicherten Reserve-Schlüssel gebundenen Beleg ergänzt werden.

| state | intent / proof | Bedeutung |
| --- | --- | --- |
| unresolved | beide null; uploadId entspricht der Anfrage | Kein belastbarer Beleg. Auch bei nicht gefundenem Schlüssel niemals terminal. |
| pending | ursprüngliches intent; proof null | Reservierung bekannt, aber kein terminaler Nachweis. Auch abgelaufene, noch nicht sicher bereinigte Übertragungen bleiben so. |
| committed | ursprüngliches intent; proof exakt `{versionId,committedAt}` | Gespeicherte ursprüngliche Version stimmt mit Reservierung, Eigentümer, Datei, Team, MIME, Größe und Hash überein; unabhängig von einer neueren Kopfversion. Keine aktuelle Downloadberechtigung und keine Aussage über weitere Änderungen. |
| notCommitted | ursprüngliches intent; proof exakt `{closedAt,commitUntil,storageUntil}` | Bekannte uncommittete Reservierung wurde nach beiden Fristen positiv bereinigt, hat keine Version, keinen offenen/ungeklärten Bildwriter und keine verbliebenen Storage-Katalogobjekte. Die zusätzliche Commit-Sperre verhindert einen späteren Commit. Kein Schluss aus404 oder bloßem Metadatenfehlen. |

Zeitwerte sind gültige ISO-Datumszeiten. Bei notCommitted liegt closedAt nach commitUntil und storageUntil. Ein gelöschter/purgegesperrter oder widersprüchlicher Originalbeleg ist kein committed. Statusfehler verwenden die bisherigen lokalisierten v1-Fehlerhüllen und private/no-store-Header; sie sind niemals v2-Erfolgsbelege. Keine Pfade, Tokens, historische Sessionhashes oder fremde Metadaten zurückgeben.

## Persistenz und Grenzen

Keine neue Belegtabelle und keine zusätzliche Aufbewahrungsfrist. Bereits bestehende Reservierungs-/Versionsdaten bleiben in ihrem geprüften Löschverbund. Bereits gelöschte Belege oder eine nie angekommenene Reservierung bleiben unresolved; ein späterer expliziter Stornovertrag wäre ein eigener schreibender Umfang. Die lesende Abfrage erzeugt keine Ersatzreservierung und erneuert keine Lease. Bei Rechteverlust nichts anzeigen und den lokalen unbekannten Auftrag erhalten. V2 ist keine Lockerung des alten sharedWire-Lesers.

Pflichtgegenproben: verlorener Reserve-/Commit-ACK, fremder neuer Kopf, Neuanmeldung desselben Kontos, fremdes Konto/Team, entfernte Mitgliedschaft, Purge/Kontolöschung, offene Writer, fehlende Version, Storage-Rest, positive Bereinigung mit anschließend abgewiesenem Commit, unveränderliche v1-Sitzungsprüfung sowie geschlossene HTTP-Antwortvalidierung. Nur synthetische Daten; echte Anmeldung, Provider-Speicher und iPhone bleiben gesondert.
