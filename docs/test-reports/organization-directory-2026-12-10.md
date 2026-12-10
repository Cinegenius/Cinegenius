# Organisationsfilter und öffentlicher Folgenrelease · 10. Dezember 2026

## Verhalten und Grenzen

`/organizations` bietet Suche, feste Themenkategorien, Länder, Städte und Sortierung A–Z/neueste zuerst. Alle Länder sind Standard; nur belegte Kategorien/Länder werden angeboten. Mehrere Themen erzeugen keine mehrfachen Organisationen. Filter werden vor der Seitenauswahl angewandt. Auswahl bleibt in der URL sowie beim echten Zurück vom Profil erhalten. Bestehende Freigaben, Logos, Hintergrund und native Listen-/Kartendarstellung bleiben bestehen. Keine Kundenorganisation wird automatisch umklassifiziert.

Das sieben Dateien umfassende Produkt-/Testpaket ist bytegleich dem geprüften `c5b2e00d`; nur Dokumentation wurde mit dem aktuellen Work-/Folgenstand verbunden. Die 17 bereits bestehenden Sprachkataloge tragen die Beschriftungen. Das Folgenpaket hat weiter eine eigene Migration `20261210124040_project_episode_number.sql` mit SHA256 `e6134df3a16544c96627282fbee79fa842f6e1364abc93d3e005ba87db8c88d6`. Organisationen benötigen keine Migration.

## Verifikation

Originale Organisationsbelege: 23 Fachfälle, 19 Chromium-Konfigurationen/17 Sprachen, 22 Designfälle, ESLint und vollständiger Next-/TypeScript-Bau Exit 0/145,546 Sekunden. 31 Originalbelege vollständig gehasht unter `/srv/cinegenius/handoffs/20261210-organizations-release/original-evidence/`, einschließlich früherer Fehlversuche.

Aktuell integriert: 10 Verzeichnisfälle Exit 0/4,626 Sekunden plus 13 angrenzende Sichtbarkeits-/Freigabefälle Exit 0/1,762 Sekunden; 19 tatsächliche Chromium-Konfigurationen Exit 0/35,889 Sekunden, ohne Seitenfehler. Tatsächliche Produktkomponenten und Abfragelogik mit synthetischen Zeilen sowie Framework-Adaptern; keine echte angemeldete Bedienung. Sprachprüfung (17 Kataloge) und 22 Designfälle bestanden. Die getrennte Folgenintegration bestand 69 Fachfälle und 19 Chromium-Konfigurationen; ihr vollständiger Bau vor dieser Ergänzung bestand mit Exit 0/302,638 Sekunden und 3598 unveränderten Eingaben. Diese Angaben überlappen Originalprüfungen und werden nicht addiert. Der anschließend vollständige gemeinsame Produktionsbau ist im Veröffentlichungsabschnitt belegt.

Belege dieser Integration: `/srv/cinegenius/handoffs/20261210-project-episode-number/public-release/`. Angemeldete Livebedienung, WebKit und physische native Geräte separat. PostHog hat weiter kein `error_tracking:read`; keine neue Erfassung, täglicher Prüfagent aus.

## Veröffentlichung

Markus beauftragte ausdrücklich „dann stell live“ und fragte anschließend nach der Organisationssortierung. Zusammen mit Folgennummern und der danach freigegebenen Schulwebsite-Anbindung am 10. Dezember um 15:32:35 UTC veröffentlicht: Runtime `e69b7c6996767fd60ffbcb6cb8d92cedf9201667`, Deployment `dpl_BAHExF1aM2BwicgFygxcFqw9WoaE`. Work wurde davor separat abgeschlossen; Folgen- und Schulmigration nacheinander mit eigener frischer Schema-/Account-/Restorebindung angewendet. Organisationsfilter selbst benötigen weiterhin keine Migration und ändern keine Kundenzuordnung.

Regulärer vollständiger gehosteter Next-/TypeScript-Bau Exit 0/198,978 Sekunden; 3634 Eingaben und 44 Umgebungsmetadaten unverändert. 26 lesende HTTP-Fälle und vier tatsächliche anonyme Chromium-Konfigurationen auf beiden .co-Einstiegen bei 393/1280 Pixeln bestanden: Verzeichnis, Suche APEX, sichtbares Schulprofil und echter Browserrückweg mit erhaltener Suche, kein Überlauf/Duplikat/Seitenfehler und keine Schreibaufrufe. HTTP-Harness auf vorhandene Streamingweiterleitung und geschützten Plugin-Download berichtigt, ursprüngliche Fehlversuche erhalten; kein zweiter Deploy. Echte angemeldete/native Bedienung bleibt separat. Keine Kundenmail; Markus hat APEX selbst informiert.

Abschluss und 51 gebundene Datenbankbelege: `/srv/cinegenius/handoffs/20261210-school-website-sync/production/receipt.safe.json`, SHA256 `ffff0fc559f6aa1a70b39e91dad3d05f816c1352266408f76cc69b6cb7be4a72`. [Schulvertrag und genaue Prüfgrenzen](school-website-sync-2026-12-10.md).
