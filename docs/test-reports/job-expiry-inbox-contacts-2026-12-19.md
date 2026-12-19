# Job-Ablaufdatum und Kontakte im Website-Postfach · 19. Dezember 2026

Aktueller Status: gemeinsam als `5c08b196` / `dpl_F5gMyqLXU9qBa86NADzD72sW1ZPM` am 19. Dezember 2026 um 12:48:16.789 UTC veröffentlicht. Beide Datenbankmigrationen vorher atomar angewendet und unabhängig nachgelesen. [Gemeinsamer Veröffentlichungsbericht mit Routerkorrektur und offenem Jobs-Browserbefund](jobs-contacts-projects-release-2026-12-19.md). Die folgende Darstellung dokumentiert den ursprünglichen Vorbereitungsstand; ihre damaligen Nicht-Live-Angaben sind historisch.

## Historische Vorbereitung

Status: lokal vorbereitet, nicht veröffentlicht. Ausgangsstand `7d3d805f12aa2eea79e3c15ef8079675364576cc`. Keine gehostete Migration, reale Anmeldung, Kundenmail oder Änderung von Kundeninhalten.

## Verhalten

Beim Erstellen oder Bearbeiten eines Jobs ist „Anzeige sichtbar bis“ erforderlich. `metadata.job_expiry` speichert eine echte Kalenderangabe und die beim ersten Auswählen ermittelte Browserzeitzone. Die Anzeige bleibt einschließlich dieses Tages öffentlich; die öffentliche Datenprojektion schließt sie danach aus. Arbeits-/Drehtage bleiben unabhängig. Ein begonnenes privates Inserat darf ohne Datum gespeichert werden. Bestehende undatierte Jobs werden weder automatisch datiert noch entfernt; beim nächsten Bearbeiten/Einreichen/Freigeben ist ein Datum erforderlich.

Abgelaufene Jobs bleiben im eigenen Bereich erhalten. „Verlängern“ öffnet den vorhandenen Editor. Das neue Datum ist eine Inhaltsänderung und durchläuft die bestehende Moderation erneut; es gibt weder automatische Wiederveröffentlichung noch Löschung von Bewerbungen. Eigenes Bearbeitungsrecht und aktuelle Inhaltsrevision werden geprüft. Ein inzwischen überholter Stand darf kein neueres Datum überschreiben. Öffentliche Ansichten und Bewerbungen verwenden die vorhandene öffentliche Projektion; bereits geöffnete Seiten werden nicht aktiv entfernt und behalten ihre bisherigen Cache-/Neuladegrenzen.

Jobs mit ausdrücklich gesetztem Ablaufdatum sind vom unabhängigen alten 90-Tage-Bestätigungszyklus ausgenommen. Alte Erinnerungslinks zeigen das Jobdatum und führen zum Editor. Andere Inserate und undatierte Altjobs behalten den bisherigen Zyklus. Die Migration ergänzt die aktuellen Funktionsdefinitionen kontrolliert; Konto-/Firmenrechte, Versandbelege, Zustellprüfung und vorhandene Servicebedingungen bleiben erhalten. Keine Laufzeitflags oder Erinnerungsfristen geändert, keine Mail gesendet.

Im Website-Postfach stehen unter der Überschrift zwei sichtbare Schaltflächen „Homies“ und „Kollegen“. Sie führen zur bestehenden privaten Kontaktliste bzw. deren bereits vorhandenen Favoriten. Es gibt keine zweite Kontaktablage. Die bisherige Suche, Nachrichtenfunktion, kontogebundene Rechte, Entwurfsschutz und echtes Browser-Zurück bleiben erhalten. Der native Kopfbereich ist unverändert.

## Nachweise

- 65 unterschiedliche Fachfälle in Job-Datum/API/SQL, bestehender Angebotsmoderation und Erinnerungstransport bestanden: `expiry-freshness-final.log` enthält 64; die anschließenden zwölf SQL-Fälle in `expiry-db-final.log` enthalten elf überlappende und einen zusätzlichen Fall. Nicht addieren.
- 105 angrenzende Fälle zu Nachrichten-Navigation/Laden, regionaler Suche und Job-/Projektübersetzungen bestanden (`adjacent-2.log`).
- Tatsächliche React-Komponenten in lokalem Chromium: 25 Kombinationen über 19 Sprachen und 320/393/1280px prüfen Pflichtdatum, Speichern, Zeitzone, Kontaktwechsel, ungespeicherten Entwurf und Zurück. Weitere zehn Browserkonfigurationen prüfen alte Erinnerungslinks mit künftigem/abgelaufenem Jobdatum bei Deutsch/Englisch/Arabisch. Keine Kundenkonten, kontrollierte Daten/Transporte und Next-Router-Adapter; kein echter angemeldeter End-to-End- oder Safari-/Gerätenachweis.
- SQL wird in einer isolierten PGlite-Datenbank auf vorhandenen Moderations-/Erinnerungsfixtures ausgeführt, einschließlich realer Übergänge, Tagesgrenzen, Sommer-/Winterzeit, alter Erinnerungen, unveränderter Funktionsidentitäten/-rechte und Sichtbarkeit. Das ist keine vollständige Kopie des aktuellen gehosteten Schemas; deren Integrations-/Restoreprüfung gehört vor eine Veröffentlichung.
- 19 Sprachkataloge, 14.136 Schlüssel, null ungeprüfte Quelltexte. Gemeinsame Designfälle und gezieltes Lint separat belegt. Die zwölf bereits vorhandenen Dashboard-/Inserat-Lintbefunde sind zum Ausgangsstand inhaltlich identisch; keine neuen Befunde. Zusätzliche Status-/Serverdateien ohne Lintbefund.
- Vollständiger lokaler Next-/TypeScript-Bau bestanden: Exit 0, 238,740 Sekunden, 4.174 unveränderte Eingabedateien (`build.safe.json`). Anschließend ausschließlich dieser Prüfbericht und die beiden Bestandsdokumente ergänzt.

## Gegenbelege und Grenzen

Der erste SQL-Gegenfall fand eine fehlende Datumsprüfung bei der Freigabe eines bereits öffentlichen undatierten Altjobs; korrigiert und erneut geprüft. Alte Moderations-/Erinnerungstestlader kannten neue bzw. schon vorher vorhandene reine Hilfsimporte nicht; Fixtures wurden ergänzt, ohne Produktrechte oder Assertions zu lockern. Ein neu aufgebauter Altjob war im Test nicht eingereicht; den echten Einreichungsschritt ergänzt. Die erste zusätzliche Browserassertion verglich einen nicht interpolierten Sprachtext; ausschließlich den Prüfablauf korrigiert. Alle früheren Logs bleiben erhalten.

Der erste Gesamtbau kompiliert, endete während der Typprüfung mit äußerem Exit143 ohne vollständigen Abschlussbeleg. Ursache nicht belegt; der verbliebene eigene Typprüfer wurde gezielt beendet, vor erneutem vollständigem Bau. Keine Prüfung abgeschaltet. PostHog-Fehlernachlese weiterhin durch fehlendes `error_tracking:read` eingeschränkt; keine neue Messung. Täglicher Website-Prüfagent bleibt aus.

## Veröffentlichung

Neue Migration `20261219112942_job_listing_expiry.sql` ist nur lokal vorhanden. Vor einem ausdrücklich beauftragten Livegang: tatsächliche gehostete Definitionen/Abhängigkeiten und Wiederherstellungspins prüfen, Migration atomar anwenden und nachlesen, aktuellen Hauptstand/Identität prüfen, regulären geschützten vollständigen Websitebau verwenden, danach anonyme/angemeldete Prüfumfänge ehrlich getrennt nachweisen. Geprüfte Vorbereitung ist keine Livefreigabe.

Belege: `/srv/cinegenius/handoffs/20261219-job-expiry/`. Das gesondert abgestimmte öffentliche Projektphasenpaket ist nicht Bestandteil dieser Änderungen.
