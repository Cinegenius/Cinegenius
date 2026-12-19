# Gezeichnete Profilbilder, Cover und tägliche Nachproduktion

## Motive

Die erste Auswahl umfasst zwölf eigenständige Avatare, darunter neun Menschen, einen Panda, eine Katze und einen Roboter. Nr. 43 zeigt eine maskierte Figur im düsteren Zeichentrickstil der 1990er mit kantigen Schatten, sichtbarem Haar und dunkelrotem Kragen. Die Zeichentechniken reichen von Aquarell, Pastell und Buntstift bis zu Holzschnitt und Collage. Die zwölf Cover verteilen sich auf Landschaften, Stadtansichten, Architektur und abstrakte Arbeiten. Die Bildvorgaben schließen Filmsets, Kameras und Produktionstechnik aus.

Die automatische Produktion verwendet für die Stilwahl die Auftragskennung. Ein erneuter Abruf desselben Auftrags ergibt dieselbe Bildvorgabe. Die neun menschlichen Zeichenstile stehen auch für unterschiedliche Frisuren, Gesichtsausdrücke und Perspektiven zur Verfügung. Bei gleichmäßigem Bedarf in den drei Avatargruppen beträgt der erwartete Tieranteil ein Sechstel. Die tatsächliche Mischung hängt von der Auswahl der Mitglieder und der Bildprüfung ab.

## Betriebsweise

Der geschützte Aufruf von `/api/cron/profile-art` ist täglich um 03:15 UTC geplant. Eine bestätigte Vergabe merkt den Bedarf in der bestehenden Datenbankwarteschlange vor. Das Speichern des Profils löst keinen Aufruf beim Bildanbieter mehr aus. Beim Tageslauf gelten weiterhin die Datenbanklimits und die Zielreserve von 18 Bildern je Art. Bis zu sechs Nachfüllrunden je Art und höchstens 30 Verarbeitungsschritte pro Tageslauf. Nach 175 Sekunden beginnt kein weiterer Verarbeitungsschritt. Laufende Aufträge können bis zum nächsten Tageslauf oder länger benötigen. Ein unklarer Anbieterstatus stoppt den Durchlauf. Der gesondert geschützte manuelle Aufruf behält seine Einzelverarbeitung.

Die Bilderzeugung nutzt die Qualitätsstufe medium. Bei feinen Strukturen wird die WebP-Kompression bei Bedarf stufenweise am selben Ausgangsbild angepasst. Die Grenzen bleiben 384 × 384 mit 64.000 Byte und 1500 × 600 mit 180.000 Byte. Dublettenabgleich, getrennte Bildprüfung, privater Speicher und Kontrolle der ausgelieferten Bytes bleiben aktiv. Die neuen Stilkennungen sind `cg-drawn-20261219` und `cg-panorama-20261219`. Das bestehende Prüfprotokoll behält seinen Datenbanknamen.

## Prüfungen und Grenzen

- 154 gezielte Tests für Profilbilder, Bildaufträge, Auswahl, Zugriffsrechte und Zeitpläne sowie 22 gemeinsame Designprüfungen bestanden. Gezieltes ESLint ohne Befund. Der vollständige lokale Bau mit TypeScript und 19 Sprachkatalogen dauerte 189,107 Sekunden. Alle 4.224 erfassten Eingaben blieben unverändert.
- Alle 24 Ausgangsmotive wurden visuell geprüft, mit 210 bestehenden Katalogeinträgen und untereinander verglichen und einzeln von der unabhängigen Bildprüfung akzeptiert. Der temporäre Vorschauauftrag zur Prüfung wurde entfernt. Die privaten Dateien wurden nach dem Hochladen und vor der Freigabe erneut gelesen und überprüft.
- Beim ersten Vorbereiten überschritten sieben texturreiche Cover die Dateigrenze. Nach der begrenzten Kompressionsanpassung passten alle zwölf. Der Test für unzulässig große Ausgaben bleibt aktiv.
- Die Umstellung wurde zunächst mit vollständiger Rücknahme durchgespielt. Die Prüfung schützt insbesondere Besitz, Auswahl, Reservierungen, frühere Bildidentitäten und Aufträge. Ein zusätzlich versuchter Aufruf der Auswahl mit der reinen SQL-Leserolle wurde abgewiesen. Die Prüfung der Auswahl erfolgte anschließend über den regulären geschützten Serverzugang, ohne Rechte zu erweitern.
- Für die isolierte Browserprüfung wurde die echte Auswahlkomponente mit geöffneten Bereichen, deutscher Übersetzung und gebautem CSS gerendert. Die erste Testversion setzte versehentlich auch den Bildfehlerzustand und ließ die Zeichencodierung offen. Beides wurde im Test korrigiert. Kein angemeldeter Kundentest, keine native Installation und keine physische Safari-Abnahme. Der kommende automatische Tageslauf ist nicht Teil des Nachweises.

## Veröffentlichung am 19. Dezember 2026

Die Runtime `5c8ed288` ist seit 22:09:38,447 UTC über `dpl_FufN8MSgRYr6KUuPaBYtXHaBBoXZ` aktiv. Der geschützte Produktionsaufruf dauerte 125,641 Sekunden. Alle vier Domainzuordnungen, 4.224 unveränderte Quelldateien und 44 unveränderte Umgebungsmetadaten wurden geprüft. Die Zeitplanangaben des Anbieters bestätigen den Wechsel von fünfminütlich auf täglich um 03:15 UTC. Der automatische Website-Prüfagent bleibt aus.

Um 22:09:46 UTC wurde der geprüfte Bildbestand in einem Schritt umgestellt. Aus der Auswahl verschwanden 26 freie Avatare einschließlich der acht noch freien Saisonmotive und 18 freie Cover. Die Winternachproduktion ist beendet. Alle 61 Vergaben und die 68 Einträge zur Profilauswahl blieben erhalten. Keine aktiven Reservierungen beim Wechsel, keine Änderung von Uploads, Zugriffsrechten oder Datenbankschema. Die unabhängige Nachlese ergab Katalogrevision 931, zwölf neue Avatare in drei Vierergruppen und zwölf neue Cover. Kein altes freies Motiv erschien im Angebot.

56 HTTP-Prüfungen auf den beiden .co-Einstiegen bestanden, darunter 48 Bildabrufe mit vollständigem Dateivergleich und Dekodierung. Beim ersten Test eines manuellen Aufrufs ohne Herkunftsangabe griff der Herkunftsschutz mit 403 vor der erwarteten Authentifizierung. Beide Fälle separat bestätigt, mit gültiger Herkunft ohne Geheimnis 401. Die isolierte Browserprüfung bei 360 und 1280 Pixeln wurde mit der nachgelesenen Reihenfolge und den produktiv ausgelieferten Bildern wiederholt. Jeweils 24 verschiedene Bilder sichtbar, kein horizontaler Überlauf. Im kurzen Laufzeitfenster bis 22:10:25 UTC keine Fehler- oder Fatalmeldungen. Die tatsächliche nächste Bilderzeugung steht noch aus.

Betriebsbeleg unter `/srv/cinegenius/handoffs/20261219-filmcrew-art/production/receipt.safe.json`.
