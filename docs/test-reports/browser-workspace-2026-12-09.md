# Browser Work · privater Dreierpilot

Veröffentlicht am 10. Dezember 2026 um 00:01:19 UTC als Runtime
`7499bcc05e263a7fba499499603019aafc3476db`, Deployment
`dpl_2xnGK31virsVMJjRMrgyxNo8Rata`. Beide .co-Einstiege nachgeprüft.
Markus hat Bau und Livegang für sich, Mathias und Molo im lokalen APP-Auftrag
ausdrücklich beauftragt. WEB veröffentlicht den Browserteil; APP koordiniert den
geprüften Datenbankanschluss und den nativen Dateivertrag. Keine globale Freigabe.

## Verhalten

`/work` und der berechtigte Browserfallback von `/app/workspace` bieten Meins,
bestehende Teams und Tools. Der persönliche Menüeinstieg ist an das aktuell
angemeldete freigegebene Konto gebunden. Der native Einstieg bleibt erhalten.
Private Projekte werden ausdrücklich angelegt; bestehende Teammitgliedschaften
werden weder ergänzt noch umgewidmet. Molo erhält dadurch keine Hauptadminrechte.

Grundrisse unterstützen Räume, Eckpunkte, Maßstab, Objekte, Undo/Redo, Zoom und
Einpassen. Ein gespeicherter Grundriss kann als unveränderliche Shotmaker-Basis
übernommen werden. Shotmaker bietet Setups, Kameras, Licht mit 0–100 % Dimmung,
Shots und Szenen; Übersicht und Materialliste verwenden gespeicherte Angaben.
Der Bedarf über aufeinanderfolgende Setups wird als Maximum ausgewiesen. Unbekannte
Leistungswerte bleiben unbekannt; CSV enthält BOM, CRLF und Schutz vor Formeln.

CGPLAN/CGSHOT bleiben vollständige Originale im bestehenden CGWORK-Dateiweg.
Unveränderte Dokumente behalten ihre Originalbytes, bearbeitete Dokumente ihre
nicht betroffenen Felder. PNG/JPG/GIF/WEBP-Vorlagen werden dargestellt. PDF/HEIC und
Kartenbilder werden mit ausdrücklichem Hinweis erhalten, nicht in dieser ersten
Browseransicht gerendert. Kartenumrisse und Geometrie bleiben sichtbar.

Speichern prüft aktuelle Rechte und Version. Ein Konflikt erhält den lokalen
Entwurf. Verlorene Antworten und abgelaufene Uploads führen nicht zum stillen
Überschreiben; Fortsetzen ist ausdrücklich. Während eines Dateiwechsels bleiben
Schreibaktionen gesperrt und der bestehende Entwurfsschutz aktiv. Kontowechsel
entfernt private Anzeige und entwertet ausstehende Antworten.

Dateilöschung und Löschen eigener privater Projekte verwenden den bestehenden
Purge-Ablauf mit frischer Vorschau und Bestätigung. Persistiert wird ausschließlich
die kontogebundene Wiederaufnahmereferenz. Eine verlorene Antwort wird über Status
geklärt; ein Neuladen sendet keinen zweiten Löschauftrag. Angenommen ist nicht
gleich vollständig gelöscht. Gemeinsame Teamprojekte erhalten keinen pauschalen
Projekt-Löschknopf.

## Prüfung

Belegverzeichnis:
`/srv/cinegenius/handoffs/20261209-browser-workspace-connection`.

- 57 abschließende lokale Dokument-/Geometrie-/Fassaden-/SQL-/Löschfälle bestanden.
  Frühere unabhängige Shotmaker- und Materialprüfungen liegen daneben; nicht zu
  einer vermeintlich überschneidungsfreien Gesamtsumme addiert.
- Zwölf vollständige Chromium-Abläufe r7 und r9 bestanden: Erstellen/Speichern,
  verlorene Antwort plus neuere Fremdversion, verzögertes Öffnen, Konflikt und
  Neuladen, identischer Import, 5,6-MiB-Import, Grundriss→Shotmaker, CSV, Teams,
  bestätigte Löschwiederaufnahme und Kontowechsel. Tatsächliche UI, Fassade,
  Routen und lokale SQL-Funktionen; synthetische Konten und Storageanbieter.
  Der private Formularentwurf ist ein synthetischer Konto-/Versionsadapter.
- 17 tatsächliche Sprachkonfigurationen einschließlich Materialansicht und
  heruntergeladener CSV geprüft. 17 Kataloge mit 13.077 Schlüsseln vollständig.
- Je vier aktuelle Chromium- und WebKit-Geometrieprüfungen bei 320×568,
  640×400/200 %, 1024×600 und 1440×600/200 %. 44-Pixel-Ziele, lesbare Labels,
  native Kamerarichtung (+X bei 0°), gedrehte Begrenzungen, per Scrollen erreichbare
  Inspektorfelder und gespeicherte Tastaturänderungen bestanden. WebKit lief mit
  vorhandenen lokalen Bibliotheken; keine physische Safari-/iPhone-Abnahme.
- 88 angrenzende Navigations-/Zugriffsfälle bestanden. Der vorhandene Footer-Test
  fehlte im ersten Lauf wegen alter Import-/Proxy-Mocks; ausschließlich diese
  Testanbindung korrigiert, danach alle vier Footerfälle bestanden.
- 22 Designfälle, vollständige Sprachprüfung und gezieltes ESLint bestanden.
- Vollständiger lokaler Next-/TypeScript-Bau mit Exit 0, Session 70680.
  Alle 3.832 gebundenen Eingaben waren unmittelbar danach unverändert.
  Anschließend ausschließlich Footer-Testfixture und dieser Prüfbericht ergänzt.

R8 der Originalausgabe verwendete nach einem bewusst simulierten Peer-Rename alte
Sidebar-Metadaten. Die Öffnung wurde korrekt mit 409 abgewiesen; der Test wartete
irrtümlich auf einen bereits sichtbaren Speicherstatus. R9 aktualisiert die
Dateiliste und wartet die richtige Editorüberschrift ab. Beide Vorläufe bleiben
erhalten; keine Produktänderung zur Anpassung an eine falsche Testannahme.

Die zwei tatsächlichen Browser-Speicherausgaben liegen mit Hashes unter
`web-native-save-r9/`. Sie enthalten einen manuellen Grundriss und eine daraus
erstellte Shotmaker-Basis mit Kamera, 35-%-Lampe und Szene 4. Der große Importtest
enthält ausdrücklich einen synthetischen opaken Blob und ist kein RoomPlan-Scan.
Die echte native37-Leser-Gegenprobe besteht für beide Dateien: Inspect, Import,
Neubindung, Validierung, Reencode und erneutes Inspect. Eine unabhängige externe
Nachlese prüft alle Schlüssel, Arrayreihenfolge, UTF-8-exakte Zeichenketten und
Zahl-/Bool-Typen. Ausschließlich die ausdrücklich vorgesehenen lokalen Import-IDs,
Projektzuordnung und Revision ändern sich. Keine Schemaausnahme, kein Sensoraufruf.
Originalbelege und eingefrorene Swift-Quellen liegen im Paket
`actual-browser-native37-import-handoff-r1.tar.gz`, SHA256
`4e9f84b7433c18338ffc4bd5ccc315bee2bb66db207134a13bb248716f68e274`.

## Tatsächliche Veröffentlichung

APP hat die geprüfte Migration SHA256 `652b23df4bb742899c136f5bd27f7778be56cc07f7676ea43b53f96b7c85c9a8`
atomar angewendet. Sechs bestehende Funktionskörper additiv geändert; drei Tabellen,
sieben Funktionen und sieben Trigger ergänzt. Vorhandene Identitäten, ACLs,
Eigentümer und Aufbewahrung erhalten. Aktive Bereinigung bleibt aktiviert,
endgültiger Provider-/Backupabschluss deaktiviert. Frische getrennte Datenbank-
und PostgREST-Nachlese bestanden; nach Release erneut identische Fingerprints.

Die drei bestehenden Konten wurden um 23:51:27 UTC frisch geprüft. Die neue
sensible Produktionseinstellung `WORKSPACE_BROWSER_USER_IDS` bindet genau diese
drei IDs; alle 43 bestehenden Einstellungen blieben erhalten. Fünf benötigte
Work-Schalter wurden über einzelne lesende Anbieteraufrufe als bereits aktiviert
bestätigt. Kein Konto, keine Teammitgliedschaft oder Adminrolle wurde ergänzt.

Normaler geschützter Produktionsaufruf mit vollständigem gehostetem Next-/TypeScript-
Bau: Exit 0, 294,822 Sekunden. Sauberes `main == origin/main`, alle 3.833 gebundenen
Eingaben sowie 44 Umgebungsmetadaten vor/nach unverändert. 22 lesende Live-HTTP-Fälle
und vier anonyme Chromium-Konfigurationen bei 393/1280 Pixeln auf beiden .co-
Einstiegen bestanden, ohne Seiten-/Konsolenfehler oder API-Schreibaufrufe.
Kurze Runtime-Nachlese vom 00:01:19 bis 00:02:08 UTC ohne Fehler/Fatal-Treffer;
kein langfristiger Wirksamkeitsbeweis. .de ist ausschließlich Provider-Metadatum.

Vor Veröffentlichung wies eine alte gespeicherte API-Sitzung den ersten Metadaten-
Abruf mit 403 ab. Reguläres CLI-Whoami erneuerte sie; Identität anschließend bestätigt.
Eine separate APP-Hilfsprüfung über CLI `env run` legte unerwartet ein zusätzliches
Prüfprojekt an. Der Livegang wurde angehalten. Das exakt zugeordnete Prüfprojekt
enthielt nur den sicheren Boolean-Prüfer, keine Geheimnisse oder Produktquellen;
APP entfernte es mit HTTP 204 und bestätigte Projekt/Deployment jeweils mit 404.
CineGenius-Projekt, Verknüpfung und Einstellungen blieben unverändert. Erst nach
diesem Beleg wurde der reguläre CineGenius-Release gestartet. Originalfehler und
Bereinigungsbelege bleiben erhalten; kein zweiter CineGenius-Deploy.

Abschlussbeleg: `production/receipt.safe.json` im genannten Belegverzeichnis.

## Freigabegrenzen

Echte Anmeldung und Bedienung mit den drei Konten, physische Geräte und historische
Provider-/Backupaufbewahrung sind nicht durch lokale Browserprüfungen bewiesen.
Keine Kundenmail, neue Messung, neue Teammitgliedschaft oder native Installation.
PostHog-Fehlernachlese scheitert am fehlenden `error_tracking:read`; daraus folgt
keine Fehlerfreiheit. Der tägliche Prüfagent bleibt ausgeschaltet.
