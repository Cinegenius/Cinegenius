# Account-/Team-Löschabschluss · 3. Dezember 2026

Separater unveröffentlichter Nachfolger auf `codex/app-erasure-closure-20261203`, Basis `1fd3a24a`. Keine Änderung am veröffentlichten ersten App-Teil `77864685`, keine Migration, Aktivierung oder Produktionslöschung. Zwei tatsächliche SDK-Gegenfälle waren vor der Korrektur rot. 65 gezielte Storage-/Löschfälle und der überlappende 87er Account-/Cronlauf bestehen; keine Zahlen addieren. Der vollständige TypeScript-Lauf ohne inkrementellen Cache ist bestanden; die vier gebundenen Worker-/Test-/Helper-/SDK-Eingaben sind unverändert. Originale: `/srv/cinegenius/handoffs/20261203-app-erasure-closure/`.

## Folgevertrag: aktive Entfernung, offener Dienstleisterabschluss und Restore-Sperre

Entwurf zur technischen Nachlese. Keine Produktionsfreigabe durch dieses Dokument; die menschliche Freigabe ist bereits vorhanden. Keine Frist erfinden, keine Sicherung des gelöschten Inhalts anlegen und keine Meins-Originale entfernen.

## Nachgewiesene Fehler und feste Grenzen

Die installierte Storage-SDK-Version liefert bei HEAD-Abwesenheit data=false mit Error. Der bisherige Account-Team-Worker verlangte gleichzeitig error=null und konnte deshalb keine normale Entfernung bestätigen. Zwei Tests mit dem tatsächlichen SDK und synthetischen Fetch-Antworten reproduzieren den Fehler. Der enge Nachfolger nutzt metadata GET/info am unveränderten Manifestpfad und den vorhandenen teamStorageAbsence-Prüfer. Allgemeine 400/404, Bucket-not-found, fehlende Felder, vorhandene Objekte oder Zeitüberschreitungen bestätigen nichts. Lease/Konto/Pfad/Revision/Batch/75s-Gesamtbudget und bisherige Behandlung eines unbekannten Remove-ACK bleiben erhalten. Kein echter Provideraufruf in diesen Tests.

## Benötigte Trennung im Accountvertrag

1. Aktiver Betrieb bleibt an aktuelle, befristete Betriebsfreigabe, aktuelle Schema-/Writerprüfung und unabhängig bestätigten Restore-Sperrbeleg gebunden. Fehlende Provider-Endfristen dürfen diese Sicherheitsbedingungen nicht ersetzen.
2. Abschlussfähigkeit wird getrennt geführt. Nicht belegte backup/provider-Fristen bleiben NULL/unbekannt; NULL ist niemals null Tage. PostgreSQL greatest ignoriert NULL: alle bestehenden greatest-Friststellen benötigen deshalb eine ausdrückliche Vollständigkeitsprüfung.
3. Bei unbekanntem Abschluss kann eine tatsächlich abgeschlossene aktive Bereinigung als waiting/provider_review bestehen bleiben. Keine completed-Meldung, keine Schlussmail, keine Löschung der Wiederholungssperre oder Beweismittel allein durch Zeitablauf. Bestehende wirksame Konto-/Team-Sperren bleiben erhalten.
4. Eine später belegte Providerentscheidung gilt unter aktueller Policyrevision; längere Fristen dürfen nie verkürzt werden. Entzug/Ablauf der Abschlussfreigabe entwertet auch bereits geclaimte Schlussmeldungen. Die vollständige aktuelle Bestandsprüfung läuft vor jeder Schlussmeldung erneut.
5. Bestehende mailActive verspricht bereits geprüfte Fristen und eine weitere Nachricht. Bei unbekannter Retention ist sie unzutreffend. Ein eigener ehrlicher Status benötigt alle17 Kataloge und getrennte Zustell-Idempotenz; die bestehende complete-Mail bleibt nur für tatsächlichen Abschluss. Keine produktiven Testmails.
6. Alle neuen Einstellungen starten deaktiviert. Bestehende v1/native-Verträge bleiben unverändert. Admin-API, UI und SQL müssen unbekannt/0 getrennt transportieren; keine bloße SQL-Constraintlockerung.

## Unabhängiger minimaler Sperrbestand

Ein periodischer Export NACH Annahme reicht nicht: Zwischen Annahme und Export könnte ein alter Datenbankzustand gelöschte Texte oder Rechte wieder sichtbar machen. Der maßgebliche Bestand muss außerhalb des wiederhergestellten DB-Zustands liegen und vor einer endgültigen Annahme dauerhaft bestätigt sein.

Vorbereitung bindet unveränderliche Vorgangs-ID, Typ, Konto/Team, minimalen bestätigten Umfang, Scope-/Revisionsdigest und Schema-/Writerstand. Keine Fotos, Dateiinhalte, Namen oder Chattexte im Journal. Externe Aufnahme muss dauerhaft geschrieben und unabhängig zurückgelesen sein; unbekannte Antwort hält Annahme/Abschluss offen. SQL akzeptiert anschließend nur denselben aktuellen Konto-/Sitzungs-/Admin-/Scopevertrag. Eine verwaiste Voraufnahme darf beim Restore sperren, niemals ungeprüft Inhalte endgültig löschen.

Der Restoreweg bleibt standardmäßig für Leseverkehr und Worker geschlossen, bis aktuelle externe Sperren auf den alten DB-Zustand angewandt und nachgeprüft wurden. Fehlendes/veraltetes/abgeschnittenes Journal, falsche Projektidentität, Lücken, Digestabweichungen und offene Vorgänge verhindern Öffnen. Wiederholung ist idempotent; fremde Teams, Direktnachrichten und private Meins-Originale bleiben erhalten. Kein stiller Timer entsperrt. Der konkrete Transport und die unabhängige dauerhafte Ablage müssen vor Aktivierung vorhanden und getestet sein; ein lokales Musterjournal ist kein Produktionsbeleg.

## Gegenproben vor Freischaltung

Unbekannte Fristen; eine bekannte/eine unbekannte; explizit belegte0; längere spätere Frist; erneutes Unbekanntwerden nach Lease; Policyablauf während Cleanup/Notice; späte Writer; fehlender/alter/falscher Journal-ACK; konkurrierende Bestätigung; Timeout nach Append; verwaiste Vorbereitung; Restore aus Zustand vor Account-/Team-/Ordner-/Dateilöschung; Journal fehlt/abgeschnitten/veraltet; fremde Nutzdaten/Meins unverändert; keine Abschlussmail/Receiptlöschung ohne aktuellen vollständigen Nachweis. Servicefälle brauchen den getrennten WEB-Anschluss, insbesondere requester_id/assigned_to und fremde Conversation-Cascades.

## Native Nachlese am eingefrorenen R5/22-Vertrag

Der Mac-Owner hat den Entwurf gegen die tatsächlichen Quellen geprüft. Hier sind die beiden archivierten Verbraucher zusätzlich bytegleich an die489er-Native22-Quellmap gebunden. `WorkplaceTeamDocumentTransfer.reconcile` übergibt ausschließlich ein validiertes `deleted` an `TeamWorkTransferJournal.closedAfterDeletion`. Dieser Abschluss setzt den Jobzustand, entfernt nur seine exakt passende Remote-Bindung und gibt die private Journal-Exportkopie frei. Das ist keine Löschung des unabhängigen Meins-Originals.

Daraus folgen verbindliche Implementierungsgrenzen:

- Externe Intent-ID ausschließlich serverintern an vorhandenen bestätigten requestKey, kanonischen Umfang, Revision und Digest binden. Keine neuen Felder oder Zustände in die geschlossene fünfteilige Disposition-Anfrage, achtteilige Antwort oder Reconcile-v2-Hülle einführen.
- Vor externer Aufnahme die aktuellen Rechte und den kanonischen Umfang prüfen. Sonst könnte bereits eine verwaiste unberechtigte Vorbereitung fremde Inhalte beim Restore sperren. Nach unabhängig dauerhaft bestätigter Aufnahme dieselben aktuellen Konto-/Sitzungs-/Admin-/Umfangs-/Writerbedingungen erneut prüfen.
- Keine Datenbank- oder native Dateisystemsperre über einen externen await halten. Eine verwaiste zuvor berechtigte Aufnahme kann eng gegen Restore absichern, aber weder aktive Löschung noch eine Erfolgsanzeige erlauben.
- HTTP202 erst nach wirklicher Datenbankannahme. Eine Voraufnahme, verlorene Antwort, aktive Sperre oder unbekannte Provider-Retention darf nie zu disposition=deleted führen. Bis zum nach unverändertem Vertrag bewiesenen ursprünglichen Purgeabschluss bleibt deleting/unresolved. Auch notCommitted darf daraus nicht abgeleitet werden.
- Der globale Account-/Dienstleisterabschluss bleibt davon getrennt. Eine geänderte Bedeutung von deleted wäre ein neuer Vertrag und dürfte nicht durch eine bloße Zustandszuordnung verborgen werden.

Weitere Pflichtgegenfälle: unberechtigte Voraufnahme, fremdes Konto, alte Sitzung, geänderter Umfang während externem Schreiben, LostACK und idempotenter gleicherKey+Digest, unbekannte Antwort, konkurrierende Bestätigung sowie Receiptbereinigung vor tatsächlichem Abschluss. Diese Ergänzung ist Quellen-/Vertragsprüfung, keine implementierte externe Journalverbindung oder Geräte-/Providerabnahme.

## Native22: Installationsabschluss unabhängig gebunden, gemeinsame Oberfläche weiterhin offen

Die25 Originalpayloads des `installation-closeout-r1`-Pakets sind hier vollständig byte-/hashgeprüft, Manifest `354fa4b01d25204f3fc0b89a42e26734d8d8f599db8b36c3419489046ec0ce48`. Neun gemeinsame Vorbereitungsdateien, das tatsächlich ausgeführte Launcherskript, unveränderter Originalstartbeleg und frischer Mac-Signaturprüfer passen zur eingefrorenen Vorbereitung; der frische Signaturbeleg ändert ausschließlich seinen Zeitstempel. Menschliche Bestätigung, Quellen-/Archiv-/Runtimebindungen und zeitliche Reihenfolge sind geprüft.

Installation21→22 am3.Dezember15:48:03Europe/Berlin perKabel,277 Dateien in sieben Ordnern und14 Grundrissarchive vor dem ersten Agentenstart unverändert. Normaler Start15:48:21–23 mit Apple-Bestätigung und exaktem laufenden Prozess belegt. Keine neue Geräteabfrage oder Datenneuvergleich nach Nutzungsbeginn von hier.

Originalstartbeleg mit statischem Label21 bleibt erhalten. Der gesonderte korrigierte Beleg ändert nur build22 und ergänzt die transparente Herkunftskorrektur aus dem zuvor gespeicherten Appleinventar; ursprüngliche Startdaten bleiben unverändert. Der künftige Launcherpatch ändert genau dieses eine Ausgabelabel und ist nicht erneut ausgeführt worden. Private Appleinventarbytes wurden nicht übertragen; Linux behauptet keine unabhängige Apple-Kryptografie oder physische Bedienprüfung.

Servernachbeleg: `/srv/cinegenius/handoffs/20261203-native22-unified-work/independent-installation-readback.safe.json`, SHA256 `f2c2d6721728983acb3f27d77d87dc01ee8c2d9e55dd56511844a8626c91014d`. Die tatsächliche Nutzergegenprobe zur gemeinsamen Work-/News-Oberfläche bleibt ausdrücklich **nicht abgenommen**. Keine neue UI-/Server-/Teamaktivierung aus diesem Installationsnachweis.

## Historie: Native22 vor Eintreffen der Originale

Der Mac meldet nach aktueller menschlicher Home-Bestätigung Installation22 und normalen Start mit277 unveränderten Dateien in sieben Ordnern und14 erhaltenen Grundrissarchiven. Der originale Nutzerverlauf wurde hier gelesen; die abschließenden Installationsdateien sind noch nicht übertragen. Ein statisches Startbeleglabel nennt irrtümlich21, während die tatsächlichen Geräte-/Installationswächter22 verlangen. Der Quellenbefund ist unabhängig bestätigt. Unsere frühere Rekonstruktion der Helfersubstitutionen erkannte diesen Ausgabelabelwiderspruch nicht. Ursprüngliches Skript und Beleg bleiben erhalten; der Mac liefert eine gesonderte Korrektur aus bereits erfassten Apple-Daten, ohne erneute Geräteaktion.

Die frische Nutzergegenprobe vom3.Dezember15:50Europe/Berlin (IMG_9325.PNG/Work gegen IMG_9323.PNG/News) lehnt den gemeinsamen App-Rahmen als noch nicht erreicht ab: eigenes Menü, andere Verankerung/Größe/Schrift/Icons und fehlendes Profilbild. Dies ist kein bestandener physischer UX-Test. Native UI-Arbeit bleibt beim Mac-Owner; Work soll denselben Kopf, dasselbe Profilmenü und dieselbe Fußleiste als gleichrangiger Hauptbereich verwenden. Hier keine parallele UI- oder Serverreleaseänderung. Team-/Accountfunktionen weiterhin unaktiviert.

## Unabhängige Nachprüfung und neuer Länderanschluss

WEB hat die vier exakten Fixeingaben aus `e923d627` unabhängig übernommen und geprüft:45/45gezielte Fälle bestanden; kein konkreter statischer Blocker am engen Storage-Fix. Der Log `/srv/cinegenius/handoffs/20261203-country-admin/peer-storage-review.log` ist hier nachgelesen. `storage-fix.patch` bleibt SHA256 `ad117451611963ac0b2dfb5ab72cf9503498d197bd9801e7ac79924b07eba1d2`. Das bestätigt SDK-/Kontrollfluss mit synthetischen Antworten, keine echte Providerentfernung, Retention oder Betriebsfreigabe.

Separater WEB-Kandidat `9ce5bb8e` (`codex/country-admin-20261203`, Basis `c94c5699`) ergänzt Länderadministration. Die ursprüngliche unabhängige Prüfung fand eine zu breite private Entwurfsantwort und fehlende Bereinigung der neuen Länderarbeitsdaten. V3 ist eng erneut geprüft: bestehende SQL-/API-/Erasure-Tests bestanden; private Antwort auf saved/projectId begrenzt und neue Metadaten zu eigenen Entwürfen, persönlichen Inseraten, Communitybeiträgen und Reportbezügen auch vor Quellenlöschung entfernt. Eigene Autoren-/Zuweisungsbezüge werden entwertet; gemeinsame Firmen, Firmeninserate und Projekte sowie fremde Notizen bleiben erhalten. Migration und neun relevante Server-/Route-/Fixture-/Testdateien nach Testlauf bytegleich zu `candidate-v3.patch`, SHA256 `a2e232a5c043df978f147320e6293b9374ef678af35dc43d2f7dc9fe2172af0b`.

Dieser enge Befund schließt nicht den älteren gesamten Kontolöschumfang. Der zentrale APP-Worker muss den persönlichen Länderumfang nach ausdrücklicher Bestands-/Schemaerfassung unter seinem eigenen Lease-/Restorevertrag übernehmen. WEBs Quelle allein aktiviert ihn nicht. Bestehende Servicefälle (`requester_id`/`assigned_to`, fremde Conversation-Cascades) bleiben eine eigene Lücke. Keine ungeprüfte Vollbranchübernahme; Länderprüfung, gemeinsame App-Leisten und Account-/Teamaktivierung bleiben getrennt.

Der neue unveröffentlichte Webanschluss für gemeinsame Work-Leisten liegt separat auf `codex/app-shared-shell-20261203` in `6b9a9c69`; Mac hat Original-Komponenten-Fixture-R4 für die tatsächliche UIKit-/WKProbe erhalten. Kein Zusammenhang mit einer Freigabe des Löschbetriebs.

## Länderadministration jetzt veröffentlicht – Inventaranschluss weiterhin offen

WEB-Abschluss vom3.Dezember2026,16:47Europe/Berlin: Runtime `9ce5bb8e4a6a8a65c6c20b9dd39976cabd38b773`, Deployment `dpl_678mpC5g71q9gBRFEkA2iuyqGyXp`, beide.co-AliaseREADY. Dokumentationsnachfolger `46d03e3d66ff374966584ce099104a3c29a1e91e`. Der Abschlussbeleg `/srv/cinegenius/handoffs/20261203-country-admin/production/receipt.safe.json` wurde hier vollständig gelesen (SHA256 `ed5cfe775580252d98770e1e0578ada2a386d4cfbf64b2600038749791f56d08`); dies ist eine Belegnachlese, kein hier erneut ausgeführter Live-/Anmelde-/Gerätetest.

Die gezielte Migration ist angewandt und im WEB-Beleg unabhängig nachgelesen:42Bestandsbereiche unverändert,3neue private Tabellen,16neue/vierersetzteFunktionskörper und12Trigger. Keine produktiven Rechte/Fälle zugewiesen. Der Produktionsvertrag `country_admin_erase_account(text)` umfasst jetzt `country_admin_work`, `country_admin_routing`, `country_admin_events`, `service_review_grants` und den quellgebundenen privaten Entwurf mit `review_country_code`.

Der frühere Kandidatenstatus ist Historie. Für den getrennten zentralen APP-Worker bleibt die ausdrückliche Übernahme dieses persönlichen Quellen-/Autorenumfangs in aktuelles Inventar, Lease und Wiederherstellungssperre **unimplementiert**. Der veröffentlichte direkte Account-/Webhookschritt ersetzt sie nicht. Gemeinsame Firmen/Projekte sowie fremde Notizen zu verbleibenden gemeinsamen Quellen erhalten; individuelle Freitextprüfung bleibt separat. Keine Aktivierung des zentralen Workers oder der Team-Löschung daraus ableiten. Shared Shell ebenfalls nicht enthalten. WEBs zeitweilige Veröffentlichungskoordination ist beendet; neue Nutzerfreigaben folgen daraus nicht.
