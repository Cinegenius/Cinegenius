# Projektprüfung vor Veröffentlichung

## Veröffentlichungsnachtrag · 30. November

Veröffentlicht am 30. November 2026 nach Markus’ „stell live“: Runtime `8b9fda4c` / Deployment `dpl_EdbSDhoUW2rZfwzjza14aZ1Nb7tP`, READY und www/apex geprüft. Beide gezielten Projektmigrationen sind atomar angewandt; 107 Projekte, 157 Mitwirkungen, 156 Entwürfe, 24 private Personen und 1147 Medienbestände behielten ihre ursprünglichen Werte. 145 abgeschlossene Entwürfe wurden als abgeschlossen eingeordnet, 11 bleiben privat; keine Bestandsserie automatisch gruppiert. 13 Funktionsrechte und acht Tabellenrechte nachgeprüft. 22 anonyme Livefälle bestanden. Echter angemeldeter Adminentscheid und native Geräteabnahme bleiben separat; keine produktiven Freigaben oder Nachrichten zu Testzwecken. Belege: `/srv/cinegenius/handoffs/20261130-admin-release/`.

Die folgenden Kandidatenangaben dokumentieren den Stand vor dieser Veröffentlichung.


Stand: 29. November 2026. Implementierter Kandidat auf `d1c6f811`; noch nicht veröffentlicht oder produktiv migriert. Das vorher veröffentlichte Paket für private Projektmitwirkungen bleibt erhalten.

## Verhalten

Neue Projekte bleiben private Entwürfe. „Zur Prüfung einreichen“ stellt sie in die Adminliste, ohne einen öffentlichen Projekteintrag oder eine öffentliche Personenzuordnung anzulegen. Vor der Prüfung lassen sich Einreichungen zurückziehen, bearbeiten und erneut einreichen. Alle neuen Projekte benötigen eine ausdrückliche Adminfreigabe; vorhandene veröffentlichte Projekte werden nicht nachträglich versteckt.

Unter Admin → Projekte gibt es die Prüfliste mit Suche, Statusfilter und 20 Einträgen pro Seite. Vollständige Angaben und geschützte Bilder bleiben über die vorhandene administrative Detailansicht erreichbar. Der Admin kann Titel, alternativen Titel, Projektart, Produktionsjahr, Regie, Produktionsfirma und Beschreibung korrigieren; er kann Änderungen mit konkreter Rückmeldung anfordern, freigeben oder eine Einreichung entfernen. Hinweise auf vorhandene Titel einschließlich Alternativtiteln unterstützen die bewusste Doppelprüfung, sind keine automatische Identitäts- oder Zusammenführungsentscheidung.

Rückfragen, Freigaben und Entfernung erzeugen eine private, lokalisierte CineGenius-Mitteilung mit Link zum eigenen Eintrag. Rückfrage und Mitteilung werden atomar gespeichert. Es werden keine E-Mails verschickt. „Meine Einreichungen“ auf der Projektübersicht zeigt den jeweiligen Stand und Rückmeldungen. Bestehende veröffentlichte Projekte haben in der Adminliste einen direkten Löschknopf; die vorhandene administrative Bearbeitung bleibt über die Projektansicht erreichbar.

## Grenzen und Schutz

- Adminberechtigung, aktueller Datensatz und begründeter Auditbeleg werden auf dem Server und in der Schreibtransaktion geprüft. Eine alte Ansicht darf keine neuere Fassung freigeben oder überschreiben. Unbekannte Transportausgänge werden nicht als sichere Fehltransaktion protokolliert.
- Nur Entwurf und zurückgegebene Einreichung sind durch den Besitzer bearbeitbar. Eine geprüfte Einreichung kann nicht nebenher verändert werden. Alte offene Clients erhalten eine Aufforderung zum Neuladen, statt versehentlich `/projects/undefined` zu öffnen.
- Adminprüfung verleiht kein Verifizierungsabzeichen, keine Mitgliedschaft und keine Rechte des ursprünglichen Erstellers. Dessen eigene Mitarbeit und Medienerklärung bleiben an ihn gebunden. Private Fremdnamen erscheinen auch nach Projektfreigabe nicht ohne die eigene Bestätigung öffentlich.
- Administrative Metadatenkorrektur darf keine fremden Credits, Namen, Bilder oder Medienerklärungen ändern. Bilder behalten ihre bestehende Berechtigung und Rechteprüfung.
- Das Entfernen einer Einreichung ist ein nicht mehr veröffentlichbarer privater Status. Das Löschen eines veröffentlichten Projekts verwendet den bestehenden atomaren Admin-Löschweg einschließlich abhängiger Projektcredits. Der zugrundeliegende Veröffentlichungseintrag kann danach nicht erneut eingereicht werden.
- Kontowechsel entfernt die alte private Formular-/Einreichungsansicht. Entwurfsänderungen und Fehlermeldungen bleiben bei fehlgeschlagenem Speichern erhalten; erneutes Einreichen schaltet den Schutz ungespeicherter Eingaben nicht dauerhaft aus.

## Datenbank und Veröffentlichung

Die Migration `20261129223551_project_review_queue.sql` wurde mit der bestehenden Supabase-CLI erzeugt. Sie ergänzt ausschließlich den privaten Prüfstatus, eingeschränkte Serverfunktionen und die private Mitteilung. Bestehende öffentliche Projektzeilen werden nicht umgeschrieben. Historische veröffentlichte Entwürfe werden als freigegeben gekennzeichnet.

Der aktuelle Produktionskatalog wurde nur gelesen: notifications verwendet einen freien Texttyp, die Serverrolle darf schreiben, das historische CLI-Migrationsregister fehlt weiterhin. Vor einem freigegebenen Livegang aktuelle Funktions-/Tabellenkataloge gegenprüfen, die gezielte Migration in einer Transaktion sichern/anwenden und Nachbedingungen dokumentieren. Kein pauschales `db push`, kein erfundenes Nachtragen der gesamten Historie. Website nur vom aktuellen sauberen main == origin/main über den bestehenden geschützten Veröffentlichungsweg.

## Prüfung

- 253 kombinierte API-, Datenschutz-, Entwurfs-, Medienrechte-, Benachrichtigungs- und Verwaltungsfälle bestanden. Nach dem letzten gezielten Nachtrag separat 8 API-Fälle und 6 SQL-Fälle bestanden; letzteres führt die echten Migrationen in PGlite aus, einschließlich atomarem Rollback bei Credit- oder Mitteilungsfehlern und Löschung ohne Wiederveröffentlichung.
- Tatsächliche Prüflisten-/Einreichungskomponenten: Chromium und WebKit bei 320, 393 und 1280 CSS-Pixeln sowie alle 17 Sprachansichten bei 320 Pixeln. Tatsächliche Autoren-Entwurfsseite: beide Engines bei 320/393 Pixeln mit Einreichen → Zurückziehen → Bearbeiten → erneutes Einreichen, Rückfrage, fehlgeschlagenem Speichern und Abmelden. Kein horizontaler Überlauf oder Seiten-JavaScriptfehler. Das zu helle native WebKit-Auswahlfeld wurde gezielt korrigiert.
- Gezieltes ESLint für neue/geänderte Abläufe bestanden; die Gesamtdatenbank-/Adminseite enthält zwei bereits in HEAD nachgewiesene alte Hooks-/Ref-Lintfehler im Firmenmitgliedereditor und zwölf bisherige Warnungen. Diese wurden nicht als Teil dieses Projektauftrags umgeschrieben.
- 22 verpflichtende Designfälle bestanden. Regulärer Next-Build einschließlich vollständigem TypeScript sowie 17 Katalogen/11.841 Schlüsseln bestanden. Der lokale Build besitzt keine produktiven Datenbankgeheimnisse; vorhandene öffentliche Vorberechnungen protokollieren ihren sicheren Nichtverfügbarkeitszustand. Das ist kein angemeldeter Livecheck.

Ein erster zusätzlicher Testaufruf ohne den vorgeschriebenen Alias-Loader scheiterte an Modulauflösung; mit dem regulären Loader bestanden die genannten 253 Fälle. Der erste vollständige Build fand zwei fehlende Zuordnungen des neuen Mitteilungstyps; beide Oberflächen wurden korrigiert. Diese Fehlläufe sind keine offenen Produktfehler.

 Kontrollierte Browserprüfungen verwenden tatsächliche Komponenten und globale Styles mit synthetischen Konten/APIs; sie ersetzen weder einen echten Zwei-Konten-Durchlauf noch eine iPhone-Abnahme. Lokale Belege: `/srv/cinegenius/handoffs/20261129-project-review/`.

## Noch offener Projektumbau

Die besprochene gemeinsame Serienseite mit einzelnen Jahren/Staffeln, persönlichen Mitwirkungszeiträumen und administrativer Gruppierung vorhandener Doppelungen ist ein anschließender eigener Umfang. Diese Prüfliste implementiert oder veröffentlicht diese Struktur noch nicht. Vorhandene Credits, Medienrechte und alte Projektlinks müssen bei der Gruppierung erhalten bleiben. Keine automatische Zusammenführung allein anhand gleicher Titel und keine ungeprüfte Bestandsänderung.
