# Browser Work · privater Dreierpilot

Stand: 10. Dezember 2026, lokal vollständig gebaut; produktive Migration,
Konfiguration und Veröffentlichung vor dem Release gesondert nachweisen.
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
Die native Leser-Gegenprobe wird separat vom lokalen APP dokumentiert.

## Freigabegrenzen

Vor Livegang: APP wendet ausschließlich die geprüfte Migration mit frischen
Account-/Team-/Restorebindungen an. WEB bindet `WORKSPACE_BROWSER_USER_IDS` an die
drei frisch bestätigten Konten, erhält alle anderen Einstellungen und verwendet
sauberes `main == origin/main` sowie `npm run deploy:production`.

Echte Anmeldung und Bedienung mit den drei Konten, physische Geräte und historische
Provider-/Backupaufbewahrung sind nicht durch lokale Browserprüfungen bewiesen.
Keine Kundenmail, neue Messung, neue Teammitgliedschaft oder native Installation.
PostHog-Fehlernachlese scheitert am fehlenden `error_tracking:read`; daraus folgt
keine Fehlerfreiheit. Der tägliche Prüfagent bleibt ausgeschaltet.
