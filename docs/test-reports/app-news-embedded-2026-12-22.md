# News als Zeitung innerhalb der App · 22. Dezember 2026

Status: gebaut und lokal geprüft, noch nicht veröffentlicht. Ausgangsstand `33fb627cf1ff21e771f805320c8b9af6d022d7ec`; der neuere veröffentlichte Firmenkatalog `202fcbbe` bleibt enthalten. Die abschließende Sichtprüfung durch Root APP und die Veröffentlichungsentscheidung stehen noch aus.

## Auftrag und Änderung

Markus beschreibt den Wechsel zu News als Öffnen einer anderen App und möchte die Zeitung in CineGenius eingebunden sehen. Der vertraute petrolfarbene Hintergrund, Titel, vier Aktionen und die vorhandene untere Leiste bleiben deshalb auch bei News sichtbar. Der vorhandene öffentliche Newsleser erhält ein zusammenhängendes Papierblatt, einschließlich Zeitungskopf, Themen, Suche, Filter, Meldungen und weiterführender Bereiche. Artikel verwenden dieselbe Einbettung. Kein neuer Reader, kein zusätzlicher Scrollbereich und kein Iframe.

Nur `components/app/NativeFilmjournal.module.css` ändert das Produkt. Die bisherige ganzflächige Papier-/Headerbehandlung wird durch den normalen App-Rahmen und eine lokal begrenzte Papierfläche ersetzt. Diese hat 12px Außenabstand, unter 360px 8px, höchstens 760px Breite, eine dünne Kante und keinen Schatten. Die Abgrenzung verlangt die vorhandenen drei App-Fähigkeiten und einen tatsächlich vorhandenen öffentlichen Newsleser. Native42, normale Website, Schulen, Authentifizierung und native Quellen bleiben unberührt.

Die korrigierte `main:is(...)`-Clipregel bleibt bytegleich. Die ursprüngliche Vollviewport-Hauptbox, genau ein vertikaler Scroller, gemessene obere Inhaltsgrenze und echte Boot-/Auth-Signale bleiben erhalten. Die obere OS-Statusfläche bleibt dunkel; diese Browserprüfung stellt keine native Statusleistenprüfung dar. „Weitere Meldungen“ behält ausschließlich seine obere Linie. 16 geschützte Quellen einschließlich Navigation, Bootverträge, Newsinhalt, Artikel und Meldungstrennung sind unverändert. Quellhash des einzigen Produktdeltas: `efa917edcc9e88f1df9cf9a93f7b32e83a7eea93c8700518c86e753e9aca0d36`.

## Tatsächliche Prüfungen

79 bestehende Fachfälle und 22 gemeinsame Designfälle bestanden. Der vollständige lokale Next-/TypeScript-Bau bestand mit Exit0 in 241,331 Sekunden. Alle 4.316 Eingaben während des Baus unverändert; 19 Sprachkataloge mit 14.338 Schlüsseln, keine neuen Sprachtexte. Die bestehende Meldung über zeitweise nicht verfügbare Startseitenempfehlungen bleibt dokumentiert.

Das tatsächlich gebaute Bundle wurde mit unveränderten Native43-Skripten, echter Gastseite und emulierten 59/34px-Sicherheitsabständen geprüft. Kein CSS-Einschleusen und keine künstlichen Ready-/Auth-/Work-Signale:

- 390×844 und 669×951 jeweils Scroll0/412, dazu 320×700: petrolfarbener Rahmen, Papierinnenfläche, 12/8px-Abstand, kein horizontaler Überlauf und keine zweite vertikale Scrollfläche. Hauptbox oben0/volle Viewporthöhe, gemessener Clip139px, Dokument ohne eigene Scrollposition, vier bedienbare 44px-Kopfaktionen. Die sichtbaren Filteraktionen erreichen auch bei 320px mindestens 44×44px.
- Bei390: Gastmenü öffnen/Escape, Themenfilter, Liste, direkter Themenwechsel mit erhaltener Liste, Karte und zurück zur Liste; tatsächlichen Originalartikel öffnen und echte Browser-Zurücknavigation mit erhaltener Abfrage, Ansicht und Scrollposition.
- Tatsächlicher Wechsel über die untere Leiste von Produktionen zu News und echtes Zurück: gleicher petrolfarbener Rahmen, jeweils genau ein Header und eine untere Leiste, echte Bootbereitschaft.
- Native42 bei390 und normale Website bei669: frische Vorher-/Nachher-Gegenproben mit identischen gemessenen Stilen, ohne Filmjournal-Aktivierung.
- Enger Mediennachlauf bei390: sieben tatsächliche Newsbilder fertig geladen, natürliche Bildbreite vorhanden und Bildantworten200. Ein vorhandenes Inlinevideo in Listenansicht tatsächlich per Klick gestartet:206, `readyState4`, laufende Zeit, nicht pausiert, native Videosteuerung. Seine320px Breite entspricht der Storybreite und liegt innerhalb der364px Papierinnenfläche. Keine Wiederholung früherer Seek-/Merkliste-Matrizen.

Die abgeschlossenen lokalen Fälle haben keine Seiten-, Konsolen- oder unerklärten Abruffehler. Das ist keine Aussage über alle Vorläufe. Die vollständigen Originalbilder für Root sind mit SHA im Dateinamen unter `review-v1/` abgelegt; das Manifest bindet vor/nach,390/669/320, Artikel, Meldungen, echten Bereichswechsel und laufendes Video. Die relevanten gebauten Ansichten wurden tatsächlich geöffnet.

## Erhaltene Fehlläufe und Grenzen

Ein erster Dev-Versuch lieferte zwar die Seite, scheiterte aber am erwarteten Native-Steuerelement und zeigte acht HMR-WebSocket-307-Meldungen. Nur die eigenen Vorschauprozesse wurden beendet; anschließend ausschließlich das vollständig gebaute Paket geprüft. Keine wiederholten Proxy-/Schlüssel-/Importexperimente.

Der erste vollständige Bau endete nach erfolgreicher Kompilierung während der Typprüfung mit137 nach152,094 Sekunden. Ein eindeutig eigener verwaister TypeScript-Prozess wurde beendet. Kein vorheriger OOM-Zählerwert für diesen Versuch: seine Ursache ist nicht als OOM bewiesen. Ein einziger unveränderter Wiederholungsbau bestand vollständig. Während dieses Wiederholungsbaus blieb der ausgelesene kumulative `oom_kill`-Zähler12 gleich. Heap4096MB, Tarif, Prüfungen und fremde Prozesse wurden nicht verändert.

Der erste Bundle-Prüfer schloss den erfolgreichen390er Fall ab, endete danach aber beim Schließen des Browserkontexts mit `Fetch response has been disposed`. Ausschließlich der Prüfhelfer erhielt korrektes Await/Drain ausstehender Antworten. Nur die fehlenden669/320-Fälle wurden nachgeholt. Der ursprüngliche Exit1 und sein vollständiger Beleg bleiben erhalten.

Die frühen390er Aufnahmen zeigten eine leere Bildfläche. Damals wurde kein Decoderzustand protokolliert; ein reiner Aufnahmezeitpunkt-Effekt ist deshalb nicht abschließend bewiesen. Die unveränderte Produktquelle liefert in der gezielten Nachprobe alle sieben Bilder erfolgreich; neue Originalaufnahmen enthalten das geladene Foto. Keine Bildrechte, Bildquelle oder Ladeimplementierung geändert.

Bestehende, unveränderte Grenze: der helle KI-Hinweis im Papierartikel ist schon im tatsächlichen Vorherbild kontrastarm; ebenso sind Teile der Quellenbeschriftung des ursprünglichen Inlineplayers hell. Keine Beseitigung dieser Bestandsbefunde behaupten. Der früher dokumentierte kurze Filterpopup/Safe-Area-Fall ist durch diese Einbettung nicht allgemein behoben.

Keine echte Anmeldung, bezahlte KI-Anfrage, Kundendatenänderung, Datenbank-/Rechte-/Umgebungsänderung, native Binärdatei, Installation oder physische iPhone-Abnahme. Browser-Schreibmethoden, KI und Telemetrie werden vor Transport blockiert. Der PostHog-Leseversuch bleibt mangels `error_tracking:read` ohne Ergebnis; keine neue Erfassung. Täglicher Website-Prüfagent bleibt aus.

## Nachweise

Belegwurzel: `/srv/cinegenius/handoffs/20261222-app-news-embedded/`. `candidate-v3.safe.json` bindet aktuelle Basis, einen Produktquellhash und16 geschützte Quellen; `review-v1/source-and-checks.safe.json` bestätigt diese nach allen Prüfungen. `build-r1/` und `build-r2/` trennen beide vollständigen Bauten. `built/`, `built-remaining/`, `counter-before/`, `counter-built/` und `media-probe/` enthalten tatsächliche Browserergebnisse. `review-v1/images.safe.json` bindet die unveränderten Originalbilder. Dokumentationsnacharbeit verändert keine geprüften Produktquellen.
