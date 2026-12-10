# Serien: getrennte Folgennummer und Folgentitel

Stand 10. Dezember 2026. **Isolierter SQL-Kandidat, lokal geprüft, nicht angewendet oder veröffentlicht.** Basis `140555399dedf59042c09936a4f82fe2a74dac1c` enthält die veröffentlichte Budapest-Kartenkorrektur. Das separate Work-Paket bleibt unverändert. WEB übernimmt Oberfläche, 17 Sprachen, API-Projektionen und den vollständigen Integrationsbau.

## Daten- und Schnittstellenvertrag

`projects.episode_number` ist nullable integer 1–9999, unabhängig von `episode_title`. Keine Nachnummerierung oder Änderung alter Zeilen. Die Kombination aus tatsächlichem `series_parent_id`, Staffel und Folgennummer ist eindeutig; fehlende Staffel ist ein eigener Bereich, keine angenommene Staffel 1. Andere Titel oder Jahre umgehen dieselbe Nummer nicht. Unterschiedliche Nummern dürfen gleiche oder fehlende Folgentitel haben. Für benannte Alteinträge ohne Nummer bleiben die bisherigen Dublettenregeln erhalten. Beim Entfernen einer Serienzuordnung oder Löschen des Elternprojekts bleiben Nummer, Titel, Medien, Credits und ursprüngliche Produktions-ID bestehen; erneute Zuordnung prüft die Nummer wieder.

Neue RPCs, ausschließlich bestehendes `service_role`, SECURITY INVOKER:

- `admin_group_project_series_v2(p_actor text, p_project uuid, p_revision timestamptz, p_parent uuid, p_parent_revision timestamptz, p_season integer, p_episode text, p_episode_number integer, p_audit uuid)` gibt weiterhin void zurück. Bestehende Audit-, Revisions-, Eltern- und Zyklusregeln; Nummer und Titel werden atomar geändert. Der alte achtparametrige RPC bleibt unverändert und erhält vorhandene Nummern.
- `find_project_duplicates_v2(p_candidate jsonb)` gibt `id,title,year,type,series_parent_id,episode_title,season_number,episode_number` zurück. Der alte RPC behält seine sieben Rückgabefelder und delegiert an dieselbe Prüfung. `project_creation_key_v2` ergänzt nur die nummerierte Identität; der alte Schlüsselhelper bleibt erhalten.
- `project_episode_number(jsonb)` validiert null oder dezimale ganze Zahlen/Ziffernfolgen 1–9999, einschließlich führender Nullen und äußerer Leerzeichen. Bool, Array, Objekt, Bruch, Nullnummer, Hex und übergroße Werte sind ungültig. WEB normalisiert leere Formularfelder zu null; ein gespeicherter leerer String wird SQL-seitig abgewiesen.

`review_project_draft` akzeptiert und validiert `episode_number` in seiner engen Metadaten-Whitelist. `publish_project_draft` übernimmt die Nummer aus dem exakten freigegebenen Entwurf, nicht aus frei überschriebenen Veröffentlichungsfeldern. Bestehende Editentwürfe ohne dieses Feld bewahren die aktuelle Nummer; explizites null entfernt sie. `project_browse_snapshot_v1` liefert die Nummer in der bestehenden öffentlichen Metadatenprojektion; die vorhandene Revisionsinvalidierung bleibt wirksam.

Der tatsächliche `country_admin_decide` delegiert Entwurfsprüfung/-veröffentlichung unverändert an diese Funktionen. Länder-/Bereichsrechte und Elternland werden weiter geprüft. Änderungen bereits veröffentlichter Projekte über diesen Länderweg verändern weiterhin weder Gruppierung noch Staffel, Folgentitel oder Nummer. Keine neuen Adminrechte oder direkte Veröffentlichung durch normale Konten.

Konflikte liefern `PT409/project_duplicate`, ungültige Nummern `PT400/invalid_episode_number`; der zusätzliche partielle Unique-Index bleibt die abschließende Datenbankabsicherung. [PostgreSQL: partielle eindeutige Indizes](https://www.postgresql.org/docs/current/indexes-partial.html).

## Änderungen und Prüfbelege

Migration `supabase/migrations/20261210124040_project_episode_number.sql`, mit der vorhandenen Supabase CLI lokal angelegt. SHA-256 `d15a5ed5072e208467dbd9e16116511d258d58dc46a2277feb3ebb963d3d69c6`.

Eine nullable Spalte, ein Check, ein Unique-Index, vier neue Funktionen und sechs erhaltene Funktionsidentitäten mit angepassten Körpern. Kein DROP vorhandener Funktion, kein neuer FK, keine Umbenennung oder Datenübertragung. Alte Tabellen-/Index-/Constraint-/Trigger-/Funktions-OIDs, Owner, ACL und Funktionskonfiguration in der rekonstruierten Projektdatenbank geprüft. Die sechs alten Körper stimmen zudem bytegenau mit dem gespeicherten gehosteten Katalog vom 10. Dezember um 11:29:41 UTC überein; **keine neue Live-Lesung oder vollständige gehostete Parität daraus behauptet**.

21 lokale PGlite-Fälle bestanden (Exit 0, 8,959 Sekunden), darunter tatsächlicher vollständiger Migrationsrollback, Apply, alte Aufrufe, Nummer/Titel/Jahr/Staffel-Dubletten, gleichzeitige Änderungen innerhalb einer Transaktion, Audit-/Revisions-/Rechtefehler, Entwurfsfreigabe, Länderadminabläufe, Löschung der Elternzuordnung und erhaltene Medien/Credits. Parallelität mehrerer echter Datenbankverbindungen ist nicht simuliert. ESLint Exit 0/4,728 Sekunden; alle drei geprüften Quelldateien während der Läufe unverändert. Keine Browser-, echte Anmelde- oder iPhone-Abnahme durch diese SQL-Tests.

Belege: `/srv/cinegenius/handoffs/20261210-project-episode-number/sql/`. Der erste Lauf bestand 16 Fälle. Der erweiterte Lauf meldete drei Setupfehler, weil die bestehende synthetische Länderfixture die bereits produktiv vorhandene Spalte `user_settings.ghost_mode` nicht enthielt. Ausschließlich die Testfixture ergänzt; Originalausgabe `second.log` erhalten. Der finale 21er-Lauf bindet zusätzlich die führende-Nullen-Normalisierung und die ergänzten Gegenfälle.

## Veröffentlichung bleibt separat

Neue Spalte/Constraint und angepasste Triggerkörper ändern den Account-Schemafingerprint. Die Migration aktualisiert **keine** Freigabe-/Runtime-/Restorepins oder Aufbewahrungsregeln. Vor einer später ausdrücklich freigegebenen Anwendung: aktuellen gehosteten Katalog und alle Kontrollwerte frisch binden, sechs alte Körper/Owner/ACL/OIDs abgleichen, die exakte Änderung samt Daten-/Rechteerhalt prüfen und das bestehende Account-/Restoreverfahren verwenden. Ein erfolgreiches rohes Migrations-COMMIT allein ist kein vollständiger Betriebsfreigabebeleg. Nach einem vorherigen Serienrelease braucht auch das separate Work-Paket seine dann aktuelle Baseline.

Account-Cleanup-Funktionskörper, Rollen und Fristen bleiben unverändert. Der lokale Fall bestätigt die weiterhin mögliche Eigentümerablösung bei erhaltenen nummerierten Projekten; ein vollständiger Account-/Provider-Löschworker wurde hier nicht erneut ausgeführt. Keine Kundenlöschung, Kundenmail, Hosted-Transaktion, Main-Änderung, Veröffentlichung, neue Messung oder native Installation. Der tägliche Prüfagent bleibt aus.
