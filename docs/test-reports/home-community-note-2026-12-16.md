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
