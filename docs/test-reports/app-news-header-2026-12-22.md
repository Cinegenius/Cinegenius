# App-News-Kopfzone und Meldungsrahmen · 22. Dezember 2026

Status: vorbereitet, nicht veröffentlicht. Basis `7248b6eae1b4ac8f8c0a06e3fb3b2c79f067ddf1`, bisher veröffentlichter Produktstand `0abc625d`. Keine neue native Binärdatei oder Installation.

## Auftrag und belegte Ursachen

Markus meldet den mitlaufenden dunklen Newsbalken und den Rahmen um „Weitere Meldungen“. Originalbild2007×2853 wurde geöffnet. 669×951 bei dreifacher Pixeldichte ist eine geometrische Prüfannahme, kein belegter Geräte-/Orientierungsbefund.

Der vorhandene App-Scroller reicht absichtlich über den ganzen sichtbaren Viewport; Inhalte konnten deshalb bei Scroll412 hinter Kopf-/Statusbereich sichtbar werden. V3-Navigation setzt unabhängig vom Papierleser einen eigenen dunklen Hintergrund. Die spätere Filmjournal-Regel `border-width:1px` an `.more` aktiviert unter dem gemeinsamen Solid-Reset alle vier Rahmenkanten, obwohl die Basis nur einen oberen Rand vorsieht. Beide Befunde wurden in tatsächlich ausgelieferten Seiten bei390 und669px nachvollzogen.

## Eng begrenzte Korrektur

Nur `NativeFilmjournal.module.css` und `NewsDirectoryContent.module.css` ändern das Produkt. Gültige Simple-/Filmjournal-Fähigkeiten plus tatsächlich vorhandener öffentlicher Newsleser begrenzen den Anwendungsbereich. Verzeichnisse und Artikel verwenden eine gemeinsame Papierfläche unterhalb der echten oberen OS-Safe-Area. Die direkte Header-Navigation erhält lokale Farben für vier44px-Aktionen; der separate Titel wird gezielt gefärbt. Dunkle Profil-/Kontomenüs erben keine neuen globalen Textfarben. Eine spezifische Aktionsfarbe überstimmt den vorhandenen globalen grauen Stil für geschlossene Buttons. Die bisherige Hervorhebung geöffneter/aktiver Aktionen bleibt erhalten.

Der Hauptinhalt behält seine ursprüngliche feste Vollviewport-Box und genau einen vertikalen Scroller. `clip-path` begrenzt lediglich Darstellung und Trefferfläche oberhalb `--native-controls-top - --native-content-top`. Diese Werte stammen weiterhin aus der bestehenden Messung. Kein künstliches Overlay, keine neuen Ready-/Auth-/Fokusmarker, keine Änderung der Bootprüfung oder nativen Skripte. Das Foto beginnt beiScroll0 unverändert; beiScroll412 ist oberhalb der gemessenen Grenze kein Hauptinhalt mehr sichtbar/anklickbar. `Weitere Meldungen` hat explizit keinen umlaufenden Rahmen und nur eine dünne obere Linie. Forced-Colors verwendet Systemfarben.

## Prüfungen und Gegenbelege

79 bestehende Fachfälle zu Kopfzeile, Inhaltsgeometrie und News sowie22 gemeinsame Designfälle bestanden. Die Vorprüfung verwendet echte Produktionsantworten und unveränderte Native43-Skripte, ergänzt ausschließlich die Kandidaten-CSS-Regeln im Browser. Sie ist ausdrücklich keine Prüfung des neuen gebauten Bundles.

Bei390×844 und669×951 jeweilsScroll0/412 geprüft: ursprüngliche Hauptbox0/volle Höhe, Header71–127, sichtbare obere Inhaltsgrenze139, echte Boot-/Auth-Kontextsignale vorhanden, kein Work-Marker. Vier dunkle44×44px-Aktionen, Papiernav und lesbarer separater Titel. More-Ränder vorher1/1/1/1px, nachher1/0/0/0px. Bildanfang unverändert, maximale Scrollstrecke allein durch entfernten unteren Rahmen1px kürzer. Resize auf390×500 und Suchfokus geprüft; Feld206–250px sichtbar. Gastmenü öffnet/schließt außerhalb des geclippten Inhalts, bleibt dunkel mit heller Schrift. Abschließende Vorher-/Nachher-, Rahmen- und Menübilder tatsächlich geöffnet.

Ein erster Versuchsaufbau mit wirklich verschobener/verkleinerter Hauptbox deaktivierte die bestehende Bootbereitschaft korrekt. Diese Variante wurde verworfen, ohne den Schutz zu lockern. Ein früher CSS-Selektor enthielt unzulässig geschachteltes `:has`; danach erforderte die native Body-Regel noch die spezifische gültige Fähigkeitsabgrenzung. Alle negativen Belege bleiben erhalten. Diese Fehler sind kein veröffentlichter Zwischenstand.

Separater Bestandsbefund: Der gemeinsame portierte Filterpopup setzt bei390×500 seine obere Grenze auf12px und berücksichtigt dort nicht den emulierten59px-Statusabstand. Vorher und nachher sindTop12/Bottom198 identisch, außerhalb des Hauptinhalts und ungeclippt. Das enge Newsdelta verschlechtert diesen Weg nicht; keine allgemeine Popup-/Safe-Area-Korrektur oder abgeschlossene Prüfung aller kurzen Geräteansichten behaupten.

## Grenzen und Belege

Alle Netzwerkschreibmethoden, KI und Telemetrie sind vor Transport blockiert. Erwartete Konsolenmeldungen dieser blockierten Aufrufe werden separat gezählt; daraus keine Übersetzungs-/KI-Abnahme ableiten. Keine echte Kontoanmeldung, Kundenänderung, Berechtigungs-/Umgebungs-/DB-Änderung oder neue native Installation. Chromium mit Originalskripten und emulierten59/34px-Rändern ist keine WKWebView-/physische iPhone-Abnahme. Native1.0(44) und der funktionierende547-Startpfad bleiben erhalten.

Belegordner: `/srv/cinegenius/handoffs/20261222-app-news-r8/news-header-followup/`. Zwei Produktquellen und zehn unveränderte geschützte Dateien stehen abschließend in `source-review-selector/manifest.safe.json`. Die finalen CSS-Prototypbilder und Messungen stehen in `prototype-r4/`, die gesonderte Popup-Gegenprobe in `popup.safe.json`. Der abschließende vollständige Bau und die Prüfung des tatsächlich gebauten Bundles sind unten dokumentiert; Veröffentlichung steht noch aus.


## Statussymbol-Kontrast vor dem Ersatzbau

Root fand in den eingefrorenen Native44-Quellen den zwingenden weißen OS-Statusstil (`lightContent`) bei dunklem Systemstil. Der zunächst geprüfte vollständig helle Hintergrund wäre unter Uhr und Statussymbolen nicht ausreichend lesbar. Deshalb wurde der erste lokale Bau kontrolliert anhand seiner eigenen Prozesshierarchie beendet: Exit−15,74,135 Sekunden, alle4.309 Eingaben unverändert. PIDs, Signale und Gegenbelege sind unter `build/superseded.safe.json` und `build/receipt.safe.json` erhalten.

Ausschließlich der Flächenhintergrund in NativeFilmjournal wurde daraufhin ergänzt: ein harter, am Viewport verankerter Verlauf hält0 bis zum tatsächlichen CSS-/nativen Safe-Top petrol; darunter bleibt Papier. Kein zusätzliches Element, keine Maske, keine Änderung der Header-/Scroll-/Bootgeometrie oder nativen Binärdatei. In einer eigenen Vorher-/Nachherprobe bei emuliertem Safe-Top59 sind die Pixel bei0/30/58 dunkel(13,37,48), bei59/70/128 weiterhin Papier(243,239,230). Hauptbox, Header, Clip139, Scroll412, vier Aktionsfarben und echte Boot-/Auth-Kontextsignale sind exakt gleich. Beide Bilder wurden tatsächlich geöffnet. Das belegt den Kontrastuntergrund, keine instrumentierte OS-Statusanzeige am iPhone. Der Ersatzbau erhält einen eigenen Belegordner `build-safe`.


## Tatsächliches Bundle und abschließender Bau

Der erste abgeschlossene Ersatzbau bestand vollständig mit Exit0/342,419 Sekunden und4.309 unveränderten Eingaben. Seine echte Browserprüfung fand dennoch einen Produktfehler: Die CSS-Modulverarbeitung verband die Kommaliste innerhalb von `:global` zu einem unmöglichen Selektor. Daher blieb `clip-path` im fertigen Bundle bei390/669px `none`, obwohl die ergänzte Vorschau-CSS zuvor funktioniert hatte. Originalquelle, kompiliertes CSS und beide Fehlfälle stehen unverändert in `compiled-selector-negative/` und `built-initial/`; die beiden Gegenproben bestanden bereits. Kein solcher Zwischenstand wurde veröffentlicht.

Genau eine Selektorzeile wurde auf `main:is([data-film-journal="directory"],[data-film-journal="article"])` innerhalb von `:global` umgestellt. Root prüfte das neue Paket unabhängig: Manifest`6534d24a88305ec0a84890106c6b5e45a17e001a75baa737a6b8ad56de850a37`, NativeFilmjournal`3f7595bbc5f94c514c3cc73e1c1f0dd6f86c814cd3fb68d9251cbd507921fa3a`; zweites CSS und zehn geschützte Quellen unverändert. Der erneute vollständige lokale Next-/TypeScript-Bau endete am22.12.2026 um16:08:03UTC mit Exit0/141,794 Sekunden. Alle4.309 Eingaben während des Baus unverändert;19 Sprachkataloge/14.299 Schlüssel und keine neuen Quelltext-Literale bestätigt. `compiled-selector-final.safe.json` bindet den tatsächlich erzeugten korrekten Selektor, keine simulierte Übersetzung.

Das tatsächlich gebaute Bundle ohne CSS-Injektion bestand bei390×844 und669×951 jeweils Scroll0/412, More-Ränder1/0/0/0, vier44px-Aktionen, Menü öffnen/Escape, Resize390×500 und Suchfokus. Clip und Treffergrenze139px, ursprüngliche Vollviewport-Hauptbox sowie echte Boot-/Auth-Kontextsignale erhalten, kein Work-Marker. Der kurze portierte Popup bleibt erreichbar und unverändert außerhalb des Hauptinhalts. Native42/390 und Website669 stimmen mit den zuvor gelesenen Live-Stilen überein. Bildmessung an beiden tatsächlich geöffneten Scrollbildern bestätigt petrol beiY0/30/58 und Papier abY59. More- und Gastmenübild zusätzlich geöffnet.

Keine Seiten- oder Konsolenfehler in diesen vier Abschlusskonfigurationen. Fünf laufende Bildabrufe wurden beim Schließen des lokalen Prüfkontexts mit `Request context disposed` abgebrochen, getrennt von Produktfehlern erhalten. Alle fünf betroffenen öffentlichen Medienendpunkte wurden anschließend über denselben lokalen gebauten Server lesend geprüft: HTTP200, Bildtyp, nichtleerer Inhalt. Keine pauschale Behauptung null fehlgeschlagener Transporte. Belege: `build-selector/receipt.safe.json`, `built/`, `counter-built/` und `built-summary.safe.json`. Die anschließende Dokumentationsnacharbeit verändert keine geprüften Produktquellen.

PostHog-Leseversuch vor Veröffentlichung bleibt durch fehlendes `error_tracking:read` blockiert; projektbezogene Skills zusätzlich ohne `llm_skill:read`. Keine Auswertung ausgeführt und keine Erfassung oder Einstellung geändert. Kein Wirksamkeitsbeweis aus fehlenden Ereignissen. Täglicher Website-Prüfagent bleibt aus.
