# PostHog als fester Teil der Websiteprüfung · 6. Dezember 2026

Markus hat ausdrücklich beauftragt: „du sollst mit posthog zusammen arbeiten und immer checken“. PostHog gehört deshalb ab jetzt bei relevanten Websiteänderungen und Fehlermeldungen zum normalen Prüfablauf. Eine automatische Dauerüberwachung ist damit noch nicht technisch aktiviert. Der alte allgemeine tägliche Website-Prüfagent bleibt separat deaktiviert; kein verdecktes Wiederanschalten dieses alten Ablaufs.

## Verbindlicher Arbeitsablauf

1. Das vorhandene EU-Projekt **CineGenius / 346367** prüfen; keine zweite Messung oder neues Projekt anlegen. Bei relevanten Aufgaben vor der Änderung die verfügbaren passenden Ereignisse, Zeitraum, Fehlerkategorien und vorhandenen Auswertungen lesen. Bestehende Definitionen wiederverwenden und fehlende Zugriffsrechte offen benennen.
2. Beobachtungen mit dem tatsächlich ausgelieferten Programm und dem gemeldeten Ablauf abgleichen. Ein sichtbarer Formularfehler ist kein Beweis für einen Serverdefekt; ein fehlender Abschluss ist kein Beweis, dass jemand festhängt. Mehrere Ereignisse können vom selben Browser stammen. Anonyme Browserkennungen sind keine verifizierten Mitgliederzahlen.
3. Nach relevanten Veröffentlichungen dieselben verfügbaren Signale erneut prüfen, sobald neue Daten vorhanden sind. Zeitraum, Veröffentlichung, Datenfrische und Prüfgrenzen festhalten. Ohne neue passende Ereignisse keinen erfolgreichen Liveablauf behaupten. Keine künstlichen Kundenaktionen oder echten Konten-/Inseratänderungen zur Erzeugung von Messwerten.
4. PostHog ergänzt gezielte Funktions-, Browser- und Geräteprüfungen. Produktänderungen weiterhin testen; Analytics-Zahlen ersetzen weder Zugriffsprüfungen noch eine echte Bedienabnahme.
5. Zustimmung, Ablehnung, private Pfade und bestehende geschlossene Ereignisfelder erhalten. Keine Formularinhalte, Passwörter, Codes, E-Mails, Kontokennungen, Rohfehlermeldungen oder Sitzungsaufzeichnungen neu erfassen. Zusätzliche Messwege müssen separat entworfen, geprüft und regulär veröffentlicht werden.

## Tatsächlicher Lesecheck am 6. Dezember

Die Verbindung erreicht das richtige EU-Projekt. Projektzeitzone ist UTC; Nutzerberichte nennen Zeiten in Europe/Berlin. Ein Startdashboard mit neun gespeicherten Standardauswertungen ist vorhanden. Diese Auswertungen nutzen Seitenaufrufe, teilweise Bildschirm-/Autocapture-Ereignisse, aber keine der gezielten Einrichtungsmeldungen. Die neun gelisteten Auswertungen enthalten keine verknüpften Warnungen. Die vollständige Warnungsliste ist mit dem aktuellen Zugang nicht lesbar; deshalb keine Aussage, dass projektweit garantiert keine Warnungen existieren.

Die einmalige Ereignisinventur der letzten sieben Tage liefert sieben Ereignisarten. Darunter 15 `setup_error`-Episoden bei zehn aufgezeichneten anonymen Browseridentitäten. Alle 15 gehören zur groben Kategorie `validation_or_request`:

| Ablauf / Schritt | Erfasste Fehler | Anonyme Browseridentitäten |
| --- | ---: | ---: |
| Registrierung / Zugangsdaten | 7 | 4 |
| Registrierung / Bestätigung | 1 | 1 |
| Crew-Einrichtung / Details | 5 | 3 |
| Talent-Einrichtung / Details | 1 | 1 |
| Firmen-Einrichtung / Details | 1 | 1 |

Die Identitäten der Zeilen sind nicht additiv. Parallel wurden elf Registrierungsabschlüsse und 13 Einrichtungsabschlüsse erfasst (sieben Crew, vier Firmen, eine Location, ein Talent). Das sind Beobachtungen mit Zustimmung, keine vollständige Konto-/Veröffentlichungsbilanz und keine berechnete Abbruchquote. Interne Aktivität ist in dieser explorativen Rohabfrage nicht vollständig ausgeschlossen; die drei bekannten synthetischen Ereignisse vom 24. November liegen außerhalb des Fensters. Die vorhandene Testkohorte wurde durch die Rohabfragen nicht automatisch angewandt. Diese Zahlen sind keine neu gespeicherten oder zertifizierten Kennzahlen.

Die bestehenden Mitgliedsanmeldungen, Passwortwiederherstellung, eigenständige Inserat-/Uploadwege und native Work-Werkzeuge werden durch den veröffentlichten Einrichtungsvertrag nicht erfasst. Ausnahme-Autocapture und Session Replay sind deaktiviert. Gerade der gemeldete Passwortfehler kann deshalb aus diesen Daten nicht nachträglich erklärt werden. Siehe [bestehenden Analytics-Vertrag](posthog-analytics.md) und [Einrichtungsumfang](posthog-setup-20261124.md).

## Vorbereiteter nächster Schritt: regelmäßige Kontrolle

Zuerst ein gezieltes Einrichtungsdashboard mit den vier vorhandenen Ereignissen, getrennt nach Registrierung/Profilassistent und Bereich, sowie Fehleraufteilung nach Schritt. Die vorhandenen neun allgemeinen Auswertungen bleiben bestehen. Sinnvolle Warnungen müssen an der kleinen tatsächlichen Datenmenge geprüft werden; keine Alarmierung allein wegen ausbleibender Registrierungen oder wegen einzelner erwartbarer Pflichtfeldfehler.

Für eine technische Prüfung rund um die Uhr sind regelmäßige PostHog-Warnungen vorgesehen. Ein stündlicher, einfacher Schwellenwertcheck ist der erste zu prüfende Vorschlag, noch keine aktivierte Einstellung. Vor Aktivierung genaue Kennzahl, Schwelle, Kontrollabstand und gewünschtes Empfängerziel festlegen, vorhandene Warnungen auf Doppelungen prüfen und die Regel gegen historische Werte simulieren. Keine neuen KI-Scouts oder kostenpflichtigen KI-Anomalieprüfungen für diese erste Fassung. Keine Nachrichten an Dritte ohne ausdrücklichen Auftrag.

Der aktuelle Connector darf Daten lesen, aber weder diese Auswertungen speichern noch Warnungen einrichten. PostHog meldet konkret fehlende Rechte. Für die nächste Fassung bestehende Leserechte erhalten und gezielt ergänzen:

- `insight:write`, `dashboard:write`, `alert:write` (Schreibrechte schließen die jeweiligen Leserechte ein).
- `error_tracking:read` für vorhandene Fehlerberichte, `action:read` und `data_catalog:read` für Schema-/Definitionsabgleich.

Keine Rechnungs-, Löschfristen-, Feature-Flag-, Mitarbeiter- oder allgemeinen Projektschreibrechte nötig. Eine Browseranmeldung bei PostHog erweitert den Connector nicht; er muss mit den zusätzlichen Freigaben neu autorisiert werden. Falls die Verbindung über einen persönlichen Schlüssel eingerichtet ist, dessen bereichsgebundene Freigaben in den Verbindungseinstellungen aktualisieren. Schlüssel niemals im Chat veröffentlichen.

**Stand:** Fester Arbeitsablauf dokumentiert und aktueller Lesecheck durchgeführt. Regelmäßige Warnungen noch nicht erstellt; Verbindungserweiterung und konkrete Regel-/Empfängerfestlegung stehen aus. Keine Website-/Datenbank-/Provider-Einstellung geändert, kein neuer Release, keine neue Datenerfassung und kein Kundenversand. Belege: `/srv/cinegenius/handoffs/20261206-posthog-monitoring/`.

Quellen für die Verbindung: [PostHog API scopes](https://posthog.com/docs/api/scopes); aktuelle Connector-Metadaten zu `alert-create`, `insight-update`, `dashboard-update` und `error-tracking-issues-list` sowie die serverseitige Anleitung `posthog:authoring-insight-alerts`.
