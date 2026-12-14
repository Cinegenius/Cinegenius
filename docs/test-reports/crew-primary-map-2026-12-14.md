# Crew auf der Karte: genau ein Hauptstandort · 14. Dezember 2026

## Auftrag und Verhalten

Markus verlangt für persönliche Crew-Profile ausschließlich den Hauptstandort auf der Karte. Weitere feste Orte und Einsatzorte bleiben sichtbar und über die Ortssuche auffindbar; Firmenfilialen bleiben gesondert wählbar. Die öffentlich ausgelieferte Meldung wurde am genannten Profil bestätigt: ein Hauptort und drei zusätzliche Kartenpunkte.

Die gemeinsame serverseitige Standortprojektion entfernt Kartenfreigabe und Koordinaten persönlicher Zusatzorte auch bei alten gespeicherten Einstellungen. Der Editor bietet nur noch die Hauptort-Kartenwahl. Beim Wechsel des Hauptorts bleibt diese Wahl erhalten. Gemeinsame Kartenleser berücksichtigen zusätzlich nur echte Firmenfilialen. Standorttexte, Einträge, Hauptort und bestehende Privatsphäre werden nicht in der Datenbank umgeschrieben. Keine Migration erforderlich.

## Prüfung und Grenzen

121 Fachfälle bestanden, darunter reproduzierende Gegenfälle für alte Mehrfachpunkte, Hauptort-Ausblendung, Hauptortwechsel, Ortssuche, Freunde-/Profilrechte, Homepageaggregation sowie weiterhin mehrere Firmenfilialen. Die neuen Gegenfälle schlugen am Ausgangsstand fehl; das alte Prüfergebnis bleibt erhalten. Zwei frühere Tests wurden an die neue ausdrücklich verlangte Crew-Regel angepasst.

21 tatsächliche Chromium-Konfigurationen mit echten Editor-/Orts-/Profil-/Kartenkomponenten, darunter 17 Sprachen bei 320px sowie Crew/Firmen bei 1440px, bestanden. Geprüft: eine statt mehrerer Kartenfreigaben, Länderfilter, normalisierte Speicherung, Hauptortwechsel, beibehaltene Zusatzstadt, keine horizontale Überbreite und keine React-/Sprachfehler. Speicherung/Auth sind lokale künstliche Adapter; kein Kundenkonto verändert. Im lokalen Kartenfixture konnten die externen Kartenkacheln nicht geladen werden: Karten-Einträge wurden tatsächlich geprüft, die sichtbare Kachelkarte ist damit nicht abgenommen. Editor-Screenshots bei 320/1440px separat erhalten.

17 Kataloge, gezieltes ESLint und 22 Designfälle bestanden. Vollständiger Bau und Veröffentlichung noch offen. PostHog-Fehlerzugriff fehlt weiterhin; keine neue Erfassung, täglicher Prüfagent aus. Echte angemeldete Live-Bedienung, Safari und physische Geräte bleiben getrennte Prüfgrenzen.

Belege: `/srv/cinegenius/handoffs/20261214-crew-primary-map/`.
