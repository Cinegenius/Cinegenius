# Firmenwebsite: Workshops und Termine · 16. Dezember 2026

Status: vorbereitet, nicht veröffentlicht. Auftrag über den von Markus beauftragten Respond-Chat übernommen; Markus bestätigt den Livegang in WEB CODEX. Die Produktionsreihenfolge bleibt Work → öffentliches Smart → Firmenwebsite. Keine produktive Quelle verbunden, keine Kundenmail, kein automatischer Start anhand eines vorhandenen Profil-Links.

## Verhalten

Eigentümer und angenommene Firmenadmins finden „Workshops & Termine“ im Firmen-Dashboard. Sie wählen eine öffentliche Seminar-/Kalenderseite ihrer eingetragenen Website, prüfen die Vorschau und aktivieren ausdrücklich. Die Aktivierung ruft die Quelle nochmals ab und verlangt dieselbe Inhalts-Prüfsumme. Änderungen zwischen Vorschau und Bestätigung verlangen eine neue Vorschau. Andere Firmenmitglieder dürfen die Verbindung nicht verwalten.

Der Abstand beträgt wahlweise 3, 7, 14 oder 28 Tage, zunächst 7. Manuelles Aktualisieren, Pausieren und Entfernen sind vorhanden. Die bestehende WordPress-Erweiterung unterstützt alternativ sofortige Änderungsmeldungen mit einem eigens erzeugten, widerrufbaren Verbindungsschlüssel. Der normale automatische Abgleich benötigt keine KI. Nicht unterstützte Kalender bleiben ausdrücklich unverändert; es werden keine Termine erfunden.

Die importierten Termine erscheinen im öffentlichen Firmenprofil. Es wird keine Organisation automatisch erzeugt und kein Newsbeitrag automatisch veröffentlicht. Manuell angelegte Inhalte, Newsfreigaben und die bestehenden Organisationsregeln bleiben erhalten. Firmenfreigabe und unveränderte Website werden beim Konfigurieren, Arbeiten und öffentlichen Lesen erneut geprüft. Pausieren/Entfernen bleibt auch bei unveröffentlichten Firmen möglich. Ein allein gespeicherter Webseiten-Link aktiviert nichts.

## Daten und Berechtigungen

Eine neue Firmen-Quelltabelle mit direktem Firmen-Fremdschlüssel, RLS und ausschließlichen Serverrechten speichert den begrenzten Veranstaltungscache und die Verbindung. Drei neue Funktionen prüfen aktive Eigentümerschaft/angenommene Adminrolle, Revision und Worker-Lease. Eine monotone globale Revisionssequenz verhindert, dass ein alter Tab nach Entfernen/Neuverbinden wieder gültig wird. Keine neuen Auth-, Admin- oder Teamrechte. Vorhandene Originaldateien, Kontodaten und manuelle Beiträge bleiben unverändert.

Der bestehende geprüfte Fetcher begrenzt Antwortgröße, Zeit und Weiterleitungen und blockiert private DNS-Ziele. Kein Webseitenpasswort, Browsercookie oder KI-Zugang wird verwendet. Der neue öffentliche Profilblock lädt nur gespeicherte Daten und löst keinen Webseitenabruf aus. Der bestehende geplante Job bearbeitet Firmen und Organisationen abwechselnd innerhalb desselben Zeit-/Arbeitslimits; kein neuer Cronjob. Die Organisations-Abgleichintervalle werden durch dieses Paket nicht geändert.

## Nachweise und Grenzen

43 API-/Parser-/Org-Regressionsfälle und neun tatsächliche PGlite-Fälle bestanden. 19 Chromium-Konfigurationen der echten Verbindungs-/Terminkomponenten über alle 17 Sprachen (Deutsch zusätzlich 320/393/1280px) bestanden: Vorschau, Einwilligung, Aktivierung, Intervall, Schlüssel, Pause/Entfernen, Fehler/Wiederholen sowie Konten-/Firmenwechsel. Netzwerk und Anmeldung sind kontrollierte Fixtures, keine Kundenaktionen. 34 WordPress-Konfigurationen (Firma und Organisation in 17 Sprachen) bestanden, ZIP stimmt mit Quelle überein. 22 Designfälle und Katalogprüfung bestanden. Sechs Dashboard-Lintbefunde bestehen schon unverändert auf der Ausgangsversion; keine neue Meldung in den geänderten Dateien.

Erster Browserlauf scheiterte an einer sofortigen Assertion vor dem React-Commit beim synthetischen Kontowechsel; der Test wartet nun auf das tatsächliche Entfernen des Eingabefelds. Keine Produktkorrektur daraus. Systemweiter PHP-Befehl fehlt; vorhandene isolierte PHP8.3-Laufzeit verwendet. Frühere Logs bleiben erhalten.

21 zusätzliche Chromium-Konfigurationen des tatsächlichen Firmen-Dashboards bestanden: alle 17 Sprachen bei 320px, Desktop und Rollenprüfung für Owner/Admin/Editor/Mitglied. Erster vollständiger Bau nach erfolgreicher Kompilierung während der Typprüfung mit Exit143 beendet; Ursache unbekannt, kein Compilerfehler ausgegeben. Der eindeutig zugeordnete verwaiste Typprüfprozess wurde beendet; vollständiger Wiederholungslauf bestanden: Exit0 in215,950 Sekunden,4100 unveränderte Eingaben. Der lokale Bau verwendet keine Produktionszugänge und protokolliert deshalb Supabase-Konfigurationswarnungen beim Vorbereiten öffentlicher Seiten; er ist kein Nachweis echter Live-Datenabfragen. Neun DB-Fälle zusätzlich unter PostgreSQL17 bestanden (dieselben Fachfälle, keine addierte Testzahl). Die echte PG17-Metadatenprobe bestätigt rein additive17Spalten,3Funktionen,1Tabelle+1Sequenz,2Indizes und10Constraints; alle bisherigen Metadaten/OIDs bleiben erhalten und die gesamte Änderung wurde zurückgerollt. Ein vorbereiteter Offline-Operator ist noch nicht produktiv geprüft oder ausgeführt. Produktive Migration einschließlich aktuellem Katalog-/Lösch-/Restoreabgleich und Liveprüfung stehen noch aus. Keine native oder physische Safari-/iPhone-/Android-Abnahme daraus ableiten. PostHog-Fehlerzugriff fehlt weiterhin; kein neuer Messdienst, täglicher Prüfagent bleibt aus.

Belege: `/srv/cinegenius/handoffs/20261216-company-website-sync/`.
