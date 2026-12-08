# Gemeinsame Aufgaben und Bearbeitungsverlauf

Stand: 8. Dezember 2026. Auf `25ec78c4` vorbereitet, **nicht veröffentlicht**. Die vorherige, ebenfalls unveröffentlichte vereinfachte Servicevergabe bleibt erhalten.

## Bedienung

- **Adminbereich → Prüfungen → Aufgaben** bündelt tatsächlich offene Prüfungen und betreute Location-/Marktplatzanfragen. Filter: offen, mir zugewiesen, unzugewiesen, wartet, fällig, erledigt; zusätzlich Land, Bereich und Titelsuche. Je Seite maximal 30 Einträge. Zähler verwenden dieselben Rechte und Suchbedingungen wie die Liste.
- **Bearbeitung** erlaubt Übernehmen, Übergabe an berechtigte Kollegen, Wiedervorlage, Warten und Weiterbearbeiten. Nur Hauptadmins können Aufgaben anderer Bearbeiter neu verteilen. Die Wiedervorlage ist eine interne Zeitmarkierung, keine neue E-Mail-Automation. Eingabe und Anzeige verwenden die lokale Zeitzone des Mitarbeiters.
- Die verbindliche Prüfung erfolgt weiterhin in den bestehenden Detailansichten. Eine abgeschlossene Freigabe bleibt abgeschlossen; das Organisieren einer Aufgabe veröffentlicht oder verifiziert nichts. Bei geänderten Quelldaten werden alte Eingaben abgewiesen und alte Wiedervorlagen nicht als aktuell dargestellt. Fehlgeschlagene Eingaben bleiben im Formular.
- **Adminbereich → Team & Verwaltung → Bearbeitungsverlauf** verbindet die vorhandenen globalen, Länder- und Serviceprotokolle. Sichtbar sind Name, Aktion, Zeitpunkt, vorhandener Titel/Grund und das gespeicherte Ergebnis. Ein Klick auf den Namen filtert nach der Person. Ältere Einträge besitzen nicht immer Titel, Länderzuordnung oder einen Vorher-nachher-Vergleich; fehlende Informationen werden nicht nachträglich erfunden. Globale Altprotokolle bleiben bei den Hauptadmins.
- Hauptadmins sehen alle berechtigten Bereiche, Länderteams ausschließlich ihre aktuellen Länder-/Prüfrechte und Service-Mitgliedschaften. Betreute Angebote und öffentliche Moderation bleiben getrennte Rechte. Service-Angebotsereignisse führen in die passende Serviceübersicht; Fall- und Länderaufgaben öffnen ihre Detailansicht im gemeinsamen Adminrahmen. Apps verwenden den bestehenden App-Prüfbereich.
- Die linke Leiste bleibt erhalten; auf dem Handy stehen die gleichen Einstiege im Adminmenü. Suchfilter sind dort zunächst eingeklappt. Der Rückweg aus Aufgaben erhält den Länderfilter. Bestehende alte Audit-Links bleiben erreichbar, die Seitenleiste bietet einen gemeinsamen Verlauf.

## Daten und Zugriff

Migration `20261208194543_admin_work_history.sql`, mit Supabase CLI 3.2.0 erzeugt, ergänzt drei Spalten an bestehenden Arbeitstabellen und sechs private Funktionen. Bestehende Inhalte werden nicht umgeschrieben. Vorhandene Funktionskörper, Identitäten und ACLs bleiben im lokalen Datenbanktest unverändert. Die gehostete Datenbank wurde nicht geändert.

Alle Aufrufe erfordern die vorhandene persönliche Admin-Passwortfreigabe, aktuelle serverseitige Rechte, passende Anfrageherkunft und Kontobindung. Browserdatenbankrollen können die neuen Funktionen nicht ausführen. Änderungen sperren Quelle/Arbeit und prüfen die erwarteten Versionen atomar; Konflikte verwenden `PT409`. Zielrechte werden erneut geprüft. Gesperrte/unbestätigte Zielkonten werden abgewiesen. Der Schreibweg respektiert den bestehenden Kontolöschschutz für handelnde und übernehmende Konten.

Namen werden nur für bereits erlaubte Ergebnisse gesammelt gelesen: interner Teamname, Profilname, bei Bedarf bestehender Anmeldedienst. Keine E-Mail-Adressen oder Aktivitätsdaten gehen in diese Anzeige. Nach der Namensauflösung wird der Zugriff erneut gelesen. Bestehende Löschregeln entfernen quellgebundene Aufgaben bzw. anonymisieren ausgeschiedene Bearbeiter. Geschäftliche Servicefälle folgen weiterhin den vorhandenen Aufbewahrungs-/Löschabläufen. Keine zusätzliche Kopie privater Kontakte, Notizen oder Nachrichten im Verlaufsleser.

## Prüfungen und Grenzen

104 unterschiedliche Fachfälle bestanden: 103 im abschließenden gemeinsamen API-/SQL-/Namen-/Navigation-/Team-/Passwort-/Löschlauf und ein anschließend ergänzter Gegenfall für den Service-Angebotsrückweg. Die zugehörige API-Suite mit 40 Fällen wurde vollständig erneut geprüft; überlappende Ergebnisse werden nicht addiert. Tatsächliche lokale PostgreSQL-Ausführung über PGlite: Ländergrenzen, reine Leserechte, unabhängige Servicezugänge, Übergabe, Quellen-/Arbeitskonflikte, Wartestatus, Fälligkeit, Freigabeabschluss, blockierte Konten, bestehende Löschung, Funktions-/ACL-Erhalt und stabile Seitennavigation. Die Testdatenbank rekonstruiert die benötigten vorhandenen Module; vollständige Parität zum gesamten aktuellen gehosteten Katalog wird nicht behauptet.

33 tatsächliche Chromium-Komponentenkonfigurationen bestanden: 30 im abschließenden Hauptlauf, drei ergänzende Durchläufe für mobile Filter und eine mexikanische Zeitzone. Alle 17 Sprachen und 320/393/1280 Pixel enthalten; kontrollierte Antworten und synthetische Personen. Übernehmen, Übergabe, Wiedervorlage, Wartestatus, Konflikte, Fehler/Wiederholen, Konto-Wechsel, lesender Zugang, Personenfilter, Fall-Detail und echter Rückweg zur gefilterten Aufgabenliste geprüft. Keine unerklärten Seiten-/Konsolenfehler, keine horizontalen Überläufe. Browser-Plugin nicht verfügbar; vorhandenes Playwright verwendet. Tatsächliche angemeldete Live-Bedienung, WebKit, physische Geräte und VoiceOver bleiben separat.

22 gemeinsame Designfälle, alle 17 Sprachkataloge und ESLint bestanden. Vollständiger abschließender lokaler Next-/TypeScript-Bau mit **Exit 0 nach 122,953 Sekunden**, alle **3430** gebundenen nicht-dokumentarischen Eingaben unverändert. Ohne Produktivgeheimnisse nutzte die lokale statische Inhaltserzeugung ihre vorhandenen Datenbank-Fallbacks; daraus folgt keine Live-Inhaltsprüfung. Der erste Build endete nach erfolgreicher Kompilierung in der Typprüfung mit Exit 143; Ursache nicht bestätigt. Der Abschlusslauf lief unabhängig vom kurzlebigen Befehlsfenster bis zum gespeicherten Ergebnis. Frühere Testsyntax-/Auswahlnamens-/Selektorfehler sind separat erhalten. Explizite zugängliche Namen an den neuen Auswahlfeldern wurden verbessert; die bestehenden Fallfelder waren sichtbar und erforderten eine präzisere Testauswahl.

PostHog: Tabellenstruktur lesend bestätigt, benötigte Taxonomienachlese durch fehlendes `action:read` blockiert. Keine Wirksamkeitsbehauptung, keine neue Erfassung privater Adminabläufe; täglicher Prüfagent bleibt aus. Keine Kundenmail, tatsächliche Rollenänderung, native Installation oder Veröffentlichung.

## Veröffentlichung und Rückweg

Vor einem später angeforderten Livegang die aktuelle Hauptlinie abgleichen, das SQL-Migrationsregister prüfen, nur die genannte Migration anwenden und die bestehenden Konto-/Team-/Restore-Verträge mit frischen Sicherungs-/Wiederherstellungsbelegen prüfen und binden. Erst dann den sauberen identischen Hauptstand über den regulären geschützten Veröffentlichungsweg ausliefern und die echten Hauptadmin-/Länderteamabläufe nachprüfen. Keine Abschluss- oder Löschfreigabe aus diesen lokalen Tests ableiten.

Bei einem Anwendungsrückweg auf die vorherige Runtime die additiven Spalten und gespeicherten Aufgaben erhalten. Kein ungeprüftes Löschen von Verlauf oder Wiedervorlagen als Rollback.

Belege: `/srv/cinegenius/handoffs/20261208-admin-work-history/`, insbesondere `tests-final.log`, `destinations-final.log`, `browser/results-final-30.json`, `browser/results-extra.json`, `build-final.safe.json`, die gebundenen Eingaben, Prüfprotokolle und `posthog-blocked.json`.
