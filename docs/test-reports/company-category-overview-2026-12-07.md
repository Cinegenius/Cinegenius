# Firmenübersicht nach Bereichen · 7. Dezember 2026

Stand: veröffentlicht und öffentlich geprüft am 07.12.2026 um 14:24 Uhr MEZ. Runtime `22079ffc`, Deployment `dpl_6Ab6or2t25hnuS3BLjjZCHxjcrK8`; Ausgangsstand `babcd41c`, Funktionskorrektur `d6f03681`, rein mobiler Überschriften-Nachfolger `22079ffc`. Vorheriger App-Chrome-Stand erhalten.

## Verhalten

Nur `/companies`: gefüllte Kategorien mit bis zu sechs Vorschauen und „Alle ansehen“, zusätzlich „Alle Firmen“. Jede Firmen-ID erscheint in den Übersichtsbereichen höchstens einmal. Platzierung anhand der ersten gespeicherten erkannten Kategorie, anschließend exakte unterstützte ältere Leistungsbezeichnungen; sonst „Sonstiges“. Das ist nur Darstellung, keine neue Hauptkategorie in der Datenbank. Alle gespeicherten Zuordnungen bleiben für die bewusste Kategorieauswahl erhalten, z. B. Kamera und Licht. Fehlende Kategorien bleiben über Sonstiges und die ungegliederte Liste erreichbar.

Gleich hohe 224px-Kacheln, vollständiges Logo oben, Name/Leistungen/Ort darunter. Sechs Spalten ab1200px, vier ab1000px, drei ab768px. Auf Smartphones sind zwei Kacheln nebeneinander sichtbar; Markus’ Ergänzung ist eine nativ horizontal scrollbare Reihe mit bis zu sechs Vorschauen. Keine automatische Bewegung, keine zusätzlichen Carousel-Abhängigkeiten. „Alle ansehen“ öffnet weitere Treffer. Der Seitenrand bleibt ruhig. Kategorie/Ansicht/Nachladen sowie die horizontale Reihenposition bleiben über die vorhandene echte Browserhistorie beim Rückweg erhalten. Koordinaten werden konto-, kategorien- und filtergebunden gespeichert, ohne neue Historyeinträge.

Gemeinsame Kopfzeile, Filter, Karten-/Listenansicht, Seitenhintergrund mit bestehendem Ausschnitt, originale Logos und deren gespeicherte Hintergrundauswahl bleiben erhalten. Ein bewusst transparentes dunkles Logo wird nicht eigenmächtig aufgehellt. Startseiten-Firmen, Firmenprofile, API/Datenbankverträge, Rechte und native Quellen bleiben unverändert.

## Prüfungen und Grenzen

- 16 Fachfälle: neue Einmal-Zuordnung, sechs Vorschauen, Legacy/fehlende Kategorien, vorhandener tatsächlicher Komponentenfilter und gemeinsame Kategoriehelfer. Der erste Lauf hatte einen veralteten Importmock im bestehenden Testloader; ausschließlich diesen an die neue Abhängigkeit angepasst. Abschließend alle16 bestanden.
- 46 angrenzende Fälle: öffentliche Firmenabfrage, Logo-Unterlagen/Bewegung, Firmen-Katalogübersetzungen und geografische Reihenfolge bestanden.
- 30 abschließende tatsächliche Komponenten-Browserkonfigurationen: Chromium/WebKit bei320/393/800/1024/1440px; echte Komponenten mit synthetischen Accounts/Netzwerk und Kartenengine. Zusätzlich Original-Logo-Vorschauen bei390/1440px und alle17Sprachen in Chromium. Gleiche Kachelhöhen, horizontales Scrollen mit wiederhergestellter Position nach Profil/Zurück nur innerhalb der mobilen Reihen, keine Seitenausweitung, keine doppelten Firmen-IDs, vollständige Kategorie, 24→40, Suche, Sonstiges, Profil/Zurück, Liste/Karte und verzögerte Ortsantwort geprüft. Abschließend keine Seiten-/Konsolenfehler.
- 17 Sprachkataloge, vorhandene Designprüfung und gezieltes ESLint bestanden; keine Erweiterung der Altliteral-Ausnahmeliste.
- Angesehene Ziel-/Ist-Vergleiche bei390/1440px: `browser/comparison-390.png`, `browser/comparison-1440.png`. Der Entwurf verwendete handverlesene Firmen und schematische Filter; die Umsetzung verwendet gespeicherte Zuordnungen, bestehende Sortierung, Originalunterlagen und den gemeinsamen Seitencontainer. Zugängliche 44px-Schalter und 224px-Kacheln bleiben wichtiger als pixelgenaues Nachbauen der kleineren schematischen Bedienflächen.

Frühe Harnessprobleme (beim Rückweg erneut festgehaltene Ortsantwort, WebKit-Modulsuche und wegen externer statt lokal zugeordneter Fixturebilder nicht lesbare Canvasdaten) sind separat erhalten. Danach vorhandene Browserbibliotheken eingebunden und Fixturebilder auf ihre lokalen Originalkopien abgebildet; keine Zertifikatsumgehung oder Produkt-Logoänderung. Der erste Gesamtbau wurde nach Markus’ zusätzlichem Swipe-Auftrag bewusst mit143 beendet und zählt nicht als bestanden. Ein anschließender vollständiger Next-/TypeScript-Bau bestand mit3082 unveränderten Eingaben. Die unabhängige APP-Nachlese reproduzierte danach die verlorene horizontale Position beim Profilrückweg in vier App-Konfigurationen. `d6f03681` korrigiert sie über den vorhandenen Kontohistorienvertrag; der endgültige vollständige Next-/TypeScript-Bau bestand anschließend erneut mit Exit0 und3082 unveränderten Eingaben (`build.safe.json`). Die abschließenden30 Komponenten-Konfigurationen enthalten jetzt den horizontalen Profilrückweg.

Keine echte angemeldete Kontobedienung, keine physische iPhone-/Android-/VoiceOver-Abnahme. Kartenengine ist in den Komponentenfällen ersetzt; keine neue Kartenproviderabnahme. Keine neuen Nutzerdaten, Mitarbeiterrechte, Migrationen, Testmails oder Geräteinstallation.

## Unabhängige APP-Nachlese

Finaler `d6f03681` unabhängig mit23 Quellenbindungen geprüft: zwölf Chromium-/WebKit-Konfigurationen bei320/393/1280px in Website und App-Darstellung bestanden. Acht mobile Profilrückwege stellen die exakte X-Position wieder her; vier mobile App-Fälle bestätigen Filter-/Kontowechselreset sowie Kategorie-Dialog/Escape/Fokus. Bestehende CSS-Bytes außerhalb des neuen Firmenblocks und alle bisherigen17 Sprachkatalogwerte erhalten. Nach elf erfolgreichen Fällen endete der Reviewprozess mit143, Ursache unklar; ausschließlich die letzte Konfiguration lief mit unverändertem Bundle separat erfolgreich. Keine Produktänderung durch den Reviewer. Alle Beleg- und Quellenhashes vor Release erneut geprüft.

## PostHog

EU-Projekt346367 vor der Änderung gelesen: im Sieben-Tage-Fenster129 erfasste `$pageview`-Ereignisse für `/companies`. Das belegt keine erfolgreichen Such-/Filter- oder privaten Abläufe. Die Verbindung erlaubt die vorhandene Ereignisabfrage, aber nicht das Daten-Schema-Lesen; keine neue Erfassung oder Automation eingerichtet. Nach Veröffentlichung erneut gelesen: weiterhin129 erfasste Seitenaufrufe im abgefragten Fenster; kein kausaler Erfolgsnachweis. Originalantwort unter `production/posthog-after.safe.json`.

Alle detaillierten Originale: `/srv/cinegenius/handoffs/20261207-company-category-overview/`. Der tatsächliche Veröffentlichungsstatus ist unter `production/receipt.safe.json` gebunden.

## Tatsächliche Veröffentlichung

Erster Release `cbe47955` / `dpl_R4p5tb9sCN2tciyFVwtLv4seg8m9` lief regulär mit Exit0/146.861Sekunden durch.14 HTTP-Fälle und zwei mobile Chromium-Abläufe bestanden. Die visuelle320px-Nachlese zeigte einen unschönen Überschriftenumbruch; ausschließlich zwei mobile Firmen-CSS-Regeln wurden ergänzt. Der erste Desktop-Harness erwartete außerdem irrtümlich genau sechs Firmen, obwohl nur fünf primär Kamera zugeordnet waren. Der korrigierte Check trennt sechs Rasterspalten von höchstens sechs vorhandenen Firmen; keine Änderung von Firmenzuordnungen.

`22079ffc` wurde separat mit sechs lokalen Breiten-Konfigurationen, vollem Next-/TypeScript-Bau und sechs unabhängigen Vorher/Nachher-Konfigurationen nachgeprüft. Alle22 anderen geänderten Quellen und sämtliche Funktionen bleiben identisch zu R2. Finaler regulärer geschützter Release Exit0/114.571Sekunden,3082 unveränderte Eingaben,42 unveränderte Umgebungsmetadaten.14 neue HTTP-Fälle und sechs vollständige Live-Browserkonfigurationen (Chromium/WebKit,320/393/1280px) bestätigen eindeutige Vorschauen, mobile Reihen, horizontale Position nach echtem Profil/Zurück, volle Kategorie, Alle Firmen und geschützten Firmeneinstieg. Keine Seitenfehler. Tatsächliche mobile und Desktopdarstellung visuell nachgelesen. PostHog erneut gelesen; unveränderte oder wenige Ereignisse sind kein Erfolgsnachweis. Beide .co-Einstiege geprüft; .de bleibt ausschließlich Provider-READY-Metadatum.

Endgültiger Beleg `/srv/cinegenius/handoffs/20261207-company-category-overview/production/receipt.safe.json`; ursprüngliche Veröffentlichung samt Harnessgrenze unverändert unter `production-first/`. Keine Datenmigration oder native Installation. Physische Geräte, echte angemeldete Bedienung, Kartenprovider und VoiceOver bleiben separat.

Gezielte Bildnachlese: Im ersten WebKit-Screenshot waren zwei Logos noch nicht geladen. Nach Abwarten sind alle fünf Logos der Kamerareihe in Chromium und WebKit vollständig geladen (positive natürliche Bildgröße); die fertige WebKit-Ansicht wurde visuell geprüft. Belege: `production/logos-settled.safe.json` und `production/webkit-logos-settled.png`. Keine Änderung an Bildquellen oder gewählten Logo-Unterlagen.
