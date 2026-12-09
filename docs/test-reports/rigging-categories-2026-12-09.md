# Rigging bei Firmen und Schulen

Stand: 9. Dezember 2026. Auf dem Standort-/Stückzahlstand `5620ea6e` aufgebaut und als Runtime `6eb79a9d` / Deployment `dpl_GX67XCzJEDFPGMJEwS4hneUFLYAd` veröffentlicht.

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

Die tatsächlichen Live-Angebote wurden nach dem Folge-Deploy ausdrücklich im Firmenprofil geprüft; die vorige Profil-/Rückwegprüfung genügte dafür nicht. Keine weitere Datenmigration und keine Umklassifizierung von APEX.

## Veröffentlichung und echte öffentliche Nachprüfung

Normaler geschützter Produktionsaufruf auf sauberem `main == origin/main == remote main`, Abschluss 15:36:07 UTC. Vollständiger gehosteter Next-/TypeScript-Bau Exit 0/175,696 Sekunden. Alle 2749 gebundenen Baueingaben und 42 Umgebungsmetadaten blieben unverändert. Beide .co-Aliase liefern Runtime `6eb79a9d`, .de nur Provider-READY-Metadatum.

20 HTTP-Fälle und vier anonyme Chromium-Konfigurationen (beide .co-Einstiege, 320/1280 Pixel) bestanden. Pro Konfiguration: vier echte Angebotsvorschauen, alle zehn bestehenden Angebote nach Aufklappen mit korrekten Titeln/Links, Öffnen eines Angebots und Browser-Zurück, gültiger Rigging-Schulfilter, neue Firmenkatalogschlüssel im ausgelieferten Dokument, kein horizontaler Überlauf, keine Seiten-/Konsolenfehler und keine API-Schreibaufrufe. Der vorherige öffentliche HTML-Aufruf bestätigte noch den fehlenden Angebotslink. Ein finales Handybild wurde visuell geprüft.

Der erste Liveharness erwartete einen unmaskierten HTML-Ampersand und traf einmal während des Streamings zwei Optionsknoten. Nach UTF-Escape-Berücksichtigung und Warten auf den eindeutigen Optionsknoten bestehen alle vier Konfigurationen; ausschließlich Teständerungen, kein weiterer Deploy. Originalprotokolle bleiben erhalten.

Frische Runtime-Nachlese von 15:36:07 bis 15:37:52 UTC ohne Fehler. Das ist ein begrenztes Fenster, keine dauerhafte Überwachung oder Aussage über nicht bediente private Abläufe. PostHog bleibt durch fehlendes `error_tracking:read` begrenzt. Kein Versand, keine Umklassifizierung von APEX, keine weitere Migration. Die 15 Firmenfälle überschneiden sich teilweise mit dem vorigen Standortpaket; keine behauptete Gesamtsumme durch Addition.

Endbeleg: `/srv/cinegenius/handoffs/20261209-rigging-categories/production/receipt.safe.json`.
