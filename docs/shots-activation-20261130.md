# Shots: getrennte Aktivierung und Betrieb

Ursprünglicher Vertragsstand: 30. November 2026. Den aktuellen Veröffentlichungs-
und Aktivierungsstatus vom 2. Dezember 2026 beschreibt der [Rolloutnachweis](app-shots-activation-20261202.md).
Die menschliche Entscheidung lautet: 24 Stunden sichtbar, eigene Fotos und Videos
danach privat behalten. Der ältere 30-Stunden-Entwurf ist keine Freigabe zum Löschen.
Quellumfang und Prüfgrenzen: [Prüfbericht](test-reports/shots-readiness-2026-11-30.md).

## Voraussetzungen vor einem gesondert beauftragten Livegang

1. Den aktuellen Produktionskatalog erneut nur lesend prüfen. Der bisherige Beleg
   `catalog.safe.json` im Handoff `20261130-shots-readiness` zeigt kein Shots-Schema,
   keine RPC, keinen Bucket und null Objekte. Daraus keine spätere Leere ableiten.
   Reports-Constraint, vorhandene Tabellenrechte, Block-RPC, Admin-Audit und die
   privaten Homies-/Ghost-Spalten gegen die beiden gezielten Migrationen prüfen.
   Das fehlende historische Migrationsregister nicht pauschal auffüllen.
2. Vor abhängigen Account-/Webhook-Routen müssen die genaue Basis
   `20261118231930_shots_ephemeral_v1.sql` und anschließend
   `20261130195935_shots_private_archive_v2.sql` angewandt und nachgeprüft werden.
   Nicht den gesamten unbekannten Migrationsordner ausrollen. Die Basis allein
   hat die alte Löschsemantik; zwischen Basis und v2 keinen Worker aktivieren.
   Beide Konfigurationsschalter bleiben bis zur vollständigen Prüfung aus.
3. `shots-ephemeral-v1` ist privat, maximal 3 MiB pro Objekt, nur WebP und MP4.
   Restriktive Storage-Regel und Reports-Regel sowie alle Funktions-/Tabellenrechte
   nachprüfen: kein direkter anonymer oder angemeldeter Zugriff. Nur die eigene
   Server-RPC erhält Service-Rechte. Keine öffentlichen oder signierten Medienlinks
   als Ersatz für die kontogeprüften Medienrouten.
4. Dependenten Webstand ausschließlich über sauberes `main = origin/main`, richtige
   Projektidentität und `npm run deploy:production` veröffentlichen. Der Hook
   `eraseShotsForAccount` ist auch bei ausgeschalteter Veröffentlichung erforderlich:
   fehlendes Schema oder unklarer ACK stoppt die Accountlöschung vor Clerk.
   Der spätere zentrale Account-Erasure-Verbund wird gesondert integriert; dieser
   Kandidat beweist keine vollständige Löschung aller bisherigen Kontodaten.
5. Bei Clerk die bereits signierte Webhookstrecke auf das tatsächlich abonnierte
   Ereignis `user.deleted` prüfen. Keine Konten zu Testzwecken produktiv löschen.
   Code und synthetische Signaturtests ersetzen keinen Nachweis der Subscription.
6. Den vorhandenen `CRON_SECRET` erhalten und nicht exportieren. Den tatsächlich
   geplanten `GET /api/cron/shots-cleanup` einschließlich Proxy, eigener Geheimnisprüfung,
   Handler und Worker prüfen. Die echte Scheduler-Ausführung ist an Deployment und
   Datenbankabschluss zu binden. Der alternative interne POST ersetzt diesen Nachweis
   nicht. Vor Freischaltung müssen Private-Bucket-Prüfung, beide Cleanup-Phasen,
   tatsächliche Storage-Abwesenheit und DB-Abschluss passen. Der interne Health-Handler
   hat zusätzlich seine eigene Geheimnisprüfung; seine direkte HEAD-Antwort ist 405,
   externe anonyme Aufrufe werden bereits davor vom normalen Proxy mit 401 abgewiesen.
7. Erst mit gesonderter Aktivierungsfreigabe `SHOTS_CLEANUP_CRON_ENABLED=true` und
   die beiden gezielten DB-Schalter `enabled`/`cleanup_ready` aktivieren. Der bestehende
   Fünf-Minuten-Zeitplan bleibt erhalten. HTTP 200 mit `status: disabled` ist **kein**
   Arbeitsnachweis. Health muss `publishReady: true` liefern; danach echte frische
   Scheduler-Erfolge und eine kontrollierte Geräte-/Zwei-Konten-Abnahme beobachten.

## Fehler, Abschaltung und Retention

- Ein alter/fehlender Worker-Nachweis nach zehn Minuten oder eine fällige/fehlgeschlagene
  Bereinigung sperrt neue Veröffentlichungen. Vorhandene erlaubte Medien bleiben bei
  bloßem Workerfehler lesbar. Die Meldung bleibt wiederholbar; kein zweiter Post wird
  zur automatischen Reparatur erzeugt.
- Die globale DB-Konfiguration `enabled=false` oder `cleanup_ready=false` sperrt
  auch das Lesen des privaten Archivs. Das ist eine vollständige Notabschaltung,
  kein reiner Upload-Schalter. Sie löscht keine Medien. Worker nicht als normale
  Upload-Pause abschalten: explizite Löschungen müssen weiter abgearbeitet werden.
- Niemals zur v1-Löschfunktion zurückrollen. Bei Rücknahme v2-Retention, geschlossene
  Requests, Lösch-/Nachprüfaufträge und Account-Sperrbelege erhalten. Kein Bucket-Drop
  und kein Löschen veröffentlichter Medien allein wegen öffentlichem Ablauf.
- Pro Lauf höchstens fünf Löschungen plus fünf Nachprüfungen, maximal drei gleichzeitig.
  Upload-Lease plus Sicherheitsabstand verhindern ein Rennen mit noch laufenden Uploads.
  Nach unbekanntem Storage-ACK beide kanonischen Objekte auf echte Abwesenheit prüfen.
  Nachprüfungen nach fünf Minuten, einer Stunde und weiteren 24 Stunden behandeln
  verspätete Objekte. Netzwerk-Timeout allein beweist keinen physisch gestoppten Upload.
- Öffentlich 24 Stunden, privat bis bewusster Löschung oder Kontolöschung. Höchstens
  200 gespeicherte Shots / 100 MiB je Konto, zusätzlich sechs aktive / 12 MiB.
  Kapazitätsgrenzen führen zu einer Meldung, niemals zum stillen Löschen alter Inhalte.
  Der Archivclient kann alle 200 erreichen; Öffentlichkeit bleibt auf 120 geladenen
  Elementen begrenzt. Konten- und Sitzungswechsel verwerfen alte UI-Antworten.
- Die Wiederherstellung hält im Tab nur Konto-/Sitzungskennung, Request-ID und Zeit,
  keine Tokens, Medien oder Dateiobjekte. Maximal 48 Stunden; ein fehlender Receipt
  ist kein Löschauftrag. Abbrechen verwirft einen vorbereiteten Upload, erhält aber
  eine bereits erfolgreiche Veröffentlichung bei verlorenem ACK.

## Videos und Moderation

Videos sind ein begrenzter Import: H.264 in nicht fragmentiertem MP4, optional AAC,
maximal 60 Sekunden/1600 Pixel; Video und Vorschaubild zusammen maximal 3 MiB.
Kein automatisches MOV-/HEVC-Transcoding, kein neuer Anbieter. Lokale Decodierung
erzeugt das Poster; serverseitige Boxprüfung entfernt unterstützte Metadaten ohne
Sample-Offsets zu ändern. Das ist kein vollständiger Codec- oder Inhaltsfilter.

Melden setzt aktuelle Leseberechtigung voraus. Ein konkreter offener Bericht erlaubt
einem aktuellen CineGenius-Admin die geschützte Ansicht und eine begründete,
revisionsgebundene Aus-/Einblendung. Kein allgemeiner Adminbrowser für Privatarchive.
Moderation löscht das eigene Archiv nicht. Bericht abschließen und Inhalt ausblenden
sind unterschiedliche Aktionen. Blockieren nutzt die bestehenden Mitgliedsregeln.

Betriebliche Reaktionszeiten, zuständige Moderation, Inhaltsfilter und Store-Abnahme
sind separat offen. Die eingebauten Buttons sind keine pauschale App-Store-Freigabe.
Native Shotmaker-Dateien, Kamera-/Mikrofonrechte und Geräteinstallationen bleiben
beim App-Auftrag. Gmail, Teamdateien und Push werden hier nicht aktiviert.
