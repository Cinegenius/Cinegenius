# Firmenkatalog, CSV und Marktplatz · 14. Dezember 2026

Status: **lokal vorbereitet, nicht veröffentlicht**. Keine gehostete Migration, kein Pixloc-Import, keine Kundenmail und keine Zahlung.

## Ergebnis und Umfang

Im Firmenprofil stehen ein durchsuchbarer Katalog und eine öffentliche Artikeldetailseite zur Verfügung. Unternehmen verwalten Artikel manuell oder importieren eine CSV nach ausdrücklicher Vorschau. Das Startkontingent beträgt 200 veröffentlichte Artikel und 50 für den normalen Marktplatz ausgewählte Katalogartikel. Auswahl veröffentlicht keinen Entwurf. Kategorien, Kauf/Miete/beides, Währung und Stückzahl bleiben strukturiert. Die Standardsortierung mischt Anbieter; bewusst gesetzte Filter und Preissortierungen bleiben erhalten. Der Katalog ersetzt die bisherige auf zwölf Einträge begrenzte öffentliche Equipmentliste. Verfügbarkeit und Zustand bleiben sichtbar; der alte Verwaltungsweg für zusätzliche Equipmentfelder bleibt erhalten.

Dieselbe Artikel-ID wird im Firmenprofil, Marktplatz, in der Prüfung und als Anfragebezug verwendet. Anfragen führen zum geprüften Firmeninhaber im bestehenden CineGenius-Postfach. Der Artikel kann ausdrücklich an den Nachrichtentext angehängt werden, ohne vorhandenen Text zu ersetzen oder automatisch zu senden. Firma, Artikel, Empfänger und aktuelles Konto werden geprüft. Beim Gesprächswechsel wird alter Artikelkontext entfernt.

CSV: maximal 3 MB/5.000 Zeilen; stabile Referenz aktualisiert vorhandene Artikel. Fehlende Zeilen werden nicht gelöscht. Geänderte veröffentlichte Inhalte verlieren gemäß bestehender Moderation ihre Freigabe; unveränderte Wiederholungen bleiben unverändert. Kein automatischer Abruf externer Bilder oder fremder Websites. Bilder nutzen den bestehenden geschützten Upload. Private Entwürfe bleiben konto- und firmengebunden, mit Wiederaufnahme und Versionsschutz.

[Bedienung, Datenvertrag und spätere Pakete](../company-catalog.md). Beide Website-/App-Inventare sind aktualisiert. Native Clients müssen Firmenartikel anhand von `catalog_source`, `company_slug` und ID öffnen; eine Geräteabnahme oder native Veröffentlichung ist damit nicht behauptet.

## Prüfung

- **102 abschließende Fachfälle bestanden**: 28 neue Parser-/Datenbank-/API-/Kontakt-/Entwurfsfälle, zwei öffentliche Firmenfälle und 72 Marktplatz-/Kategoriefälle. Die lokale PGlite-Prüfung führt die echte neue Migration zusammen mit dem bestehenden Moderationsvertrag aus. Sie prüft u. a. 2.000 private Importartikel, die 200er-Veröffentlichungsgrenze, die 50er-Auswahlgrenze, unveränderten Wiederimport, atomaren Rollback, veraltete Vorschauen, Rollenentzug, fremde Artikel, Bildbestand und erneute Moderation.
- Verbundlauf für Nachrichten, Entwürfe, Adminprüfung und Proxy: 133 von 134 bestanden. Eine neue Testannahme erwartete einen Auth-Helferaufruf statt der tatsächlichen geschützten 401-Antwort. Nach Korrektur nur dieser Assertion bestanden **alle 42 Proxyfälle**. Dieser überlappende Nachlauf wird nicht als zusätzliche unabhängige Gesamtabdeckung addiert.
- **28 tatsächliche Chromium-Komponentenkonfigurationen**: öffentliche Katalogfilter in 17 Sprachen bei 320 px; Importvorschau, ausdrückliches Ignorieren unbekannter Spalten, Auswahl, Entwurfswiederaufnahme und Speicherung bei 320/1440 px; Ladefehler/Wiederholung; Artikelbezug im echten Nachrichtenformular in DE/EN/FR bei 320/1440 px; Anbieterfilter, Kategorienübersicht, Firmenname, Kauf-/Mietkennzeichnung und korrekter Artikellink im echten Marktplatz bei 320/1440 px. Keine Seiten-/Konsolenfehler in den erfolgreichen Läufen. Framework-/Identitätsadapter und synthetische HTTP-Antworten; SQL-/HTTP-Zugriffsregeln separat geprüft. Keine echten Kundennachrichten oder Kontospeicherungen.
- 17 Sprachkataloge mit **13.893 Schlüsseln**, keine zu prüfenden Quelltextliterale; **22 Designfälle bestanden**. Die abschließende gezielte Lintprüfung hat keine Fehler und zwei bereits auf HEAD vorhandene Marktplatzwarnungen. In den ebenfalls berührten alten Firmen-/Dashboarddateien bestehen vier Fehler und vier weitere Warnungen bereits auf HEAD; separat gebundener Baselinevergleich.
- Vollständiger finaler Next-/TypeScript-Bau **Exit 0, 170,118 Sekunden**. 3.015 gebundene Quell-, Konfigurations-, Test- und SQL-Eingaben blieben während des Baus unverändert. Kein gehosteter Bau oder Livegang.

## Gegenbelege und Grenzen

Die alte Marktplatz-UI-Suite verwendet inzwischen unvollständige Komponenten-/Hook-Fixtures und Annahmen über die frühere flache Liste. Nach Ergänzung der fehlenden bereits bestehenden Abhängigkeiten bleiben **19 bestandene und 28 fehlgeschlagene Fälle**. Dieselben 28 Namen schlagen auch mit den unveränderten HEAD-Produktdateien in derselben Fixture fehl. Diese Suite wird ausdrücklich nicht als grün bezeichnet. Die neuen Katalog-/Marktplatzabläufe wurden zusätzlich mit den tatsächlichen React-Komponenten im Browser geprüft.

Frühe lokale Läufe scheiterten an fehlenden Testimporten, einem falschen Namen für bestehende Nachrichtenfunktionen, unvollständigen Nachrichten-/Orts-Fixtures, einer zu frühen Assertion vor dem Filter-Debounce sowie der Annahme eines nativen Selects statt des tatsächlichen Listbox-Steuerelements. Die entsprechenden Logs bleiben erhalten. Produktbefunde aus der Nachprüfung wurden korrigiert: Typisierung der dynamischen Supabase-Projektion, lokalisierter „Alle“-Anbieterfilter, Firmenname in der Kategorienübersicht und Erhalt der vorhandenen Verfügbarkeits-/Zustandsanzeige.

Der erste vollständige Bau kompilierte, scheiterte aber an der Typisierung der dynamischen Facettenprojektion. Eine nachfolgende eigenständige Typprüfung wurde versehentlich ohne den dokumentierten lokalen 4-GB-Heap gestartet und endete am 2-GB-Standardlimit. Keine Änderung an Vercel-Tarif, Produktionsspeicher oder Prüfregeln. Der abschließende vollständige Bau verwendet den bestehenden dokumentierten lokalen 4-GB-Aufruf.

Die Migration wurde bisher ausschließlich lokal ausgeführt. Der gehostete Schemazugriff war lesend und bestätigte relevante bestehende Spaltentypen. Vollständige gehostete Schema-/Funktions-/Restoreparität ist keine Behauptung dieser lokalen Prüfung. Vor Aktivierung sind aktuelle Konto-/Team-Lösch- und Restorebindungen mit der neuen Schemaergänzung abzugleichen. Alte Daten, Rollen, Medien und Aufbewahrungsregeln bleiben erhalten.

PostHog-Fehlernachlese ist weiterhin durch fehlendes `error_tracking:read` blockiert. Keine neue Erfassung und keine Aktivierung des täglichen Prüfagenten. Keine WebKit-, physische Geräte-, echte Pixloc-CSV- oder native Clientabnahme. Katalogartikel im öffentlichen Such-/Kartenweg bleiben an Veröffentlichung und Firmen-Kartenwahl gebunden; private Anschriften werden nicht ergänzt.

## Belege

Arbeitszweig `codex/company-catalog-20261214`, Ausgangsstand `01ecb38603c9a3ea7c2017157b8775cef07325cf`. Privater Abschlussordner: `/srv/cinegenius/handoffs/20261214-company-catalog/`. Dort liegen Prüfprotokolle, synthetische Browsernachweise, Hashbindung und endgültiger Quellcommit. Dieser Stand wurde nicht nach main integriert, nicht auf Produktion migriert und nicht veröffentlicht.
