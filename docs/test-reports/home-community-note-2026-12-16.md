# Community-Hinweis auf der Startseite · 16. Dezember 2026

## Verhalten und Freigabe

Markus bestätigt die dritte Collage mit dezenter Lime-Tönung, längerem unmittelbar sichtbarem Text und Mitgestalten-Link; anschließend ausdrücklicher Liveauftrag. Neue statische Serverkomponente vor HomeMap, CSS-Modul und sieben Texte in allen 17 Katalogen. Kein Clientzustand, keine neuen Abfragen, keine API-/Datenbankänderung, kein automatischer Versand. CTA öffnet mailto:hello@cinegenius.co. Einsendungen werden laut Text nur nach Absprache und mit Namensnennung gezeigt.

## Lokale Prüfung

Sprachprüfung (17 Kataloge/14016 Schlüssel), bestehende Designprüfung und gezieltes ESLint bestanden. 20 tatsächliche Chromium-Konfigurationen der aus dem neuen Serverbaustein erzeugten HTML/CSS: alle 17 Sprachen bei 320px, zusätzlich Deutsch bei 390/768/1400px. Texte vollständig sichtbar, kein interner Überlauf, CTA mindestens 44px, Tastaturfokus und Enter-Ziel geprüft. Mailto bewusst abgefangen, keine E-Mail gesendet. Browserplugin nicht verfügbar; vorhandenes Playwright genutzt. Zur isolierten Layoutprüfung wurde die neue Komponente rein lokal in eine gelesene öffentliche Startseite eingebettet. Tatsächliche Integrationsprüfung nach Veröffentlichung siehe unten. Vollständiger lokaler Next-/TypeScript-Bau Exit 0.

## Gestaltung

Quelle: freigegebene community-thanks-soft-lime-20261216/cinegenius-community-soft-lime-collage.png im Visualisierungsordner dieses Chats. Gemeinsame Source-/Implementierungsansichten in browser/comparison-1400.png und comparison-390.png. Gleiche CSS-Viewportgrößen/1x-Dichte, Komponentencrops. Typografie, Abstände, Farben und Inhalt entsprechen der Freigabe; Pfeil als vorhandenes Lucide-Icon statt Textzeichen. Kein neues Bildasset. Tablet wechselt zur einspaltigen Anordnung unter 768px, damit die Lesebreite erhalten bleibt. Keine P0/P1/P2-Abweichung. Sichtbare Fokusdarstellung ergänzt. final result: passed.

## Veröffentlichung und tatsächliche Liveprüfung

Runtime `1ede27ed4a343d3ce37ade6c60002ae7b07f8f83` / Deployment `dpl_BDuvoyf9jcgJn2se9a3kGJnCteCH`. Regulärer geschützter vollständiger gehosteter Bau Exit 0/197.723s; 4129 Releaseeingaben und 44 Umgebungsmetadaten unverändert. Beide .co-Einstiege READY auf derselben Runtime. .de ausschließlich über Provider-Metadaten gesehen.

Vier anonyme Chromium-Konfigurationen auf beiden .co-Einstiegen bei 320/1400px: richtige Seite und Überschrift, genau ein neuer Hinweis direkt vor der Karte, vollständiger Inhalt, keine horizontale Überbreite, Touchgröße und Tastaturbedienung bestanden. Keine Seiten-/Konsolenfehler oder unerwarteten API-Schreibanfragen. Hier keine HTML-/CSS-Injektion: tatsächlich ausgelieferte Homepage geprüft. Mailto-Standardaktion abgefangen, kein Mailprogramm geöffnet und keine Nachricht versandt. Sechs lesende HTTP-/HTML-Fälle prüfen beide .co-Einstiege in Deutsch, Englisch und Französisch.

Kurze Runtime-Nachlese: [{'type': 'summary', 'recordsReturned': 2, 'timeRange': {'start': '2026-12-16T15:32:17.731Z', 'end': '2026-12-16T15:32:51.697Z'}, 'pagination': {'hasMore': False, 'next': None}, 'excludedIntervals': []}]. Zwei Fehlerrecords betreffen die unveränderte Foto-Entdeckung (Photo discovery unavailable / db:public_community_media UNKNOWN), nicht den neuen statischen Hinweis. Ursache und dauerhafter Zustand sind damit nicht bewiesen. Der gehostete Bau protokollierte zudem den bestehenden Recommendations-Fallback. Originale erhalten. Die erste Bildschirmaufnahme zeigte die Karte noch beim Laden; zwei zusätzliche Aufnahmen warten ausdrücklich auf den Karten-Canvas. Keine zusätzliche Veröffentlichung oder Produktkorrektur dafür. Dieses Zeitfenster belegt keine dauerhafte Fehlerfreiheit. Physische Safari-/Native-/Mailprogramm-Bedienung separat. Keine neue Messung und kein täglicher Agent. Bestehende Smart-/Work-/Firmenfunktionen unverändert.

Belege: /srv/cinegenius/handoffs/20261216-home-community-note/receipt.safe.json

## Community-Hinweis: Unterschrift und Hervorhebung · 16. Dezember 2026 · veröffentlicht

Markus ersetzt die persönliche Unterschrift durch **CineGenius** in allen 17 Sprachen und verlangt eine Hervorhebung wie bei Job-Beiträgen. Kräftige Überschrift, betonter Dank und Einladung sowie vorhandene Job-Rahmen-/Schattenwerte; die freigegebene dezente Hintergrundfläche und vollständige Botschaft bleiben erhalten. Keine Änderung an CTA, APIs, Daten oder Rechten.

Signatur zuerst als `b6790914` veröffentlicht; der Hervorhebungswunsch traf während dieses Builds ein. Anschließend sequenziell als Runtime `44141bf2` / Deployment `dpl_ATXg266cYYh8DTLnzCRzB5Q1ZLsh` veröffentlicht. 20 aktuelle isolierte Chromium-Konfigurationen mit allen 17 Sprachen, gezieltes ESLint, Sprach-/Designprüfung sowie vollständiger gehosteter Next-/TypeScript-Bau bestanden. Kein zweiter vollständiger lokaler Bau für diese Text-/CSS-Korrektur. Guarded Release 118.897s, 4129 unveränderte Eingaben und 44 unveränderte Umgebungsmetadaten. Vier echte Live-Browserkonfigurationen bei 320/1400px auf beiden .co-Einstiegen prüfen Signatur, Überschrift-/Lead-Gewicht und CTA; sechs HTML-Prüfungen de/en/fr bestanden. Keine E-Mail versandt. Physische Geräte-/Mailprogrammprüfung offen. Runtime-Nachlese separat im Beleg, kein Dauerbeweis. [Prüfbericht](home-community-note-2026-12-16.md). Beleg: `/srv/cinegenius/handoffs/20261216-home-community-emphasis/receipt.safe.json`.

Runtime-Nachlese der finalen Fassung: [{'type': 'summary', 'recordsReturned': 0, 'timeRange': {'start': '2026-12-16T15:40:45.514Z', 'end': '2026-12-16T15:41:08.189Z'}, 'pagination': {'hasMore': False, 'next': None}, 'excludedIntervals': []}]. Die früheren zwei Foto-Entdeckungsfehler bleiben im Erstbeleg erhalten.

## Community-Hinweis auf dem Handy kompakter · 16. Dezember 2026 · veröffentlicht

Nach Markus’ Freigabe nur die Handyregeln angepasst: Überschrift 21px/600 statt27px/700, kleinere Abstände, vollständiger Text und CineGenius neben einem schlichten Mitgestalten-Link mit mindestens44px Tippziel. Bei390px ist die Karte325 statt445px hoch; bei320px364 statt528px. Desktop unverändert. Keine Sprach-, Daten- oder APIänderung.

Runtime `28a85a8a`, Deployment `dpl_5v7WgEarojRa41uN1BCy1KVwwZhT`. 20 isolierte Chromium-Konfigurationen über17Sprachen und voller gehosteter Next-/TypeScript-Bau bestanden (129.782s, 4129 unveränderte Eingaben,44unveränderte Umgebungsmetadaten). Vier tatsächliche Live-Browserprüfungen auf beiden.co-Einstiegen bei320/1400px und sechs HTML-Prüfungen bestanden:21px-Titel,schlichter Link,gemeinsame Abschlusszeile,kein Überlauf,Tastatur/44px-Ziel. Kein neuer vollständiger lokaler Bau für den reinenCSS-Diff. Keine E-Mail gesendet; physisches Safari/iPhone nicht geprüft. Kurze Runtime-Nachlese separat,kein Dauerbeweis. Beleg:`/srv/cinegenius/handoffs/20261216-home-community-mobile/receipt.safe.json`. [Prüfbericht](home-community-note-2026-12-16.md).
