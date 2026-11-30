# Serien, benannte Einzelteile und sichtbarer Admin-Einstieg

## Veröffentlichungsnachtrag · 30. November

Veröffentlicht am 30. November 2026 nach Markus’ „stell live“: Runtime `8b9fda4c` / Deployment `dpl_EdbSDhoUW2rZfwzjza14aZ1Nb7tP`, READY und www/apex geprüft. Beide gezielten Projektmigrationen sind atomar angewandt; 107 Projekte, 157 Mitwirkungen, 156 Entwürfe, 24 private Personen und 1147 Medienbestände behielten ihre ursprünglichen Werte. 145 abgeschlossene Entwürfe wurden als abgeschlossen eingeordnet, 11 bleiben privat; keine Bestandsserie automatisch gruppiert. 13 Funktionsrechte und acht Tabellenrechte nachgeprüft. 22 anonyme Livefälle bestanden. Echter angemeldeter Adminentscheid und native Geräteabnahme bleiben separat; keine produktiven Freigaben oder Nachrichten zu Testzwecken. Belege: `/srv/cinegenius/handoffs/20261130-admin-release/`.

Die folgenden Kandidatenangaben dokumentieren den Stand vor dieser Veröffentlichung.


Stand: vorbereiteter Kandidat auf `codex/project-series-20261129`, aufbauend auf der noch nicht veröffentlichten Projektprüfung `f0bb247d`. Keine Produktivmigration, keine Bestandszuordnung und kein Livegang vorgenommen.

## Verhalten

Eine Serie erscheint im gemeinsamen Web-/App-Verzeichnis einmal. Darunter bleiben die ursprünglichen Produktionen mit ihrem Jahr und einem optionalen eigenen Film-/Folgentitel erhalten. Mehrere benannte Teile im selben Jahr sind ausdrücklich erlaubt; eine Staffelnummer ist freiwillig. Beispielhafte Prüfdaten sind erfunden und keine echten Folgenangaben zu „Die Chefin“.

Admin → Projekte erhält **Projekt bearbeiten** als beschrifteten direkten Einstieg, auch für alte Projekte. Auf der Projektseite bleibt dieser Knopf ebenfalls sichtbar. Für Serien gibt es **Serie und Teile verwalten**: zu einer bestehenden Serie zuordnen, Einzeltitel/Staffel ergänzen oder die Zuordnung wieder lösen. Eine Serie, die bereits Untereinträge hat, wird nicht als verschachtelte Gruppe verschoben; zuerst die Einträge einzeln zuordnen. Keine automatische Entscheidung allein anhand ähnlicher Titel.

Neue Einträge können bereits im Formular zu einer Serie vorgeschlagen werden und bleiben bis zur Adminfreigabe privat. Die Prüfliste erlaubt die Korrektur der Zuordnung und des Einzeltitels. Bestehende Einträge werden erst nach einer ausdrücklichen Adminentscheidung gruppiert. Alte URLs, Produktionsdatensätze, Credits und Medienerlaubnisse werden nicht zusammenkopiert oder entfernt. Beim administrativen Löschen einer Serienwurzel bleiben ihre anderen Produktionen und deren Credits eigenständig erhalten.

Filter werden an den einzelnen Produktionen geprüft, erst danach wird gruppiert. Ein Land aus 2023 kann daher keinen Treffer für eine andere Produktion von 2026 erfinden. Suche findet auch Einzeltitel und Alternativtitel; ihr Limit gilt für unterschiedliche Serien, nicht für die Anzahl ihrer Folgen. Die Jahresanzeige bewahrt Lücken. Die Serien-Crewzahl zählt eindeutige sichtbare benannte Profile; private Personen und externe Namen bleiben ausgeschlossen. Persönliche Filmografien gruppieren nur bereits autorisierte eigene Mitwirkungen; sie übernehmen nicht die ganze Serienlaufzeit. Die bisherige Profilgrenze von 50 geladenen Credits wird nicht erweitert. Wenn die optionale Serienanreicherung vorübergehend ausfällt, bleiben die ursprünglichen eigenen Credits darstellbar.

## Schutz und Migration

CLI-erzeugt: `supabase/migrations/20261129230116_project_series_entries.sql`. Voraussetzung ist die private Projektprüfung `20261129223551_project_review_queue.sql` und deren vorhandene Vorgängermigrationen. Additive Spalten `series_parent_id`, `episode_title`, `season_number`; bestehende Zeilen werden nicht heuristisch umgeordnet. Einzelner Elternverweis mit `ON DELETE SET NULL`; keine Selbstverweise, Zyklen oder verschachtelten Serien. Schreibvorgänge werden vor Zeilensperren serialisiert. Ein Serienprojekt mit Untereinträgen kann nicht nebenbei in einen anderen Projekttyp umgewandelt werden.

Zuordnung nur über geprüften Admin, vertrauenswürdigen Ursprung, Begründung, aktuelle Quell-/Zielfassung und einmaligen Auditbeleg. SQL-Funktionen ausschließlich für `service_role`; Browserrollen haben keine direkten Projekt-Schreibrechte. Die Freigabe verwendet die gespeicherte geprüfte Entwurfsfassung, nicht vom Aufruf erfundene Serienfelder. Fehlgeschlagene Zuordnung/Freigabe hinterlässt keine Teilveröffentlichung.

Vor einer späteren Veröffentlichung die gezielten Migrationen nach Schema-/Identitätsprüfung anwenden. Kein pauschales `db push`: Das fehlende historische Register wird nicht nachträglich erfunden. Danach ausschließlich den aktuellen sauberen, mit `origin/main` übereinstimmenden Hauptstand über den geschützten Veröffentlichungsweg ausliefern. Native Quellen, Mailaktivierung, Team-Cloud und Work-Archive sind nicht Teil dieses Auftrags.

## Prüfstand

- 102 gemeinsame Regressionen bestanden; sieben neue tatsächliche API-/Projektionsfälle einschließlich Serienanreicherung und gleichzeitiger Umzuordnung und sieben tatsächliche SQL-/Transaktionsfälle separat geprüft.
- Vier benannte Filme desselben Jahres ohne Staffel, bewahrte Credits/Medien, Trennen, Löschen der Wurzel, falsche Admin-/Auditdaten, alte Fassungen, Ketten/Zyklen, private Einreichung und zurückgerollte Freigabe geprüft.
- Tatsächliche React-Komponenten und echtes CSS in Chromium/WebKit bei 320/393/1280 px; 17 Sprachansichten bei 320 px. Suche/Filtergruppierung, benannte Teile, Einzelcredit-Jahre, Umzuordnung, Freiwilligkeit der Staffel, Konflikt mit erhaltenen Eingaben und kein horizontaler Überlauf geprüft. Auth-/API-Antworten sind synthetisch; keine fremden Liveprofile oder echte Einladungen bearbeitet.
- Bestehende Testadapter auf die bereits zuvor geänderten Filter-/Einreichungskomponenten aktualisiert; Rechte- und Filterassertionen erhalten. Fehlversuche der ersten Adapter- und Prüfwerkzeugläufe bleiben in den Arbeitsbelegen nachvollziehbar.
- 22 verpflichtende Designprüfungen bestanden. Alle 17 Sprachkataloge enthalten die neuen Texte (11860 Schlüssel).
- Vollständiger Next-/TypeScript-Build am eingefrorenen finalen Quellstand bestanden (`build-accepted.log`, Exit 0); gezieltes Lint einschließlich betroffener Profilansichten und finaler Nachprüfung bestanden. Ein früherer laufender Build wurde für die zusätzliche Absicherung gleichzeitig geänderter Zuordnungen bewusst beendet; er gilt nicht als Endnachweis. Der erneute Chromium-/WebKit-Durchlauf ist bestanden (`browser-final.log`). Ein erster separater TypeScript-Lauf ohne ausreichenden Heap brach ab; kein daraus abgeleiteter Erfolg. Kein echter Zwei-Konten-Durchlauf, keine physische iPhone-/Android-Abnahme und keine pauschale Prüfung sämtlicher alter Bestandszuordnungen.

Belege: `/srv/cinegenius/handoffs/20261129-project-series/`. Die Datenbanktests nutzen PGlite; parallele echte Postgres-Sitzungen wurden nicht simuliert. Die bestehenden realen Serien müssen weiterhin einzeln durch den Admin zugeordnet und gegebenenfalls mit ihren echten Einzeltiteln ergänzt werden.
