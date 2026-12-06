# Crew-Hauptseite: weltweite Mischung · 6. Dezember 2026

Status: isoliert vorbereitet; nicht veröffentlicht. Finaler Quellstand `cf7278e806ea8a6ccff54d7e9dc74b7591020c64` (Produktcode `624935e9`, danach nur generierte Übersetzungsauswahl) (Grundmischung `979c731b`, enger Rückweg-Nachfolger `ddd071fb`), Basis `d5a45f4e`.

## Auftrag und Verhalten

Markus verlangt auf der Crew-Hauptseite alle paar Tage eine neue bunte Mischung. Er hat ausdrücklich **weltweit mischen; Ort nur per Filter** gewählt und die Crew-Auswahl auf der Startseite ausgeschlossen. Nur `/creators` erhält diesen neuen Standard.

Die Standardsortierung „Bunt gemischt“ verwendet eine aus Profil-ID und einem gemeinsamen Drei-Tage-Zeitraum abgeleitete Reihenfolge. Name, Verifizierung, Registrierungsalter und Ort sind dabei keine Rangfaktoren. Orts-, Berufs- und weitere Filter begrenzen weiterhin die Auswahl. Alphabetisch, beste Bewertung und meiste Bewertungen bleiben als gezielte Sortierungen verfügbar. Der neue Sortiertitel ist in allen 17 Sprachkatalogen enthalten.

Alle bisher ohnehin automatisch geladenen Profilseiten werden vor der ersten Ergebnisanzeige abgeschlossen. Damit können auch Profile außerhalb der ersten 96 alphabetischen Datensätze oben stehen; die erste Anzeige wird nicht nach jeder Antwort umsortiert. Währenddessen gibt es einen Ladehinweis, bei Fehlern eine Wiederholung ohne Verlust der Filter. Eine hängende einzelne Anfrage endet nach 15 Sekunden. Der tatsächliche Ergebnissatz wird weiterhin serverseitig nach den bisherigen Sichtbarkeitsrechten gefiltert; keine Zugriffs- oder Veröffentlichungsänderung.

Der Zeitraum wird vom Server übergeben und im kontogebundenen Zustand des echten History-Eintrags gespeichert. Nachladen, Filtern und Zurück aus einem Profil behalten dieselbe Mischung. Eine neu geöffnete Seite oder ein hartes Neuladen erhält den aktuellen Zeitraum. Es gibt keinen Timer, der eine geöffnete Liste umsortiert, und keine regelmäßigen Zusatzanfragen. Der bisherige separate Ortspräferenzabruf entfällt nur in dieser Crew-Ansicht.

## Prüfungen

- 41 gezielte Fachfälle: Drei-Tage-Grenze, deterministische ID-Reihenfolge, weltweit und ohne Namens-/Verifizierungsrang, Vollständigkeit, Filter/Paging, vorhandene Berufs-/Sprach-/Navigationsverträge sowie die unveränderte Startseiten-Auswahl.
- 24 tatsächliche Komponenten-Konfigurationen: Chromium und WebKit bei 320/393/1280 CSS-Pixeln; zusätzlich alle übrigen 16 Sprachen bei 320 Pixeln. Synthetische Konten und API-Antworten; Kartenengine und Fotos ersetzt. Zwei folgende Profilpakete, vollständige erste Mischung, 24→48, echte Browser-Zurück-Navigation über eine Zeitgrenze, hartes Neuladen, explizite Sortierungen, Ortsfilter und Fehler/Wiederholen. Keine Seitenfehler und kein horizontaler Seitenüberlauf in diesen Fällen.
- Sechs zusätzliche Browserfälle: tatsächlicher 15-Sekunden-Timeout mit Wiederholen, drei Tage vorgestellte Browserzeit ohne Umsortierung/Netzwerkabruf, veraltete Antworten nach einem neuen Serverdatensatz sowie vollständige leere Ergebnisse; jeweils Chromium/WebKit.
- 22 Designfälle und i18n-Prüfung für alle 17 Kataloge bestanden.
- Gezieltes ESLint: neue Hilfen und Serverseite ohne Fehler. Im bestehenden Crew-Client bleiben die drei gegenüber der Basis bereits vorhandenen Fehler und drei Warnungen; keine neuen Regeln verletzt. Die bereits vorhandene unbenutzte Serverimporte-Warnung bleibt ebenfalls erhalten.
- Ein älterer Komponenten-Testloader `profile-trait-labels.test.mjs` konnte Clerk-Abhängigkeiten nicht laden und wird nicht als bestanden gezählt. Seine Daten-/Labeltests ersetzen keine Komponentenprüfung; die oben genannten realen Browserkomponenten prüfen den neuen Titel und Ortsfilter in allen Sprachen.

Vollständiger lokaler Next-/TypeScript-Bau bestanden (Exit 0, 171,039 Sekunden, alle 2.288 gebundenen Eingaben unverändert). Die finalen 41 Fachfälle, 24 Komponenten-Konfigurationen und sechs ergänzenden Browserfälle sind auf den finalen Quellen erneut bestanden. Unabhängige APP-Nachlese R2: alle zwölf zusätzlichen Chromium-/WebKit-Konfigurationen bei 393 Pixeln bestanden, ursprünglicher Rückweg-Befund behoben, keine weiteren konkreten Blocker. Langsamer Rückweg mit 503 und sichtbarem Wiederholen, eigenes Scrollen, Sortier-/Ansichts-/Mitgliedwechsel und harte Neuladung in neuer Epoche sind gebunden geprüft. Keine Addition zu den überlappenden eigenen Rückwegfällen. Die erste unvollständige Bauausführung wurde wegen einer ineffizienten Prüfwertvergleichsschleife im externen Bauprotokollierer beendet; sie zählt nicht als bestanden. Produktquellen wurden dabei nicht geändert.

## Gefundener und korrigierter Rückwegfehler

Die unabhängige APP-Nachlese fand am ersten Kandidaten einen echten Rückschritt: Bei 48 sichtbaren Karten, Klick auf Karte 31 und einer um 3,1 Sekunden verzögerten Folgeantwort schrumpfte die Liste vor dem 2,5-Sekunden-Endversuch der gemeinsamen Scrollwiederherstellung. Der eingefrorene Elternvergleich mit 144 Profilen behielt y=1835; der ursprüngliche Kandidat verlor in Chromium/WebKit y=1862 auf 265/266. Die ersten schnellen Rückwegfälle hatten diesen zeitabhängigen Fehler nicht abgedeckt.

Die Korrektur speichert nur die tatsächliche Ergebnishöhe im bestehenden kontogebundenen History-Eintrag, gebunden an Filter, Zeitraum, Ansicht und sichtbare Anzahl. Während des Ladens wird der Platz reserviert, ohne alte Profile anzuzeigen. Lade- und Fehlerhinweise mit Wiederholen bleiben dabei sichtbar. Die globale Scrollwiederherstellung, ihre Zeitgrenze und Reaktion auf eigenes Scrollen bleiben unverändert. Der ursprüngliche Gegenfall bleibt unter `app-review-r1` erhalten; Nachfolgerbelege sind getrennt. Die eigene Nachprobe auf `ddd071fb` bestätigte bei 168 Profilen in beiden Browsern y=1853→1853.

## Grenzen und Veröffentlichungsstatus

Die Browserprüfungen verwenden gezielte lokale Ersatzdaten, keine echten angemeldeten Produktionskonten, Kartenkacheln oder Geräte. Kein Livegang, keine Migration, keine Rechte-/Flagänderung und keine native Installation. Die vorhandene Startseite sowie alle anderen Verzeichnisse bleiben funktional unverändert. Bei sehr großen Profilbeständen bleibt die bereits bestehende vollständige Paketladung eine Skalierungsgrenze; ein serverseitiger gemischter Cursor wäre eine separate Weiterentwicklung.

Belege: `/srv/cinegenius/handoffs/20261206-crew-directory-mix/` (Fachtests, i18n, Design, ESLint-Vergleich, tatsächliche Komponenten, Screenshots, Bau und Abschlussbeleg).
