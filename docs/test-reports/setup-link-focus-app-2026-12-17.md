# Profilabschluss: Linkfeld bei kurzer Ansicht · 17. Dezember 2026

Status: isoliert geprüft auf Basis `83c2c90a`, zur ausdrücklich beauftragten Veröffentlichung an WEB übergeben. Dieser APP-Prüflauf veröffentlicht und installiert nichts. Der bisherige veröffentlichte Profilabschluss ist `7711b73b`; die Veröffentlichung dieser Nachkorrektur erhält einen eigenen WEB-Beleg.

## Reproduzierbarer Befund und Änderung

Bei 320 × 480 CSS-Pixeln fokussierte die Linkprüfung das gesamte 409 Pixel hohe Fieldset. Das ungültige Eingabefeld lag zwischen y=265 und y=309, während die untere Aktionsleiste bei y=291 begann: 18 Pixel waren verdeckt. Der reale Wizard und Linkeditor liefen dabei mit synthetischem Konto, lokalen API-Antworten und der App-Darstellungsmarkierung. Diese kurze Ansicht ist keine echte iPhone-Tastaturprüfung und war nicht Teil der früheren WEB-Prüfungen bei 850 Pixeln Höhe.

Die gemeinsame Validierungsnavigation sucht innerhalb ihres bisherigen Zielbereichs jetzt zuerst ein als ungültig markiertes Eingabefeld. Sie scrollt dessen Beschriftung an den Anfang des sichtbaren Bereichs und fokussiert das Eingabefeld. Ziele ohne solches Unterfeld behalten ihren bisherigen Ablauf. Im abschließenden kurzen App-Prüffall liegt das Feld bei y=108–152 und der vollständige Fehlertext bei y=160–208, oberhalb derselben Aktionsleiste bei y=291. Auch ein fehlerhafter zweiter Link wird gezielt erreicht. Ein Zwischenversuch mit zentriertem Eingabefeld zeigte noch einen teilweise verdeckten Fehlertext; dessen Belege bleiben separat erhalten.

Keine Änderung an Speicherung, Wiederholungs-/Anfrageschlüsseln, Kontozugriff, Veröffentlichungsvoraussetzungen, API-Feldern, Sprachschlüsseln oder Datenbank. Die gemeinsame Funktion gilt für die vorhandenen Validierungsziele; es gibt keine Ausnahme für ein bestimmtes Kundenprofil.

## Abschließende Prüfungen

- 78 gezielte Fach-/Handlerfälle bestanden, einschließlich bestehender Orts-/Berufsfokussierung, Linkkorrektur, Zwischenständen, Abschlussklicks und Wiederholungen. Die DOM-Testfixture bildet das ungültige Unterfeld ausdrücklich ab.
- 19 finale Chromium-Konfigurationen über alle 17 Sprachen mit App-Markierung bestanden: 320 × 480, 393 × 852, 1280 × 850 sowie die übrigen Sprachen bei 393 × 480. Das fehlerhafte Feld und sein vollständiger Fehlertext bleiben sichtbar; Eingaben und ein stabiler Anfrageschlüssel bleiben bei simulierten 503-/429- und Abschlussfehlern erhalten. Schnelle Doppelklicks und Klicks während der Warteanzeige erzeugen keine zusätzlichen Firmenversuche.
- Zwei zusätzliche Konfigurationen ohne App-Markierung bei 320 × 480 und 1280 × 850 sowie zwei gezielte Fälle mit ungültigem zweitem Link bestanden. Diese Prüfungen verwenden synthetische Konten und lokale API-Antworten; fremde Requests sind gesperrt. Frühere überlappende Zwischenprüfungen werden nicht hinzugezählt.
- 22 gemeinsame Designfälle und die Prüfung aller 17 Kataloge mit 14.016 Schlüsseln bestanden. ESLint ohne Fehler; die zwei bereits vorhandenen Hook-Abhängigkeitswarnungen bleiben bestehen.
- Vollständiger lokaler Next-/TypeScript-Bau mit dem vorgeschriebenen 4-GB-Heap: Exit 0 nach 291,996 Sekunden, alle 4.136 erfassten versionierten Eingaben unverändert. Keine Produktionszugänge ergänzt; öffentliche Datenabfragen verwenden bei fehlender Supabase-Konfiguration ihre Rückfallanzeigen. Der erste Lauf endete während der Kompilierung mit Tool-Exit 143 ohne Abschlussbeleg, Ursache nicht belegt. Ein zweiter Lauf mit dauerhaftem Protokoll-/Exit-Recorder, denselben Quellen und Bauoptionen schloss erfolgreich ab. Beide Vorläufe bleiben erhalten.

## Grenzen und Belege

Keine echte Anmeldung, kein OTP, kein Kundenabschluss, keine Produktionsschreibzugriffe, Kundenmitteilungen oder native Installation durch APP. Browserdarstellung und kurze Fensterhöhe belegen keine physische Safari-/WKWebView-/iPhone-Tastaturbedienung. WebKit ist auf diesem Server weiterhin durch fehlende Laufzeitbibliotheken begrenzt. Der bestehende PostHog-Fehlerzugriff fehlt; keine neue Messung, der tägliche Prüfagent bleibt aus. Unabhängige ältere Foto-/Admin-Ortsfehler werden durch diese Fokuskorrektur nicht als behoben ausgewiesen.

Prüfprotokolle, Screenshots und `receipt.safe.json`: `/srv/cinegenius/handoffs/20261217-setup-app-review/`. Die ausführbare Browserprüfung verwendet das vorhandene Playwright, da der Browser-Plugin-Zugang fehlt. Der nachfolgende gehostete Bau, echte Produktionsstatus und gegebenenfalls Kundenkommunikation liegen separat bei WEB.
