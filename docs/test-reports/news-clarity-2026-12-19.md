# Newsübersicht und direkte Filter · 19. Dezember 2026

Status: als Runtime `d849bf42` veröffentlicht und öffentlich nachgeprüft; Live-Abschluss unten. Mit AGENT TECHNIK abgestimmt; WEB übernimmt die Integration auf `2966e0cf`. Der ältere, nicht isolierte Technik-Prototyp wurde nicht als Releasequelle übernommen. Die getrennte laufende APP42-Arbeit bleibt ausgeschlossen.

## Verhalten

Die News-Hauptseite hatte viele gleich gewichtete, lange Textblöcke. Sie zeigt jetzt einen hervorgehobenen Beitrag mit kurzem Vorspann, daneben kompakte Meldungen und darunter wechselnd drei kleine Karten und zwei breite Zeilen. Die weiteren Meldungen beschränken sich auf Thema, Beitragsart, Datum und kurze Überschrift. Vorhandene Fotos bleiben natürlich proportioniert; für Beiträge ohne Foto erscheint ein kleines dekoratives Zeitungssymbol mit Themenhinweis. Keine erfundenen Nachrichtenbilder. Auf kleinen Bildschirmen stehen Bild bzw. Symbol und Überschrift kompakt nebeneinander.

Beitragsart, Land und Thema sind direkt als drei beschriftete Filter sichtbar. Die Auswahl übernimmt sofort die bestehenden Filter und setzt die Seitennummer zurück. Browser-Zurück stellt Auswahl und Ergebnisse wieder her. Die vorhandene Auswahl der veröffentlichten Beiträge, Seitenzahl, Moderation, Quellen, Bildrechte und Organisationszeile bleiben erhalten. Jeder Beitrag der aktuellen Seite erscheint genau einmal.

Der vorhandene dunkelblaue Hintergrund und rote NEWS-Schriftzug bleiben. Die neuen Darstellungsvarianten sind auf die Website-Newsübersicht begrenzt; der bisherige Startseitenaufruf der gemeinsamen Karten bleibt unverändert. Eigene Videos haben weiterhin Play-Zeichen und Laufzeit: Bild/Play spielt inline in voller Beitragsbreite, Text öffnet den Artikel. Keine Videodaten vor ausdrücklichem Start. Die native Newsoberfläche behält ihre bisherigen Schnellfilter und Darstellung.

## Prüfung

Vollständiger abschließender lokaler Next-/TypeScript-Bau Exit 0/275.377 Sekunden; 4195 Eingaben während des Baus unverändert. Der erste abgebrochene Bau und der erfolgreiche Wiederholungsbau haben dieselben Eingaben. Danach ausschließlich Dokumentation ergänzt.

- 107 Fachfälle aus Newsverzeichnis, Videovorschau, Themensteuerung und Startseitenredaktion bestanden. Die vorhandene Verzeichnisprüfung umfasst 19 Sprachen, eindeutige Einträge, Paging und öffentliche Felder. Die erwartete Bildanzahl wurde von drei auf fünf angepasst, weil die beiden bisherigen Kurzmeldungen jetzt ihre vorhandenen Fotos zeigen.
- Gezieltes ESLint und 22 Designfälle bestanden. 19 Sprachkataloge mit 14.146 Schlüsseln geprüft, keine neuen Katalogschlüssel oder zugelassenen Textliterale.
- Vier tatsächliche lokale Next-/Chromium-Konfigurationen: Deutsch bei 1280, 393 und 320 Pixeln sowie Arabisch bei 393 Pixeln. Drei sichtbare Filter mit mindestens 44px Bedienflächen, 24 eindeutige Beiträge, drei Play-Aktionen, kompakte Überschriften, kein seitlicher Überlauf, unmittelbare Filterübernahme und zweifaches echtes Browser-Zurück bestanden.
- Drei weitere Chromium-Konfigurationen für Video bei 320px/Deutsch, 393px/Arabisch und 1280px/Englisch. Neun vollständige Play-/Artikel-/Zurückabläufe bestanden: tatsächliche Wiedergabe, native Bedienelemente, `playsInline`, volle Beitragsspalte, kein Popup/ungewollter Routenwechsel und korrekter Artikel. Keine fachlichen Seiten-/Konsolenfehler; ausschließlich die bekannten Clerk400-Antworten auf localhost separat erfasst.

Die gezielten Tests verwenden `node --experimental-strip-types --import ./scripts/register-test-aliases.mjs --test` mit `lib/news-directory-editorial.test.mjs`, `lib/news-video-preview.test.mjs`, `lib/news-topic-controls.test.mjs` und `lib/home-organizations-editorial.test.mjs`.

## Gegenbelege und Grenzen

Der erste Testaufruf fehlte im Alias-Lader und hatte drei Modul-Ladefehler; anschließend unveränderte Produkttests mit dem vorhandenen Lader bestanden. Der erste Filter-Browsertest prüfte unmittelbar nach der URL-Änderung vor der fertigen Serverantwort. Die Prüfung wartet nun zusätzlich auf die wiederhergestellte sichtbare Auswahl; keine Produktkorrektur für diesen Testfehler. Ein kalter lokaler Seitenstart überschritt die ersten 30 Sekunden während der Kompilierung. Erste explorative Screenshots veränderten vor der Hydrierung den Caret-Stil; abschließende Aufnahmen verwenden den unveränderten Caret und warten auf bedienbare Filter. Frühere Protokolle bleiben erhalten.

Der erste volle Bau wurde während der Typprüfung mit Prozessstatus 143 beendet; die Ursache ist unbelegt. Es entstand keine erfolgreiche Bauquittung. Der verwaiste eigene Compiler wurde erst nach Abgleich seines exakten Projektarguments beendet. Wiederholung mit eigenständig fortlaufendem Runner, unveränderten Produktquellen, regulärer vollständiger Typprüfung und denselben 4-GB-Heap-Einstellungen; keine parallelen APP-/WEB-Vollbauten.

Anonyme lokale Browserprüfungen mit tatsächlicher Anwendung und öffentlichen freigegebenen Inhalten, keine angemeldeten Kundenabläufe, WebKit-/Safari-/iPhone- oder native Geräteabnahme. Keine Nachrichten, Datenbankmigration, News-Datenänderung, Tarif-/Provideränderung oder Produktionsveröffentlichung. Der bekannte, getrennte Jobs-Datums-Hydrationsbefund bleibt offen. Der tägliche Prüfagent bleibt deaktiviert.

Belege und Screenshots: `/srv/cinegenius/handoffs/20261219-news-clarity/`. Der volle Bau und seine unveränderten Eingaben sind in `build.safe.json` und den Eingabemanifesten gebunden. Die unabhängig beauftragte und bereits öffentlich wirksame Korrektur bestehender Projektphasen ist im [separaten Bericht](project-completion-2026-12-19.md) dokumentiert.

## Kompakte Newsübersicht und direkte Filter · 19. Dezember 2026 · veröffentlicht

Nach Markus’ ausdrücklichem „dann stell das auch live“ als Runtime `d849bf42` / Deployment `dpl_2Caf9NJ1cqqKjbeMfBgGt1dv3NNv` um 18:14:56.361 UTC veröffentlicht. Beitragsart, Land und Thema direkt sichtbar; hervorgehobener Beitrag und kompakte Bild-/Symbolmeldungen, bestehendes Slate/rotes NEWS, vollständige Fotos und Inlinevideo erhalten. APP42 bleibt separat.

Regulärer vollständiger gehosteter Next-/TypeScript-Bau Exit0/131.222s; 4197 unveränderte Releaseeingaben und44 unveränderte Umgebungsmetadaten. Zehn öffentliche HTTP-Fälle auf beiden.co-Einstiegen, vier Live-Filterkonfigurationen bei1280/393/320px einschließlichArabisch und vier Live-Videokonfigurationen mit12Play-/Artikel-/Zurückabläufen bestanden; keine Seiten-/Konsolenfehler. Natürliche Bilder, 44px-Bedienflächen, kein horizontaler Überlauf und tatsächliche Filter-/Zurückbedienung geprüft. Kurzes Runtimefenster bis18:16:06.965UTC ohne Fehlerrecords; kein Dauerbeweis. Bestehender Homepage-Empfehlungsfallback im Bau separat protokolliert. Ein Deploy; keine Migration, Newsdatenänderung, Kundenmail oder native Installation. Echte Anmeldung, Safari/iPhone und Nativebedienung separat; .de nur Provider-Metadatum. Täglicher Prüfagent aus; bestehender Jobs-Hydrationsbefund separat offen. [Prüfstand und Grenzen](news-clarity-2026-12-19.md). Beleg:`/srv/cinegenius/handoffs/20261219-news-clarity/production/receipt.safe.json`.
