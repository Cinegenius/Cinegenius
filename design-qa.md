## Gruppierte Navigation · Live-Nachprüfung 9. Dezember 2026

Acht anonyme Chromium-Konfigurationen auf beiden .co-Einstiegen bei 320/393/1280/1920px bestanden. Desktopgruppen, mobiles Akkordeon, Bereichssuche, echte Rückwege und eine bedienbare untere Leiste geprüft; keine Seiten-/Konsolenfehler. Screenshots und Ergebnisse unter `/srv/cinegenius/handoffs/20261209-grouped-navigation/production/`. Erster Hydrierungs-Wartefehler des Harness separat erhalten, Produkt unverändert. Safari/physische Geräte separat offen. Runtime `70742da8`.

## Gruppierte Website-Navigation · 9. Dezember 2026 · lokal

final result: passed

Freigegebene Bildreferenz: `/home/cinegenius/.codex/visualizations/2026/11/13/01a1d43f-7699-7452-b2f3-3691699f6613/navigation-dropdowns-20261209/cinegenius-dropdown-collage.png` und `cinegenius-mobile-menu.png` im selben Ordner. Tatsächliche Umsetzung: `/srv/cinegenius/handoffs/20261209-grouped-navigation/browser/full-shell/chromium-desktop-1280.png` und `chromium-mobile-reference-member.png`.

Vergleich: `/srv/cinegenius/handoffs/20261209-grouped-navigation/design/desktop-comparison.png`, `mobile-comparison.png` (volle Mobilansicht) und `groups-comparison.png` (Fokus auf Gruppen/Zeilen). Mobile Referenz 600×1278 Bildpixel bei 400×852 CSS px/1,5 DPR, auf 400×852 normalisiert; Umsetzung 400×852 bei 1 DPR. Desktopreferenz aus dem ausgewählten Entwurf mit geöffneter Produktionsgruppe bei 1280×385/1 DPR erfasst, Umsetzung 1280×900/1 DPR mit gleichem oberen 385px-Ausschnitt verglichen. Zustände: Produktionsgruppe offen, mobile Crew-Auswahl aktiv. Der separate 320px-Lauf behält alle Aktionen mit der bestehenden zweizeiligen Kopfzeile.

Geprüft: gleiche drei Gruppen/zehn Ziele, fünf untere Direktlinks, dunkle Flächen, Lime-Akzente, Schriftgrößen, Abstände, Icons, Ausrichtung, vollständige Wortmarke, Tastaturfokus, Hellmodus-Dropdown. Bestehende weitere Kopfaktionen und globale Suche/Hilfe/Gastzugänge sind absichtlich zusätzlich erhalten; Hilfe/Sprache bleiben im kurzen Fenster scrollbar. Der Hero-Inhalt im Komponentenprüfstand ist ein Platzhalter, keine Änderung der Startseite. Normalisierte Vergleiche belegen die Navigation, nicht Pixelidentität der gesamten Website.

Verlauf: zuerst reproduzierter Fokusverlust beim Größenwechsel behoben; anschließend Menüüberschrift an den Entwurf angepasst und überflüssige innere Zeilentrenner entfernt. Ein unterbrochener Vorlauf mit fehlenden Schriftdateien nach Neubau ist erhalten. Endbilder stammen aus neu aufgebauten tatsächlichen Komponenten mit eigenen eingefrorenen Schriftdateien. 34 abschließende Chromium-Konfigurationen/17 Sprachen und zwei zusätzliche mit echtem Footer bestanden; keine Seiten-/Konsolenfehler. Klick, Tastaturpfeile/Home/End/Escape, Bereichssuche/Leerzustand, Link/Zurück, Kontowechsel, Resize, kurze Viewports und bedienbare einzelne untere Leiste geprüft. Keine offenen P0/P1/P2-Abweichungen im geprüften Chromium-Websiteumfang. WebKit/Safari wegen fehlender Serverbibliotheken sowie physische Geräte/VoiceOver separat offen. Kein Livegang. [Vollständiger Prüfbericht](docs/test-reports/grouped-navigation-2026-12-09.md).

## Firmenübersicht · abschließende Live-Nachlese

final result: passed

Sechs anonyme Live-Browserkonfigurationen in Chromium/WebKit bei320/393/1280px bestanden. Firmen-Kacheln gleich hoch, nur mobile Reihe horizontal scrollbar, Kameraverleih vollständig einzeilig auch320px, Profile/Zurück erhalten X-Position. Keine Seitenfehler oder Seitenüberläufe. Die enge mobile Typografie wurde nach der ersten Veröffentlichung separat vollständig geprüft und veröffentlicht; Originalbilder/Unterlagen und Desktopdarstellung erhalten. [Release und Prüfgrenzen](docs/test-reports/company-category-overview-2026-12-07.md).

## Firmenübersicht · 7. Dezember 2026

final result: passed

Umgesetzte Kategorie-Kacheln mit der freigegebenen Collage bei390/1440CSSpx visuell verglichen. Original-Logo-Kopien, gleicher Ansichtsmaßstab, ruhiger Hintergrund und 224px-Kacheln; sechs Desktopspalten, zwei mobile Kacheln mit horizontaler Fortsetzung nach Markus’ Zusatzauftrag. Der unabhängig gefundene Positionsverlust beim Profilrückweg ist korrigiert und im abschließenden Komponentenlauf nachgeprüft. Gemeinsamer Seitencontainer und echte Filter bleiben erhalten. Tatsächliche gespeicherte Kategorien und Logo-Unterlagen erklären andere Firmenplätze/Farbfelder als im handverlesenen Entwurf. Keine offenen P0/P1/P2-Designabweichungen im geprüften Websiteumfang; echte Geräte-/VoiceOver-Bedienung separat. 30 Komponenten-Konfigurationen in Chromium/WebKit einschließlich17Sprachen bestanden. [Prüfbericht und Vergleichsbilder](docs/test-reports/company-category-overview-2026-12-07.md).

## Gemeinsame App-Leisten – Live-Nachprüfung

Vier Live-Browserkonfigurationen in Chromium/WebKit bei320/393px prüfen die tatsächliche gemeinsame Dockfähigkeit,44pxTouchziele, dunkleAppfarben und vorhandene Header-/Profilquellen. Fünf Touchwünsche erreichen den simulierten Nativehandler; nach Markerentfernung gilt die bisherige Bereichsauswahl. Nachladen, Work-Rückkehr und echte Zurück-Navigation geprüft. Die angesehene WebKit393-Aufnahme zeigt den anonymen Analysehinweis über der gescrollten Projektliste; keine vollständige native oder visuelle Produktabnahme daraus. [Veröffentlichung und Prüfgrenzen](docs/app-shared-shell-integration-20261203.md).

## Native gemeinsame Leisten – Abstand und Bedienungshilfen

R10 zeigte in tatsächlichem SwiftUI-Testinhalt einen zu weit oben liegenden Work-Inhalt (41 statt 121). Body-Padding korrigiert den Abstand; R13 misst in drei Runden Body 121 und Titel 141. Originale WK-/Header-/Dockgeometrie bleibt erhalten. Das ursprüngliche Webprofilmenü verdeckt native Accessibility-Kindbäume über konkrete UIKit-Flags und den SwiftUI-Modifier; Schließen gibt die Bodybedienung zurück. Alle acht Baueingaben und 104 Mac-UIKit-Assertions unabhängig gebunden. Keine vollständige Produkt-Workhome-Bild-, physische iPhone- oder manuelle VoiceOver-Abnahme. [Nachlese und Grenzen](docs/app-shared-shell-integration-20261203.md).

## Gemeinsame App-Leisten – Port nach Länderadministration

Keine neue Geometrie, Farbe, Schrift, Beschriftung oder CSS.96erneuteChromium-/WebKitprüfungen bei320/393/1280px mit originalem Dock auf aktuellerBasis bestanden, darunter44pxTouchziele,Gesten/Enter,modaleSperre undechteBrowser-Zurücknavigation. Header-/Profilvertrag einschließlich17Sprachen in67gezieltenFällen mitgeprüft. NativeHost-/Router-/Formzustände imBrowser kontrolliert; keine iPhoneabnahme. [Integrationsbericht](docs/app-shared-shell-integration-20261203.md).

## Additiver Profilvertrag-Nachfolger

Der getrennte Profilmetadaten-Nachfolger ändert keine sichtbare Geometrie, Farbe, Schrift oder Aktion. Vier weitere tatsächliche Chromium-/WebKit-Konfigurationen bei 320/393px prüfen den unveränderten Header und das scrollbare Originalmenü mit vollständigen Links. Das WebKit-320px-Bild im Abmelde-Ladezustand wurde angesehen: letzte Aktion erreichbar, opake Fläche, keine überlagernden fremden Texte. Der Kopf ist dort durch bewusstes Scrollen zum Abmelden oberhalb des sichtbaren Menüs; kein fehlender Profilbereich. Separater Bericht: [Profilvertrag](docs/app-profile-contract-20261203.md). Native Work-Popoverbedienung bleibt beim Mac Root offen.
