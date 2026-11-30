# Kompakte Projekte, Serienauswahl und Dublettenschutz · 30. November 2026

## Auftrag und Ausgangspunkt

Markus verlangt kompakte Projektlisten statt großer Karten im Profil, eine deutlich kleinere Serienauswahl unter dem Projekttitel und Schutz vor erneut angelegten Projekten: Bei „Die Chefin“ soll zuerst der bestehende Eintrag angeboten werden; weitere Jahre oder benannte Produktionen müssen ergänzbar sein. Basis ist Hauptstand `87ebce17` einschließlich der veröffentlichten Projektprüfung, Serien und Firmenauswahl. Kein älterer Gesamtstand wurde wiederhergestellt.

## Darstellung

`ProjectCreditRows` verwendet eine gemeinsame Liste mit feinen Trennlinien. Jahr, vollständiger Titel und Art stehen zusammen, soweit die Breite reicht. Eine normale Desktopzeile ist 44px statt 114px hoch. Die gesamte Zeile bleibt anklickbar und mindestens 44px hoch. Lange Titel dürfen vollständig umbrechen. Die zuvor doppelte Rahmenebene in zwei Profilvarianten entfällt.

Eine Tätigkeit wird nur weggelassen, wenn sie exakt der tatsächlichen Tätigkeitsüberschrift entspricht. Spezialisierungen und zusätzliche `||`-Angaben bleiben sichtbar, ebenso Tätigkeiten in ungruppierten Modellprofilen. Explizite Serienbezüge, konkrete Produktionen, freiwillige Staffeln und tatsächliche Mitwirkungsjahre einschließlich Lücken bleiben erhalten. Gleichnamige IDs werden nicht zusammengeführt.

Der Serienbereich steht nun nach Titel und Metadaten. Bei nur einem Eintrag erscheinen lediglich Ergänzen und gegebenenfalls die Adminverwaltung. Mehrere Produktionen liegen in einer standardmäßig geschlossenen, per Tastatur bedienbaren Auswahl. Einzelne Produktionen bleiben direkt verlinkbar. Adminfelder, begründete Änderungen, Revisionen und vorhandene Berechtigungen bleiben erhalten. In schmalen Neuerstellungsformularen brechen lange Feldbezeichnungen um.

## Dublettenprüfung

Die bestehende Suche fragt ausdrücklich „Ist das dieses Projekt?“. Ein zusätzlicher, angemeldeter Abgleich prüft den aktuellen Formulartitel in der Neuerstellung, im eigenen bearbeitbaren Entwurf und in der Adminprüfung. Er wartet 350ms nach einer Identitätsänderung, bricht überholte Abfragen ab und zeigt Ergebnisse nur zur aktuellen Eingabe. Eigene Tätigkeiten, Teammitglieder, Beschreibung und andere Formulardaten werden nicht an die Suchabfrage übertragen.

„Ja, dieses Projekt öffnen“ führt zur vorhandenen Produktion. Die bewusste Aktion „Film / Folge / Jahr ergänzen“ setzt die gewählte Serienzuordnung und erhält die übrigen Eingaben. Es erfolgt keine automatische Mitwirkung, fremde Namensübernahme, Veröffentlichung oder Zusammenführung. Ein neuer Teil bleibt ein privater Entwurf und durchläuft den vorhandenen Adminprüfweg. Fehlgeschlagene Abfragen haben einen Wiederholen-Knopf.

Der Abgleich wird beim neuen Speichern, Einreichen und bei der Adminfreigabe erneut serverseitig ausgeführt. Ein Treffer liefert einen Konflikt mit den vorhandenen öffentlichen Projekten; ein fehlgeschlagener Abgleich erlaubt keine ungeprüfte Neuanlage. Bereits gespeicherte identische Wiederholungsanfragen bleiben idempotent. Alte Admin-Bearbeitungsentwürfe werden nicht mit einer neuen Projektanlage verwechselt.

Die neue CLI-erzeugte Migration `20261130101214_project_creation_duplicates.sql` ergänzt:

- Normalisierte Vergleichstexte: Unicode NFKC, Groß-/Kleinschreibung und zusammengezogene Leerzeichen.
- Serienstamm: normalisierter Titel, unabhängig vom Jahr und den vorhandenen Serien-Typaliasen.
- Serienproduktion: explizite Eltern-ID, Jahr, Einzeltitel bzw. Produktionstitel und freiwillige Staffelnummer. Vier unterschiedliche Titel im selben Jahr bleiben zulässig. Ein unbenannter Teil darf die bereits im Serienstamm repräsentierte Jahresproduktion nicht nochmals anlegen.
- Andere Projekte: normalisierter Titel, Typ und Jahr. Unterschiedliche Produktionsjahre sind weiterhin unterscheidbar.
- Insert-Trigger gegen den ganzen bestehenden Katalog plus eindeutiger Index für neue Anlage-Schlüssel. Der bestehende Katalog-Sperrtrigger bleibt erhalten. Datenbankkonflikte während einer Adminfreigabe rollen die gesamte Publikation zurück und erscheinen als ausdrücklicher Konflikt.
- Bestehende Zeilen erhalten nur eine leere zusätzliche Spalte; keine Rückbefüllung, Gruppierung oder Änderung vorhandener Werte. Bewusste Admin-Metadatenkorrekturen, Gruppieren, Entgruppieren und elterliche Löschung bleiben möglich. Bei geänderter Identität wird ein alter Anlageschlüssel freigegeben; die nächste Neuanlage gleicht immer die tatsächlichen aktuellen Felder ab. Der Schutz ist keine zusätzliche Einschränkung administrativer Bestandskorrekturen.
- Die vier neuen Funktionen sind `SECURITY INVOKER` bzw. reine SQL-Helfer mit leerem Suchpfad. Kein Ausführungsrecht für PUBLIC/anon/authenticated; nur service_role. Vorhandene RLS-/Tabellenrechte bleiben unverändert.

Die drei neuen Texte sind in allen 17 Sprachkatalogen vorhanden. Die erzeugte Client-Textauswahl entfernt nur einen jetzt unbenutzten alten Suchhinweis (`Ui.text_8296bde358a2ac`); keine Ausweitung der Legacy-Ausnahmen.

## Bestandsbefund und Grenzen

Der produktive Katalog wurde nur gelesen: 107 Projekte, 22 Serieneinträge. „Die Chefin“ und „Die Rosenheim-Cops“ haben jeweils drei noch eigenständige Serieneinträge. Diese werden nicht anhand der Titel automatisch zusammengeführt. Bestehende Adminwerkzeuge erlauben die bewusste Zuordnung unter Erhalt von URLs, Mitwirkungen, Bildern und privaten Personen. Nicht veröffentlichte Entwürfe anderer Mitglieder werden durch die Suche nicht offengelegt; mehrere private Entwürfe können bestehen, aber die zweite identische öffentliche Neuanlage wird verhindert.

Die Produktionsvorprüfung bestätigt PostgreSQL 17.6/UTF8 und den bestehenden `project_series_catalogue_lock` vor INSERT/UPDATE/DELETE. Die neue Spalte ist noch nicht vorhanden. Eine erste Namensabfrage verwendete einen falschen Triggernamen; der anschließende Katalogbeleg mit dem tatsächlichen Namen enthält dessen vollständige Definition. Keine Produktionsmigration, Testveröffentlichung oder Änderung realer Konten vorgenommen.

## Prüfstand

- 96 gezielte vorhandene und neue Tests für Serien, Rechte, Prüfung, Veröffentlichung, Entwürfe, Bildrechte, private Mitwirkungen, Duplikat-API und Profilgestaltung bestanden.
- Zusätzlich der endgültige Datenbankstand in sieben PostgreSQL/PGlite-Fällen bestanden: Bestandswerte einschließlich Mediennachweisen und Credits unverändert; Unicode/Leerzeichen; alte und neue Dubletten; benannte Produktionen/Jahreslücken; Adminkorrektur und Elternlöschung; atomarer Konflikt-Rollback; eingeschränkte Funktionsrechte; erfolgreiche Freigabe eines neuen benannten Teils mit privatem Fremdcredit.
- Die überlappenden Insert-Aufrufe im PGlite-Test laufen über dessen einzelne Verbindung. Sie ersetzen keinen echten Mehrverbindungs-Rennnachweis; die eindeutige Indexregel und der bestehende Transaktionslock bilden den Schutz.
- Gezieltes ESLint und 22 gemeinsame Designprüfungen bestanden. Nachlaufendes ESLint für Formularumbruch und finale Datenbanktests ebenfalls bestanden.
- Die ursprüngliche kompakte Liste ist in 58 Chromium-/WebKit-Fällen bestanden: alle 17 Sprachen bei 320px, alle drei tatsächlichen Profilvarianten bei 320/393/1280px, Jahreslücken, Einzelproduktionen, Zusatzrollen, gleichnamige unterschiedliche IDs, leere Zustände, Fokus, Navigation und echtes Browser-Zurück. Normalzeile in beiden Browsern 114px → 44px.
- Erweiterte Browserprüfung: 90 Fälle in Chromium und WebKit bestanden. Pro Engine 17 Sprachfälle für den einzelnen und aufklappbaren Serienbereich, sechs tatsächliche Detailansichten bei 320/393/1280px, ein Admin-Verwaltungsablauf mit Versionskonflikt und Wiederholen, zwei tatsächliche Neuerstellungen mit vorhandener Serie, erhaltenen Eingaben und neuem benannten Teil, 17 Sprachfälle für die Dublettenabfrage, ein Abfragefehler mit Wiederholen und verworfenen veralteten Treffern sowie die ursprüngliche Suche mit bewusstem Öffnen. Keine automatischen Schreibvorgänge vor der Entscheidung. Neue Text-/Linkflächen behalten mindestens 44px Bedienhöhe, keine horizontale Überbreite.
- Eine anfänglich zu strenge Browser-Höhenerwartung wurde an die erlaubten drei 44px-Zeilen auf 320px mit Adminaktionen angepasst: einzelne Serie 44–88px, mehrere Produktionen geschlossen 88–132px. Es wurde dafür kein Produktlayout vergrößert. Der Browserlauf fand außerdem die bereits vorhandene überlange Produktionsfirma-Feldbezeichnung; deren Umbruch ist korrigiert und in allen Sprachfällen nachgeprüft.
- Der erste erweiterte Build stoppte korrekt an der veralteten Client-Textauswahl. Nach deren Generierung ist die Prüfung aller 17 Sprachkataloge mit 11869 Schlüsseln bestanden; der abschließende vollständige Next-/TypeScript-Build ist mit Exit 0 nach 419 Sekunden bestanden. Alle 41 gebundenen Produkt-/Test-/Migrationsdateien blieben während des Builds hashgleich. Die lokale statische Generierung protokolliert die bereits bekannten fehlenden Supabase-Umgebungswerte; es wurden dafür keine Produktionsgeheimnisse heruntergeladen. Dies ist kein Nachweis realer angemeldeter Liveabläufe.

## Belege und Veröffentlichungsgrenze

Belege liegen unter `/srv/cinegenius/handoffs/20261130-profile-project-list/`. Browserprüfungen rendern tatsächliche Komponenten, tatsächliche Projekt-Neuerstellung/Detailansicht und die gemeinsamen CSS-Regeln mit synthetischen Daten. Identität, nicht betroffene Widgets, private Entwurfsspeicherung und Router-Hooks sind adaptiert; Links verwenden normale Anker. Dies ist kein angemeldeter Live-/Gerätenachweis. Der Browser-Plugin-Zugang war nicht verfügbar; vorhandenes Playwright mit der eingerichteten Chromium-/WebKit-Umgebung verwendet. Keine neue Browserinstallation.

Der aktuelle origin/main wurde vor Abschluss erneut abgeholt und entspricht weiterhin der Basis `87ebce17`. Für diesen neuen Umfang ist eine eigene ausdrückliche Livefreigabe nötig. Danach die genau bezeichnete Migration atomar vor dem abhängigen Webstand anwenden und Rechte, Bestandswerte sowie PostgREST-Verfügbarkeit nachprüfen; kein pauschales `db push` oder Nachfüllen historischer Migrationsregister. Frischen sauberen Hauptstand und origin/main abgleichen und den geschützten Veröffentlichungsweg verwenden. Keine Änderung nativer Quellen oder Installation.
