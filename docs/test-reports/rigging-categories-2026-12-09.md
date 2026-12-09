# Rigging bei Firmen und Schulen

Stand: 9. Dezember 2026. Auf dem veröffentlichten Standort-/Stückzahlstand `5620ea6e` vorbereitet; Veröffentlichung noch nicht abgeschlossen.

## Befund und Änderung

Die lesende Bestandsprüfung fand APEX Riggingschule mit `sonstiges` und `grip-verleih`. Der bisherige Katalog bot lediglich „Grip & Rigging“ im Verleihbereich. Eine Schulung konnte deshalb nicht passend ausgewählt werden. Das offizielle Angebot bestätigt den Ausbildungsschwerpunkt: https://apex-riggingschule.de/ . Keine Kundendaten wurden umklassifiziert.

Zwei additive Firmen-IDs: `rigging-service` und `rigging-schulung`. Dienstleistungen stehen unter „Verleih & Technik“, Schulungen unter „Schulen & Weiterbildung“. Bestehendes `grip-verleih` heißt jetzt eindeutig „Grip- & Rigging-Verleih“. Der vorherige exakte gespeicherte Dienstleistungsname bleibt als Alias erhalten. Mehrfachauswahl, bestehende IDs und Firmenrechte bleiben unverändert. Die Kategorieübersicht zeigt weiterhin nur belegte Bereiche und jede Firma einmal; bewusste Filter erfassen alle gewählten Bereiche.

Schulprofile haben zusätzlich `rigging` als feste Fachrichtung, kombinierbar mit anderen Fächern. Die vorhandene Suche findet Riggingschule, Traversen und eine kleine Fehlschreibung wie „riging“. Suchbegriffe ändern keine gespeicherten Kategorien. Einrichtung, Firmenbearbeitung, geführter Einstieg, öffentliche Beschriftung und Filter verwenden dieselben Kataloge.

## Prüfung

61 unterschiedliche bestehende und ergänzte Fachfälle bestanden: Katalogvollständigkeit, alle 17 Sprachen, Einrichtung/Bearbeitung/öffentliche Beschriftung, genaue Filter, alte Labels, getrennte Verleih-/Service-/Schulungszuordnung, Schulvalidierung und Tippfehlersuche. Nach der abschließenden Gruppierung wurden die betroffenen 23 Katalogfälle erneut geprüft; sie sind in den 61 enthalten.

18 tatsächliche Chromium-Konfigurationen der Produktkomponenten bestanden: 17 Sprachen bei 320 CSS-Pixeln und Deutsch bei 1280. Firmenmehrfachauswahl, Suchbegriffe, gespeicherte synthetische Auswahl wieder öffnen, Schulfachauswahl und Validierung, 44-Pixel-Ziele, kein horizontaler Überlauf, keine Seiten-/Konsolenfehler. Die beiden deutschen Bilder wurden visuell geprüft. Der erste Komponentenadapter benötigte die Browser-Umgebungsdefinition für einen Next-Image-Import; Gegenläufe bleiben erhalten, kein entsprechender Produktfehler.

ESLint der vier geänderten Produktmodule, Designprüfung und Sprachkatalogprüfung bestanden. Vollständiger abschließender Next-/TypeScript-Bau Exit 0/121,750 Sekunden, alle 2749 gebundenen Eingaben unverändert. Der aufrufende Monitor meldete anschließend 143; der bereits abgeschlossene Buildprozess und sein Ergebnis sind davon getrennt dokumentiert. Keine Migration, Rechteänderung, native Installation, Kundenmail oder automatische Kundendatenänderung. Echte angemeldete Speicherung, WebKit und physische Geräte wurden nicht ausgeführt. PostHog-Fehlernachlese bleibt durch fehlendes `error_tracking:read` gesperrt; keine neue Messung und kein täglicher Agent.

Belege: `/srv/cinegenius/handoffs/20261209-rigging-categories/`.

## Firmenangebote: gezielte Reparatur des vorangehenden Releases

In Runtime `5620ea6e` wurde versehentlich die neue firmeneigene Spalte `location_settings` auch aus `listings` abgefragt. Der nachgelagerte Runtimecheck meldete `42703`; Firmenprofile zeigten deshalb ihre bestehenden Angebote nicht. Die Daten selbst waren erhalten. Die einzige Produktkorrektur hierzu entfernt diese Spalte aus der Listingprojektion; Firmenstandorte bleiben bestehen.

Der neue Schema-Gegenfall in `company-public-access.test.mjs` scheiterte vor der Korrektur an der leeren Angebotsliste und besteht danach. 15 zusätzliche Fachfälle zu echten Firmenhandlern, Sichtbarkeit, Standortrechten, vollständigem Verzeichnis und fehlenden Datenbankseiten bestehen. Drei alte Verzeichnistests benötigten zunächst den fehlenden Import des aktuellen Standortresolvers im Testadapter; nur der Adapter wurde berichtigt, vorherige Fehler separat erhalten. ESLint der Firmenprofilseite besteht. Lesend sind die zehn öffentlichen Angebote der Live-Testfirma weiterhin vorhanden. Der finale oben genannte Gesamtbau bindet auch diese Reparatur.

Die tatsächlichen Live-Angebote müssen nach dem Folge-Deploy ausdrücklich im Firmenprofil geprüft werden; die vorige Profil-/Rückwegprüfung genügte dafür nicht. Keine weitere Datenmigration und keine Umklassifizierung von APEX.
