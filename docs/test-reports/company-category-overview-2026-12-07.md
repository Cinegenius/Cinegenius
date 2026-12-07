# Firmenübersicht nach Bereichen · 7. Dezember 2026

Stand: Umsetzung geprüft; Veröffentlichung nach direktem „stell dann auch live“ beauftragt, tatsächlicher Releasebeleg folgt. Kandidat `06e23f1a` mit Rückwegkorrektur `d6f03681` auf `babcd41c`; aktueller App-Chrome-Stand bleibt enthalten.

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

EU-Projekt346367 vor der Änderung gelesen: im Sieben-Tage-Fenster129 erfasste `$pageview`-Ereignisse für `/companies`. Das belegt keine erfolgreichen Such-/Filter- oder privaten Abläufe. Die Verbindung erlaubt die vorhandene Ereignisabfrage, aber nicht das Daten-Schema-Lesen; keine neue Erfassung oder Automation eingerichtet. Ein Nachherabgleich erfolgt erst nach tatsächlicher Veröffentlichung und wird nicht als kausaler Erfolg gewertet.

Alle detaillierten Originale: `/srv/cinegenius/handoffs/20261207-company-category-overview/`. Veröffentlichungsstatus wird ausschließlich aus dem späteren `production/receipt.safe.json` abgeleitet.
