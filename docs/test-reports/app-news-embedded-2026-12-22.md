# News als Zeitung innerhalb der App · 22. Dezember 2026

Status: veröffentlicht als Runtime `1e5edb1a69fd47518986e0bda0c366ba18e4b650` / Deployment `dpl_7kQYWUwqWkBJz2SfM1CpuEFDaB5U`, beide .co-Einstiege am22.12.2026 um20:43UTC READY bestätigt. Ausgangsstand `33fb627cf1ff21e771f805320c8b9af6d022d7ec`; der veröffentlichte Firmenkatalog `202fcbbe` bleibt vollständig enthalten. Root APP bestätigte die tatsächlichen Ansichten und gab genau diesen Commit zur regulären Veröffentlichung frei.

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


## Sichtentscheidung, Veröffentlichung und Liveprüfung

Root APP prüfte alle zwölf Bildhashes unabhängig und öffnete die Originalansichten vor/nach einschließlich schmaler Ansicht, Artikel, Meldungen, Bereichswechsel und laufendem Video. Ein zweiter unabhängiger Reviewer bestätigte Quelle und fünf tatsächliche Ansichten ohne neue P0/P1/P2-Befunde. Die bestehenden kontrastarmen Hinweise bleiben ausdrücklich getrennt. Freigabe exakt für Commit `1e5edb1a`, dessen einen Produktquellhash und16 unveränderte geschützte Quellen.

Vor der Übernahme wurden sauberer Hauptstand gleich `origin/main` und Remote, CineGenius-Projektidentität, beide.co-Zuordnungen auf dem bisherigen Runtime202fc,44 unveränderte Umgebungsmetadaten, keine aktiven Veröffentlichungen und der ausdrücklich freie WEB-Slot frisch geprüft. Eigene Vorschau3196 regulär beendet. Anschließend Fast-forward/Push und genau ein `npm run deploy:production`, ohne zusätzliche Flags, ausgelassene Prüfungen oder vorgebaute Uploads. Der vollständige gehostete Next-/TypeScript-Bau bestand; der gesamte Veröffentlichungsaufruf endete mit Exit0 nach119,245 Sekunden. Alle4.317 Releaseeingaben und44 Umgebungsmetadaten unverändert. Keine parallele Veröffentlichung.

Vier lesende Live-HTTP-Fälle auf beiden.co-Einstiegen bestanden. Tatsächliche Live-News bei390/669/320px bestätigen Papierabstände12/12/8px, vier44px-Kopfaktionen, Filterflächen ohne Überlauf, Clip139px, ursprüngliche Vollviewport-Box und einen Scroller. Bei390 Themen-/Ansichtswechsel, Menü, Karte, echter Artikelrückweg und Produktionen→News→echtesZurück bestanden. Native42/390 und Website669 stimmen mit ihren frischen Vorhermessungen überein. Ein vorhandenes Live-Inlinevideo startet per Klick und läuft in320px Storybreite innerhalb364px Papierinnenfläche; sieben tatsächliche Newsbilder geladen. Die entscheidenden Livebilder einschließlich Artikel, Video und Anmeldung wurden geöffnet und unter `production/review-live/` mit SHA-Dateinamen gebunden.

Der ursprüngliche Gast-Anmeldestart ohne Work-Anbindung zeigt zunächst korrekt keine Bereitschaft und meldet in den tatsächlichen Stichproben ab4.534ms bis16.591ms echte Boot-/Auth-Kontextbereitschaft mit sichtbarem Anmeldeformular. Keine eingesetzte Sitzung oder gefälschten Ready-Marker, keine echte Anmeldung oder Anmelde-Schreibanfrage. Sieben Live-Browserkonfigurationen insgesamt: drei News, zwei Gegenproben, ein Video/Bildnachlauf, ein Gast-Anmeldestart. Keine Seitenfehler oder unerklärten Transportfehler.20 bewusst vor Transport blockierte Übersetzungs-POSTs entsprechen20 erwarteten Konsolenmeldungen; keine pauschale Null-Konsolenfehler-Aussage. PostHog vorher/nachher weiter ohne `error_tracking:read`, keine neue Erfassung. Keine langfristige Laufzeit-/Geräteabnahme daraus ableiten.

Abschlussbeleg: `/srv/cinegenius/handoffs/20261222-app-news-embedded/production/final-live.safe.json`. Die abschließende reine Dokumentationsnacharbeit erhält alle Produktquellen und löst keine zweite Veröffentlichung aus.
