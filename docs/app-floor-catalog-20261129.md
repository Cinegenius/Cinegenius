# Floor Scanner · Katalog und Straßenobjekte

Die freigegebene Kataloggestaltung und Markus’ anschließender Wunsch nach Straßenlaternen/weiteren Außenobjekten sind als gezielter nativer Quellpatch umgesetzt: [Implementierung, Herkunft und Prüfgrenzen](../mobile/native-patches/floor-catalog-v2/README.md).

132 Objekte, acht Hauptkategorien, lokale Suche, natürliche farbige Vektoren, zehn Möbel-/Versorgungsobjekte und zwanzig zusätzliche Straßen-/Außenobjekte. Kabel besitzen eine gespeicherte Anzeigefarbe; Erdung ist eine ausdrücklich manuell gesetzte Planmarkierung. Scannen, Zeichnen und Hochladen sind ohne vorgeschaltete Innen-/Außenwahl erreichbar.

Die 102 bisherigen IDs, ihre Gruppen und Dimensionen bleiben erhalten. Zwei-Finger-Navigation, Konto-/Quell-/Leaseprüfungen, Originale, Archiv-I/O, bestehende native Work-Funktionen und laufende Continuity-Änderungen wurden nicht ersetzt. Neue Dateimerkmale werden geschlossen deklariert. Die 79 neuen Sprachwerte stehen in allen 17 gemeinsamen Katalogen; die neun vollständigen nativen Basissprachen bleiben als eigene Abdeckung ausgewiesen.

Serverprüfungen: 59 Coretests, separat48Tests der unveränderten Native12-Basis, vollständige gemeinsame i18n-Prüfung, Syntaxprüfung der sechs geänderten SwiftUI-/Rendererdateien, alle98Vektorvarianten und probeweises Anwenden mit13bestätigten Dateihashes. Beide tatsächlich kompilierten Leser geprüft: bytegleiche Altarchivübernahme und36geschlossene Abweisungen neuer Dateimerkmal-Kombinationen durch Native12.

Der vollständige **unsignierte SDK-Bau** auf einer isolierten Kopie des neuesten Continuity-Stands ist bestanden: 29.November2026,20:52:51–21:01:11UTC, Exit0,461Eingaben vor/nach dem Bau unverändert. Der Compilerlauf bindet review3 an Quellcommit `e6eca77d71492142e93736aa3c9b4cbf1ccc04fb`; Buildlog-SHA256 `e5c5b418938306584f9d41082213c44018729528794bf6c33f064828c16e6f7f`. Die unveränderte Continuity-Ausgangsfassung bleibt gesichert. Native Bedienprüfung, signierter Installationsbuild und physische iPhone-Gegenprobe sind getrennte Schritte. Diese Notiz behauptet keine neue App-Installation oder Produktionsveröffentlichung.
