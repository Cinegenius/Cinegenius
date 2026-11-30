# Projekte: echte Datenpaginierung und Wiederaufruf – Folgeentwurf, 30.11.2026

Status: **Historischer Vorentwurf. Der zweite Quellkandidat ist inzwischen implementiert, weiterhin unaktiviert.** Maßgeblich sind der [Umsetzungsbericht](test-reports/app-project-pages-2026-11-30.md) und seine ausdrücklich beschriebenen Abweichungen (revisionsfester Offset, begrenzter Remountspeicher statt verborgener Komponenten). Die folgenden ursprünglichen Lücken/Pläne sind keine Aussage über den neuen Implementierungsstand.

Ursprünglicher Status: **Vertragsentwurf, nicht implementierter oder aktivierter Datenpfad.** Der getrennte Kandidat in `app-navigation-performance-20261130` bündelt frische Reads und begrenzt nur die gemounteten Appkarten. Er erfüllt noch nicht das gesamte Ziel „bereits besuchte Bereiche ohne vollständigen erneuten Aufbau“. Keine neue Migration, API, Client-Ergebnisspeicherung oder native Änderung wurde aktiviert.

## Konkrete Lücken des bestehenden Datenvertrags

- `getBrowseProjects` liest `projects` in 250er-Seiten, danach `project_credits` sowie aktuelle `user_settings`/`profiles`. Die gesamte öffentliche Projektion wird als RSC-Prop geliefert. Das neue DOM-Limit ändert weder diese Datenmenge noch Facetten oder Serverpaginierung.
- `projectBrowseSelection` arbeitet auf vollständigen Produktionen: Suche einschließlich alternativer Titel, Elternnamen und übersetzter Formatnamen; jede Facette ignoriert nur ihren eigenen Filter. Ein ungültiger Regiefilter wird gegen die übrigen Kriterien bereinigt. Erst danach wird nach **explizitem** `series_parent_id` gruppiert. Kein Gruppieren nur nach Titel.
- `sortProjects` verwendet `Intl.Collator(locale, {sensitivity:'base', numeric:true})`, gefilterte Jahresgrenzen, Änderungszeit und aktuelle öffentliche Crewzahlen. `prioritizeGeographically` setzt die bewusst aktivierte Länderpräferenz davor. Ein bloßes SQL `range(0,23)` vor diesen Operationen liefert falsche Treffer, Facetten und Serien.
- `projectRecordWithDetails` liest `metadata.project_details` mit Rückfall auf ältere Metadatenfelder. `countryCode` normalisiert diese Werte. `publicProjectMedia` prüft den exakten v1/v2-Mediennachweis einschließlich zugelassener URLs. Rohmetadaten, Ersteller und Lizenznotizen dürfen den Client nicht erreichen.
- `searchGroupedProjects(search,limit)` ist eine Vorschlagssuche, kein Ersatz: keine vollständigen Facetten, keine Crew-Sortierung, keine Cursor-/Revisionsvereinbarung; andere Suchnormalisierung. `find_project_duplicates` dient nur der bewussten Neuanlageprüfung und bleibt getrennt.
- `projects.updated_at` ist **keine vollständige Revision**: Änderungen an Credits, Anzeigenamen, Ghost-/Sichtbarkeitsregeln und Kontolöschungen können die öffentliche Projektion ändern, ohne diese Projektzeile zu ändern. Auch `max(updated_at)` erkennt Löschungen nicht zuverlässig. Daraus darf kein Freigabe-ETag werden.

## Vorgeschlagener begrenzter Abruf

Neue ausschließlich serverseitig nutzbare Lesefunktion `project_browse_page_v1` hinter `POST /api/projects/browse`. Browser übermitteln keine vertrauenswürdige Benutzer-ID. Der Server bestimmt Konto/Sitzung, Sprache und zulässigen Kontext; alle Antworten einschließlich Fehler `private, no-store`. Gastzugriff enthält ausschließlich die bisher öffentliche Projektion. Private Einreichungen bleiben im bestehenden, separat autorisierten Weg.

Request: `version:1`, validierte `locale`, `category`, `query`, `country`, `type`, `year`, `director`, `sort`, optional bewusst gewählte Länderpräferenz, `limit` (24, maximal48), optional signierter `cursor`. Suchtext maximal150 Zeichen; ausschließlich freigegebene Sortierungen/Kategorien. Kein beliebiger SQL-/Spaltenname aus Eingaben.

Response: `version`, `revision`, `queryKey`, `items` (höchstens limit), `totalGroups`, vollständige `{countries,types,years,directors}`, `effectiveDirector`, `nextCursor`, `hasMore`. Keine Personen-IDs/Namen, privaten Fremdcredits oder Entwürfe. Medien vor Ausgabe mit dem bisherigen Vertrag bereinigen. `totalGroups` zählt Serien einmal; Jahreslücken und konkrete Einzelproduktionen bleiben erhalten.

Revisionskennung und ausgewählte Seiten/Facetten müssen aus **demselben DB-Snapshot** zurückgegeben werden. Ein separater Revisionsread davor oder danach darf Ergebnisse nicht mit einer unpassenden Revision etikettieren. Der leichte Revisionscheck ersetzt keine aktuell nötigen Medienrechte; geschützte Mediendateien behalten ihre eigene Autorisierung.

Die Datenbankabfrage muss innerhalb **eines konsistenten Lesesnapshots** folgende Stufen ausführen:

1. Gesamten veröffentlichten Bestand durchsuchen, inklusive Eltern-/Alternativtiteln und lokalisierten Format-Suchbegriffen.
2. Facetten gegen alle jeweils anderen Filter bestimmen; effektiven Regiefilter auflösen.
3. Passende Einzelproduktionen nach geprüftem Elternbezug gruppieren. Gefilterte Sortierjahre getrennt vom gesamten sichtbaren Serienjahresbereich bestimmen.
4. Öffentliche benannte Mitwirkende anhand des bestehenden Gast-Sichtbarkeitsvertrags zählen: fehlende Settings bedeuten den heutigen öffentlichen Standard, Ghost/private/members sowie leere Namen nicht zählen; Personen innerhalb einer Serie deduplizieren. Keine Fremdnamen laden.
5. Stabil nach Geopräferenz, gewähltem Kriterium, lokalem Titelschlüssel und ID sortieren; erst jetzt `limit+1` Gruppen und Cursorgrenze anwenden. Facetten/Anzahl dürfen nicht aus diesen24 Zeilen abgeleitet werden.

Cursor: serverseitig signierte Version, Abfragehash inklusive Sprache/Präferenz/Konto-/Sitzungskontext, Revisionskennung und letztes vollständiges Sortiertupel. Manipulierte, abgelaufene oder zu einer anderen Abfrage gehörende Cursor ablehnen; bei Revisionswechsel explizit `409 catalogue_changed` mit Neustart statt vermischter Seiten. ID ist letzter eindeutiger Tie-Breaker. Keine Geheimnisse oder private Identitäten im Klartextcursor.

## Vor Umsetzung erforderliche Schemaarbeit

Erforderlich sind eine gezielte additive Migration und lokale SQL-Tests, keine pauschale Bestandsmigration:

- Öffentliche Projektionsrevision, die transaktional bei relevanten Änderungen an `projects`, `project_credits`, `profiles` (Anzeigename) und `user_settings` (Ghost/Profilsichtbarkeit) steigt; DELETE und Cascades einschließen. Medienänderungen liegen in Projektmetadaten. Eigentümer-/Kontolöschung mitprüfen. Keine Inhaltsdaten im Revisionsdatensatz.
- Parametrisierte Aggregation/Lesefunktion mit expliziten Tabellen-/Funktionsrechten und unveränderten öffentlichen Sichtbarkeitsregeln. RPC ausschließlich über den bestehenden Serverzugang; keine neuen direkten anonymen Tabellenrechte.
- Geeignete Such-/Sortierprojektion für Metadaten-Land, alternative Titel, normalisierte Typen und übersetzte Typ-Suchbegriffe aller17 Sprachen. Unbekannte gespeicherte Typen bleiben wörtlich durchsuchbar. Die vorhandene TypeScript-Normalisierung und ICU-Sortierung dürfen nicht stillschweigend durch andere SQL-Normalisierung/Kollation ersetzt werden. Vor der Migration mit einer gemeinsamen Fixture gegenprüfen; verfügbare DB-Kollationen wurden in diesem Quellenaudit nicht behauptet oder verändert.
- Indizes nach `EXPLAIN (ANALYZE, BUFFERS)` mit synthetischem großen Bestand begründen. Bestehende Eltern-/Dublettenindizes bleiben erhalten. Keine Speicherung öffentlicher Personenzähler ohne wirksame transaktionale Invalidierung.

Damit fehlt derzeit ein korrekter paginierter SQL-Vertrag, nicht die grundsätzliche Möglichkeit der Umsetzung. Eine nur im HTTP-Handler nachgeschaltete `slice`-Operation würde Servervollabfragen lediglich verstecken und ist ausdrücklich kein Ersatz.

## Wiederaufrufvertrag für die App

Ein begrenzter, flüchtiger Bereichsspeicher innerhalb der bestehenden App-Hülle: höchstens vier erlaubte Hauptbereiche, nur aktuelle Sitzung/Sprache, keine privaten URLs in Browserstorage. Er erhält kleine Bedieneinstellungen, geladenen Umfang und Scrollanker. Ergebnis-Seiten sind davon separat, begrenzt und revisionsgebunden zu behandeln; persönliche Einreichungen, Smart-Ergebnisse und Shots benötigen ihre eigenen aktuellen Zugriffsprüfungen.

Beim Bereichswechsel wird weiterhin ein echter Router-Eintrag erzeugt. Browser-Zurück bleibt exakt die frühere History; kein `history.go` als Tabwechselersatz. Unverändertes Projects→Work→Projects darf die bereits erhaltene WKWebView übernehmen. Projects→News→Work→Projects erfordert einen echten Zielwechsel. Der bestehende synchrone native Event-Claim, Entwurfsschutz und Same-Area-Detailvertrag bleiben erhalten.

Bei Rückkehr zuerst aktuelle Sitzung und eine leichte Projektionsrevision prüfen. Erst bei passender Revision gespeicherte Ergebnisdaten wieder sichtbar machen; währenddessen können Geometrie und Bedienrahmen sofort erscheinen. Kein veraltetes geschütztes Bild, Crewzähler oder privater Einreichungsstatus darf durch ein bloßes Zeitfenster autorisiert werden. Gleiche Revision: vorhandene Karteninstanzen und Scrollposition behalten; neue Revision: nur aktuell benötigte Seiten ersetzen, Cursor verwerfen, vollständige Facetten erneuern. Fehler: erkennbare Wiederholung, keine still freigegebenen Altdaten.

Nach eigenen Änderungen, Adminfreigabe/-löschung, Serienzuordnung, Creditannahme/-entfernung und Medienänderung lokal invalidieren; die serverseitige Revision deckt Änderungen anderer Geräte ab. Signout/Kontowechsel/Sitzungswechsel verwerfen Speicher und laufende Requests synchron. Sprach-/Filter-/Sortierwechsel verwenden neue Abfragegeneration. Späte Antworten früherer Generationen niemals einsetzen. Hintergrund/Resume und doppelte Fokusereignisse pro Generation zusammenfassen. Kein globales Next `staleTimes`.

## Prüffälle vor einer Aktivierung

107ter Treffer; über250 Credits; Serienwurzel außerhalb der geladenen Seite; mehrere gleichnamige unabhängige Serien; benannte Folgen und Jahreslücken; alle Sortierungen/17Sprachen einschließlich Zahlen/Umlaute/Schriftvarianten; Facetten außerhalb der erstenSeite; Cursorfälschung/-zyklus/-kontextwechsel; Löschung/Entzug zwischen Seiten; private und namenlose Credits; Ghost und fehlende Settings; Medienwiderruf; Konto-/Sitzungswechsel während verspäteter Antwort; Back nach72 Karten und verzögerter Authauflösung; Work-Same-Target und andererCommunity-Zwischenbesuch. Netzwerkbytes, DB-Lesevolumen, kritischer Pfad, DOM-Arbeit und physische Gerätelatenz separat messen.

Der aktuelle Kandidat prüft Teile dieser Semantik auf dem bestehenden Vollkatalog. Die SQL-Abfrage, Revision/Trigger, paginierte API, erhaltene Bereichskomponenten und echte Geräteabnahme sind **offener Folgeumfang**. Keine Migration oder Veröffentlichung ist durch dieses Dokument erfolgt.
