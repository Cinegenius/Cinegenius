# Firmenlogos: Kontrast und gespeicherte Darstellung · 1. Dezember 2026

## Auftrag und Vertrag

Markus: dunkle Logos wie Sparks besser erkennbar darstellen, auch für andere Firmen, manuell einstellbar; anschließend ausdrücklich „stell auch livr“. Ein gemeinsamer Firmenwert `logo_background`: `auto`, `light`, `dark`, `none`. Alle 17 Sprachkataloge erhalten Label, Auswahl, Hinweis und geschlossene Validierungsfehlermeldung.

Automatik liest einmal einen höchstens 64px großen, flüchtigen Ausschnitt des bereits geladenen Bildes. Transparente Logos erhalten die passend kontrastierende helle oder dunkle Unterlage; vollständig deckende Bilder behalten ihren eigenen Hintergrund. Fehlende Leserechte auf Bildpixel ergeben eine neutrale Unterlage, ohne CORS-, Medien- oder Zugriffsregeln zu ändern. Kein neuer Bilddownload, kein Server-/KI-Aufruf, keine Speicherung von Bildpixeln. Manuelle Auswahl gewinnt auch bei verspätetem Bildladen; Bildwechsel setzt den internen Zustand zurück. Defekte/fehlende Bilder verwenden die bisherige Ersatzanzeige. Bewegung und Kartenrückseiten bleiben erhalten.

## Daten und Flächen

Einstellungen bei Firmenanlage und Bearbeitung, Vorschau und Entwurfswiederaufnahme. Weggelassene Werte alter Clients erhalten die vorhandene Auswahl; neue Firmen starten automatisch. Explizit ungültige Werte einschließlich null werden vor Datenabfragen abgewiesen. Eigentümer-/Adminrechte bleiben unverändert. Alle ausdrücklichen Firmenprojektionen führen das neue Feld mit: Startseite, Verzeichnis/Karte, Detail, verknüpfte Firmen im Crewprofil, Anbieterkarte, Firmenverwaltung, Hauptsuche und Kopfsuche.

Die produktive Spalte existiert bereits als text NOT NULL DEFAULT auto mit Check auto/light/dark; 80 bestehende Firmen stehen beim Vorablesen auf auto. Migration `20261201212802_company_logo_background.sql` erweitert ausschließlich die erlaubten Werte um none und bleibt auch auf Installationen ohne die reservierte Spalte anwendbar. Kein pauschales Migration-Push oder Nachfüllen des historischen Registers. Produktive Anwendung erfolgt separat innerhalb einer Transaktion mit unverändertem Firmeninhalt, Tabellen-/Spaltenrechten, RLS und Policies.

## Prüfstand und Grenzen

Gezielte Klassifizierungs-, API-, Formular-, Projektions-, Bewegungs- und SQL-Fälle sowie Browserprüfung mit den tatsächlichen React-Komponenten und synthetischen Firmen. Geschützte Medienanzeige bleibt `MediaImage`; Next Image ist im Komponentenprüfharness durch ein gleiches HTML-img ersetzt. Browserprüfungen sind keine echte Anmeldung oder Speichervorgänge in Produktion. Kopf-Suchdialoghülle und Bridge sind simuliert; geprüft wird die tatsächliche Suchergebnisdarstellung. Tatsächliche AppChrome-Hülle und gemeinsame App-CSS werden verwendet; native Geräteabnahme bleibt gesondert.

Artefakte: `/srv/cinegenius/handoffs/20261201-company-logo-contrast/`. Abschlusszählung, stabiler vollständiger Build und tatsächlicher Produktionsbeleg folgen nach Abschluss. Unveröffentlichte App-/Smart-Kandidaten gehören nicht in diesen Release.

## Abgeschlossene Kandidatenprüfungen

120 gezielte Funktions-/API-/Formular-/Projektions-/SQL-Fälle bestanden. 38 tatsächliche Komponenten-Browserkonfigurationen in Chromium und WebKit, über alle 17 Sprachen bei 320px sowie Deutsch bei 393/1280px, bestanden. Keine zusätzlichen Bildabfragen bei Auswahlwechsel; Kartenrückseiten, beide Suchlayouts, Kopfsuche, Fehlerersatz, verspätete Bilder und verweigerter Pixelzugriff geprüft. Der zeitbegrenzte Vordergrundprozess beendete 36 Fälle; die verbleibenden zwei Fälle wurden mit unveränderten Produkteingaben separat beendet, zusammengeführt und auf eindeutige Konfigurationen geprüft.

Weitere sechs App-Konfigurationen mit zwölf Cinema-/Pure-Kontrastprüfungen verwenden die vollständige CSS-Deklaration des gebundenen Native19/20-Originalhosts plus aktuelle Web-CSS und AppChrome. Quellhash unabhängig abgeglichen; native Hoststeuerung und reale Geräteinstallation werden damit nicht behauptet. Select-Schriftkontrast jeweils mindestens 4,5:1, appearance-none verhindert Safari-Systemhintergrund, gewählte Logo-Unterlagen bleiben auch im App-Materialstil erhalten. Die 24 geänderten TS/TSX-Dateien haben gegenüber ihrer Basis keine zusätzlichen ESLint-Befunde (14 bestehende Befunde, davon vier Fehler). Designprüfung und 17 Sprachkataloge bestanden.

APP hat das unveränderte native Hostpaket unabhängig gegen Native19/20 geprüft sowie Quelländerungen und WebKit-320px-Screenshots in Cinema/Pure gegengelesen. Teilgegenprobe ohne weitere Blockade: `app-source-review-r3.safe.json`; keine eigene Wiederholung des Browserlaufs und keine Geräteabnahme. Vordergrund-Bauprozesse erreichten das Laufzeitlimit des Werkzeugaufrufs; deshalb erfolgt der abschließende feste Bau mit eigenem Ergebnisbeleg außerhalb dieses Limits, nach Ende des vorherigen eigenen Bauprozesses. Frühere abgebrochene oder überlappende Versuche gelten nicht als Abschlussbeleg.

## Veröffentlichung und Liveprüfung

Am 1. Dezember 2026 nach ausdrücklicher Freigabe als Runtime `4c93129a6e48a4df85cdcc17356a780420dece4e` / Deployment `dpl_6LqK1DCXZZaTGQPMNVqyLPPE94nH` veröffentlicht. Lokaler Abschlussbau: Exit 0, 158,6 Sekunden, 2024 Eingaben vor/nach identisch und unabhängig in der kanonischen Veröffentlichung nachgehasht. Normaler geschützter Produktionsbau: Exit 0, 183,82 Sekunden. Beide Produktionsadressen nach den Browserprüfungen READY auf exakt dieser Runtime, 24 Umgebungsmetadaten unverändert.

Die gezielte Datenbanktransaktion erhielt alle 80 vollständigen Firmenzeilen sowie Tabellen-/Spaltenrechte, RLS und Policies. Anschließende unabhängige Leseabfrage bestätigt den validierten Vier-Werte-Check, bisherigen Default und Rechte. Kein historisches Migrationsregister pauschal nachgefüllt.

Zwölf anonyme HTTP-Prüfungen und 16 Live-Browserfälle: Chromium/WebKit jeweils 393/1280px, echtes Sparks-Firmenprofil, tatsächlich bediente Firmensuche, allgemeine Suche und geschützter Firmenformular-Einstieg. Logo-Unterlage, geladenes Bild, Überlauf und Scriptfehler geprüft; keine Fehler, keine angemeldeten Speichervorgänge, kein KI-Aufruf. WebKit benötigte vor seiner ersten HTTPS-Navigation das bereits vorhandene lokale GIO-TLS-Modul; der danach vollständig ausgeführte Lauf verwendet normale Zertifikatsprüfungen. Das ist keine Produktkorrektur und keine native Installation.

Finaler Beleg: `/srv/cinegenius/handoffs/20261201-company-logo-contrast/production/receipt.safe.json`. Frühere Kandidaten-/Prüfnotizen oben dokumentieren ihren jeweiligen Zeitpunkt; dieser Abschnitt belegt die tatsächliche Veröffentlichung.
