# Crew auf der Karte: genau ein Hauptstandort · 14. Dezember 2026

## Auftrag und Verhalten

Markus verlangt für persönliche Crew-Profile ausschließlich den Hauptstandort auf der Karte. Weitere feste Orte und Einsatzorte bleiben sichtbar und über die Ortssuche auffindbar; Firmenfilialen bleiben gesondert wählbar. Die öffentlich ausgelieferte Meldung wurde am genannten Profil bestätigt: ein Hauptort und drei zusätzliche Kartenpunkte.

Die gemeinsame serverseitige Standortprojektion entfernt Kartenfreigabe und Koordinaten persönlicher Zusatzorte auch bei alten gespeicherten Einstellungen. Der Editor bietet nur noch die Hauptort-Kartenwahl. Beim Wechsel des Hauptorts bleibt diese Wahl erhalten. Gemeinsame Kartenleser berücksichtigen zusätzlich nur echte Firmenfilialen. Standorttexte, Einträge, Hauptort und bestehende Privatsphäre werden nicht in der Datenbank umgeschrieben. Keine Migration erforderlich.

## Prüfung und Grenzen

121 Fachfälle bestanden, darunter reproduzierende Gegenfälle für alte Mehrfachpunkte, Hauptort-Ausblendung, Hauptortwechsel, Ortssuche, Freunde-/Profilrechte, Homepageaggregation sowie weiterhin mehrere Firmenfilialen. Die neuen Gegenfälle schlugen am Ausgangsstand fehl; das alte Prüfergebnis bleibt erhalten. Zwei frühere Tests wurden an die neue ausdrücklich verlangte Crew-Regel angepasst.

21 tatsächliche Chromium-Konfigurationen mit echten Editor-/Orts-/Profil-/Kartenkomponenten, darunter 17 Sprachen bei 320px sowie Crew/Firmen bei 1440px, bestanden. Geprüft: eine statt mehrerer Kartenfreigaben, Länderfilter, normalisierte Speicherung, Hauptortwechsel, beibehaltene Zusatzstadt, keine horizontale Überbreite und keine React-/Sprachfehler. Speicherung/Auth sind lokale künstliche Adapter; kein Kundenkonto verändert. Im lokalen Kartenfixture konnten die externen Kartenkacheln nicht geladen werden: Karten-Einträge wurden tatsächlich geprüft, die sichtbare Kachelkarte ist damit nicht abgenommen. Editor-Screenshots bei 320/1440px separat erhalten.

17 Kataloge, gezieltes ESLint und 22 Designfälle bestanden. Vollständiger Bau und Veröffentlichung noch offen. PostHog-Fehlerzugriff fehlt weiterhin; keine neue Erfassung, täglicher Prüfagent aus. Echte angemeldete Live-Bedienung, Safari und physische Geräte bleiben getrennte Prüfgrenzen.

Belege: `/srv/cinegenius/handoffs/20261214-crew-primary-map/`.

## Tatsächlicher Livegang

Als Runtime `e8b593e8` / Deployment `dpl_7ciwKT3QTKoiixqAviNwEzCvQDP5` um 13:09:44 UTC veröffentlicht. Vollständiger lokaler Next-/TypeScript-Bau Exit 0/232,452 Sekunden mit 2.992 unveränderten Produkteingaben; regulärer geschützter Produktionsbau Exit 0/182,699 Sekunden mit 4.060 unveränderten Releaseeingaben. 44 Umgebungsmetadaten unverändert. 30 zusätzliche angrenzende Profil-/Firmen-/Privatsphärefälle bestanden. Keine Datenbankmigration oder Änderung bestehender Kundenzeilen durch diesen Release. Bereits veröffentlichte Location-Bildfreigabe erhalten; Work40 bleibt separat vorbereitet, dessen nativer Archivbau war noch nicht bereit.

26 lesende Live-HTTP-Prüfungen auf beiden .co-Einstiegen bestanden. Gemeldetes öffentliches Profil: unveränderter Hauptpunkt Barcelona und drei erhaltene Zusatzorte ohne Kartenfreigabe/Koordinaten. Sämtliche nachgeladenen Crew-API-Seiten ebenfalls ohne persönliche Zusatzpunkte. Öffentliche Weltkarte liefert weiterhin ausschließlich anonyme Ortszählungen und bleibt ohne Cache. Unterschiedliche Gesamtsummen werden nicht pauschal allein dieser Korrektur zugeschrieben; parallele Mitgliedsänderungen bleiben möglich.

Vier tatsächliche anonyme Chromium-Konfigurationen auf beiden .co-Einstiegen bei 320/1440px bestanden: genau ein Marker bei gezielter Suche, Profil mit einem Hauptort und drei Zusatzorten, keine Überbreite, keine Seiten-/Konsolenfehler oder API-Schreibaufrufe. Der erste Terminalprozess meldete 143 nach vier abgeschlossenen erfolgreichen Assertions; Protokoll erhalten. Unveränderter abschließender Browserlauf getrennt mit vollständigem Prozessnachweis Exit 0/59,454 Sekunden. Erste sichtbare Kartenscreenshots wurden vor fertig geladenen Kacheln aufgenommen; nur der Aufnahmezeitpunkt im Harness angepasst. Abschließende echte mobile und Desktopkarte mit Barcelona-Beschriftung und genau einem Punkt visuell geprüft. Keine zweite Veröffentlichung oder Produktnacharbeit.

Runtime-Nachlese vom Liveabschluss bis 13:13:28 UTC ohne Fehlereintrag, ohne ausgelassene Intervalle. Kein dauerhafter Erfolgsbeweis. PostHog erneut geprüft: `error_tracking:read` fehlt weiterhin; keine zusätzliche Erfassung, täglicher Agent aus. Echte angemeldete Bedienung, Safari und physische Geräte bleiben eigene Prüfgrenzen. Endbeleg: `/srv/cinegenius/handoffs/20261214-crew-primary-map/receipt.safe.json`.
