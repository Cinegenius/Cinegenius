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


## Veröffentlichung durch WEB · 17. Dezember 2026

Nach Markus’ ausdrücklichem „dann stell live“ als Runtime `2d7e430a1b0dbfaa5f0122743e0d7933964347f1` / Deployment `dpl_B81fr1r4ecjQW9DnHRLC5bGZrerN` veröffentlicht, Abschluss 16:46:28 UTC. Drei geprüfte Dateien auf sauberen Hauptstand übernommen; `main == origin/main`. Der reguläre geschützte Produktionsaufruf einschließlich vollständigem gehostetem Next-/TypeScript-Bau bestand mit Exit 0 nach 124,872 Sekunden. Alle 4.137 Releaseeingaben und 44 Umgebungsmetadaten unverändert; keine parallele Veröffentlichung.

Zwölf lesende Live-HTTP-Fälle auf beiden .co-Einstiegen sowie vier tatsächliche anonyme Chromium-Konfigurationen für Anmeldung/Registrierung bei 393/1280 Pixeln bestanden. In allen vier Fällen lud Clerk vollständig; keine Seitenfehler, fehlgeschlagenen Requests oder HTTP-Fehler im Browser. Geschützte Profil-/Onboarding-Endpunkte blieben anonym 401/no-store. Keine echte Anmeldung, OTP-Anforderung oder Kundenspeicherung ausgeführt. .de ausschließlich über Provider-Aliasmetadaten bestätigt.

Die kurze Runtime-Nachlese von 16:46:28 bis 16:46:55 UTC lieferte keine Fehlerdatensätze; sie ist kein dauerhafter Wirksamkeitsbeweis. PostHog-Fehlerzugriff weiterhin durch fehlendes `error_tracking:read` begrenzt. Keine neue Messung, Migration, Kapazitäts-/Tarifänderung oder Aktivierung des täglichen Prüfagenten. Native physische Bedienung und tatsächlicher Kundenabschluss bleiben getrennt.

Die zusätzlich beauftragte einmalige Supportmail wird separat abgewickelt: Nach frischer Prüfung blieben elf der ursprünglich 14 Konten offen; drei inzwischen abgeschlossene Konten wurden ausgeschlossen. Für die elf fehlt eine gespeicherte Sprache, deshalb verwendet die Nachricht den ausdrücklich bestätigten englischen Ersatztext. Nach Markus’ zusätzlichem „ok dann schick los“ wurden alle elf Nachrichten einzeln über den bestehenden Workspace-/Gmail-Absender `hello@cinegenius.co` mit der vorhandenen Team-Signatur versendet. Der lokale Mailchat hat jede Adresse mit genau einem Treffer unter „Gesendet“ abgeglichen, ohne CC/BCC. Versandaktionen 16:57:11–17:02:47 UTC; bei der anschließenden Prüfung keine Unzustellbarkeit festgestellt. Der Eintrag unter „Gesendet“ ist kein Nachweis des Eingangs beim Empfänger. Abschlussbeleg: `/srv/cinegenius/handoffs/20261217-setup-retry-mail/receipt.safe.json`. Kein automatischer Profilabschluss und keine neue Erinnerungsautomatik.

Produktionsbeleg: `/srv/cinegenius/handoffs/20261217-setup-link-focus-release/receipt.safe.json`. Private Empfänger-/Versandnachweise separat unter `/srv/cinegenius/handoffs/20261217-setup-retry-mail/`.
