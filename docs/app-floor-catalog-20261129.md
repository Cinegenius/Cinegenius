# Floor Scanner · Katalog und Straßenobjekte

Die freigegebene Kataloggestaltung und Markus’ anschließender Wunsch nach Straßenlaternen/weiteren Außenobjekten sind als gezielter nativer Quellpatch umgesetzt: [Implementierung, Herkunft und Prüfgrenzen](../mobile/native-patches/floor-catalog-v2/README.md).

132 Objekte, acht Hauptkategorien, lokale Suche, natürliche farbige Vektoren, zehn Möbel-/Versorgungsobjekte und zwanzig zusätzliche Straßen-/Außenobjekte. Kabel besitzen eine gespeicherte Anzeigefarbe; Erdung ist eine ausdrücklich manuell gesetzte Planmarkierung. Scannen, Zeichnen und Hochladen sind ohne vorgeschaltete Innen-/Außenwahl erreichbar.

Die 102 bisherigen IDs, ihre Gruppen und Dimensionen bleiben erhalten. Zwei-Finger-Navigation, Konto-/Quell-/Leaseprüfungen, Originale, Archiv-I/O, bestehende native Work-Funktionen und laufende Continuity-Änderungen wurden nicht ersetzt. Neue Dateimerkmale werden geschlossen deklariert. Die 79 neuen Sprachwerte stehen in allen 17 gemeinsamen Katalogen; die neun vollständigen nativen Basissprachen bleiben als eigene Abdeckung ausgewiesen.

Serverprüfungen: 59 Coretests, separat48Tests der unveränderten Native12-Basis, vollständige gemeinsame i18n-Prüfung, Syntaxprüfung der sechs geänderten SwiftUI-/Rendererdateien, alle98Vektorvarianten und probeweises Anwenden mit13bestätigten Dateihashes. Beide tatsächlich kompilierten Leser geprüft: bytegleiche Altarchivübernahme und36geschlossene Abweisungen neuer Dateimerkmal-Kombinationen durch Native12. Der Mac besitzt den eingefrorenen review3-Auftrag zur gesonderten SDK-Prüfung auf dem neuesten vollständigen App-Stand. Diese Notiz behauptet keine neue App-Installation, iPhone-UX-Abnahme oder Produktionsveröffentlichung.
